// Runs the background sketch on a canvas: device pixel ratio, resizing, frame pacing, pausing
// (by the user, when the tab is hidden, or when the canvas is offscreen), reduced motion, theme
// changes, clicks (passed to the sketch), and cleanup. Simulation-agnostic: the sketch it runs is
// passed in (contract in ./registry.js). Loaded with import() from
// src/lib/components/simulation/SimulationBackground.svelte, so it never ships on /blog.

const PAUSED_KEY = 'simulation-paused';
const INTERACTIVE =
	'a, button, input, textarea, select, label, summary, dialog, [role="button"], [tabindex]:not([tabindex="-1"]), [data-simulation-ui]';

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
 * @param {{ sketch: { setup: Function, draw: Function, spawn: Function }, palette: object, reducedMotion: boolean, delay?: number }} options
 *   `delay`: ms to hold the clock at the start (frames draw, time stands still), while the canvas
 *   is not yet visible, so an entrance is not spent unseen. `onLeft`: called once the sketch has
 *   finished its exit after setLeaving(true).
 */
export function start(canvas, { sketch, palette, reducedMotion, delay = 0, onLeft }) {
	const { draw, setup, spawn, erase, drag } = sketch; // optional erase, drag, key: see ./registry.js
	const ctx = canvas.getContext('2d');
	if (!ctx) return null;

	const slow = lowPower();
	const maxRatio = slow ? 1 : 2;
	const frameInterval = 1000 / (slow ? 30 : 60);
	const holdUntil = performance.now() + delay;
	const elapsed = (now, last) => (now < holdUntil ? 0 : Math.min((now - last) / 1000, 0.1));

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
	let full = false; // the full-screen simulation: drawn at full strength, and it gets keys
	let leaving = false; // playing its exit (the page is going where the simulation never runs)
	let room = null; // { left, right, top?, bottom? }: the open area beside the text, in CSS px

	let fading = 0; // rAF id of a fade-only animation while not running
	const frame = (dt, advance = true) => {
		const options = { state, t, dt, width, height, palette, advance, full, reducedMotion };
		const unfinished = draw(ctx, { ...options, leaving, room });
		if (leaving && !unfinished) {
			leaving = false; // gone: report it once
			onLeft?.();
		}
		return unfinished;
	};

	// While stopped (paused, offscreen), short animations still play without the simulation
	// advancing: for at least `ms` (a clicked pattern fading in), and for as long as the sketch's
	// draw returns true (its own unfinished animation: an entrance, the full-screen switch). Not a
	// fixed time for those, since slow frames each count at most 0.1s.
	function play(ms = 0) {
		if (reducedMotion) return frame(1, false); // appear at once
		cancelAnimationFrame(fading);
		let last = performance.now();
		const end = Math.max(last, holdUntil) + ms;
		const loop = (now) => {
			const unfinished = frame(elapsed(now, last), false);
			last = now;
			fading = (now < end || unfinished) && !raf ? requestAnimationFrame(loop) : 0;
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
		const dt = last ? elapsed(now, last) : 0; // clamped after long stalls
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

	// composedPath, not target.closest: the click may have replaced its target (the pause button
	// swaps its icon) before this listener runs, detaching it from the button.
	const onControl = (event) => event.composedPath().some((el) => el.matches?.(INTERACTIVE));
	const root = document.documentElement;

	// A click on the page (not on a control or link) spawns a pattern under the pointer.
	const onClick = (event) => {
		if (draggedAway) return (draggedAway = false); // the end of a drag, not a click
		if (leaving || event.button || onControl(event)) return;
		const rect = canvas.getBoundingClientRect();
		const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
		spawn(state, { ...point, full, width, height });
		if (!raf) play(800);
	};
	// In full screen, a right click (or a long press on touch) erases instead of opening the menu.
	const onContextMenu = (event) => {
		if (!full || !erase || onControl(event)) return;
		event.preventDefault();
		const rect = canvas.getBoundingClientRect();
		erase(state, { x: event.clientX - rect.left, y: event.clientY - rect.top });
		if (!raf) play(800);
	};

	// In full screen, dragging (mouse, pen, or touch) goes to the sketch's optional `drag` hook.
	// Movement under DRAG_SLOP is still a click; a real drag swallows the click that follows it.
	const DRAG_SLOP = 4;
	let dragging = null; // { id, x, y, moved, started }
	let draggedAway = false;
	const onPointerDown = (event) => {
		draggedAway = false;
		if (!full || !drag || event.button || onControl(event)) return;
		dragging = {
			id: event.pointerId,
			x: event.clientX,
			y: event.clientY,
			moved: 0,
			started: false
		};
	};
	const onPointerMove = (event) => {
		if (event.pointerId !== dragging?.id) return;
		const dx = event.clientX - dragging.x;
		const dy = event.clientY - dragging.y;
		dragging.moved += Math.abs(dx) + Math.abs(dy);
		if (dragging.moved < DRAG_SLOP) return;
		dragging.x = event.clientX;
		dragging.y = event.clientY;
		if (!dragging.started) {
			dragging.started = true;
			root.classList.add('simulation-dragging');
			drag(state, { phase: 'start', dx: 0, dy: 0, time: event.timeStamp });
		}
		drag(state, { phase: 'move', dx, dy, time: event.timeStamp });
		if (!raf) frame(0, false);
	};
	const onPointerUp = (event) => {
		if (event.pointerId !== dragging?.id) return;
		if (dragging.started) {
			drag(state, { phase: 'end', dx: 0, dy: 0, time: event.timeStamp });
			root.classList.remove('simulation-dragging');
			draggedAway = event.type === 'pointerup';
		}
		dragging = null;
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
	document.addEventListener('contextmenu', onContextMenu);
	document.addEventListener('pointerdown', onPointerDown);
	addEventListener('pointermove', onPointerMove);
	addEventListener('pointerup', onPointerUp);
	addEventListener('pointercancel', onPointerUp);
	document.addEventListener('visibilitychange', onVisibility);
	resize();
	update();
	if (!raf) play(); // a sketch's entrance (the Space Needle building) plays while paused

	return {
		/** The sketch's current state (replaced on resize), for a simulation's help panel. */
		get state() {
			return state;
		},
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
		/**
		 * Starts (true) or cancels (false) the sketch's exit; when it is done, onLeft is called.
		 * Cancelling midway lets the sketch play its entrance back from where it got to.
		 */
		setLeaving(value) {
			leaving = value;
			if (!raf) play();
		},
		/** The open area beside the page's text ({ left, right, top?, bottom? } px). */
		setRoom(value) {
			room = value;
			if (!raf) play();
		},
		/** Enters (true) or leaves (false) full screen; the sketch sees it as `full` in draw. */
		setFull(value) {
			full = value;
			root.classList.toggle('simulation-draggable', full && !!drag); // grab cursor, no panning
			if (!raf) play(); // the sketch's own transition (it eases on `full` in draw)
		},
		/**
		 * Offers a key to the sketch's optional `key(state, event)` hook, in full screen only.
		 * Returns true if the sketch used it (it is then redrawn, even while paused, for as long as
		 * its draw reports an unfinished animation, such as an eased zoom).
		 */
		key(event) {
			if (!full || !sketch.key?.(state, event)) return false;
			if (!raf) play();
			return true;
		},
		stop() {
			cancelAnimationFrame(raf);
			cancelAnimationFrame(fading);
			raf = 0;
			resizer.disconnect();
			intersection.disconnect();
			document.removeEventListener('visibilitychange', onVisibility);
			document.removeEventListener('click', onClick);
			document.removeEventListener('contextmenu', onContextMenu);
			document.removeEventListener('pointerdown', onPointerDown);
			removeEventListener('pointermove', onPointerMove);
			removeEventListener('pointerup', onPointerUp);
			removeEventListener('pointercancel', onPointerUp);
			root.classList.remove('simulation-draggable', 'simulation-dragging');
			ctx.clearRect(0, 0, canvas.width, canvas.height);
		}
	};
}
