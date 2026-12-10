// Runs the background sketch on a canvas: device pixel ratio, resizing, frame pacing, pausing
// (by the user, when the tab is hidden, or when the canvas is offscreen), reduced motion, theme
// changes, clicks (passed to the sketch), and cleanup. Loaded with import() from src/routes/(site)/+layout.svelte, so it never
// ships on /blog. The sketch to replace lives in ./sketch.js.
import { draw, setup, spawn } from './sketch.js';

const PAUSED_KEY = 'simulation-paused';
const INTERACTIVE =
	'a, button, input, textarea, select, label, summary, dialog, [role="button"], [tabindex]:not([tabindex="-1"])';

// Phones and low-power devices get a lower resolution and frame rate.
const lowPower = () =>
	matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency ?? 8) <= 4;

const readPaused = () => {
	try {
		const value = localStorage.getItem(PAUSED_KEY);
		return value === null ? null : value === 'true';
	} catch {
		return null;
	}
};
const writePaused = (paused) => {
	try {
		localStorage.setItem(PAUSED_KEY, String(paused));
	} catch {
		// Storage blocked: the choice lasts for this page only.
	}
};

/**
 * Starts the simulation. Returns a controller, or null if the canvas cannot be used (the page
 * then simply shows its plain background).
 * @param {HTMLCanvasElement} canvas
 * @param {{ palette: object, reducedMotion: boolean }} options
 */
export function start(canvas, { palette, reducedMotion }) {
	const ctx = canvas.getContext('2d');
	if (!ctx) return null;

	const slow = lowPower();
	const maxRatio = slow ? 1 : 2;
	const frameInterval = 1000 / (slow ? 30 : 60);

	let width = 0;
	let height = 0;
	let state;
	// No remembered choice: paused when the reader prefers reduced motion, running otherwise.
	let paused = readPaused() ?? reducedMotion;
	let hidden = document.hidden;
	let offscreen = false;
	let raf = 0;
	let last = 0; // timestamp of the last drawn frame
	let t = 0; // seconds of running time

	let fading = 0; // rAF id of a fade-only animation while not running
	const frame = (dt, advance = true) =>
		draw(ctx, { state, t, dt, width, height, palette, advance });

	// While stopped (paused, offscreen), a clicked pattern still fades in, without the game moving.
	function fadeIn() {
		if (reducedMotion) return frame(1, false); // appear at once
		cancelAnimationFrame(fading);
		let last = performance.now();
		const end = last + 800;
		const loop = (now) => {
			frame(Math.min((now - last) / 1000, 0.1), false);
			last = now;
			fading = now < end && !raf ? requestAnimationFrame(loop) : 0;
		};
		fading = requestAnimationFrame(loop);
	}

	function resize() {
		const ratio = Math.min(devicePixelRatio || 1, maxRatio);
		width = canvas.clientWidth;
		height = canvas.clientHeight;
		canvas.width = Math.round(width * ratio);
		canvas.height = Math.round(height * ratio);
		ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
		state = setup({ width, height, palette, prev: state });
		frame(0); // never leave a resized canvas blank, even while paused
	}

	function tick(now) {
		raf = requestAnimationFrame(tick);
		if (now - last < frameInterval - 1) return;
		const dt = last ? Math.min((now - last) / 1000, 0.1) : 0; // clamp after long stalls
		last = now;
		t += dt;
		frame(dt);
	}

	// Runs only while visible, on screen, and unpaused.
	function update() {
		const run = !paused && !hidden && !offscreen;
		if (run && !raf) {
			last = 0;
			raf = requestAnimationFrame(tick);
		} else if (!run && raf) {
			cancelAnimationFrame(raf);
			raf = 0;
		}
	}

	// A click on the page (not on a control or link) spawns a pattern under the pointer.
	const onClick = (event) => {
		// composedPath, not target.closest: the click may have replaced its target (the pause
		// button swaps its icon) before this listener runs, detaching it from the button.
		if (event.button || event.composedPath().some((el) => el.matches?.(INTERACTIVE))) return;
		const rect = canvas.getBoundingClientRect();
		spawn(state, { x: event.clientX - rect.left, y: event.clientY - rect.top });
		if (!raf) fadeIn();
	};

	const onVisibility = () => {
		hidden = document.hidden;
		update();
	};
	const resizer = new ResizeObserver(resize);
	const intersection = new IntersectionObserver(([entry]) => {
		offscreen = !entry.isIntersecting;
		update();
	});
	resizer.observe(canvas);
	intersection.observe(canvas);
	document.addEventListener('click', onClick);
	document.addEventListener('visibilitychange', onVisibility);
	resize();
	update();

	return {
		get paused() {
			return paused;
		},
		/** Pauses or resumes, and remembers the choice. */
		setPaused(value) {
			paused = value;
			writePaused(value);
			update();
		},
		/** Switches palettes when the theme changes; redraws if not animating. */
		setPalette(next) {
			palette = next;
			if (!raf) frame(0);
		},
		stop() {
			cancelAnimationFrame(raf);
			cancelAnimationFrame(fading);
			raf = 0;
			resizer.disconnect();
			intersection.disconnect();
			document.removeEventListener('visibilitychange', onVisibility);
			document.removeEventListener('click', onClick);
			ctx.clearRect(0, 0, canvas.width, canvas.height);
		}
	};
}
