import { describe, expect, test } from 'bun:test';
import { buildModel, drag, draw, key, setup, spawn } from './space-needle.js';
import { flavors } from '#lib/theme/catppuccin.js';

// Just enough of a 2D context to count what gets drawn.
function fakeContext() {
	const ctx = { drawn: [], styles: new Set() };
	return Object.assign(ctx, {
		clearRect() {},
		fillRect() {},
		fillText(text) {
			ctx.drawn.push(text);
			ctx.styles.add(ctx.fillStyle);
		},
		createRadialGradient: () => ({ addColorStop() {} })
	});
}

describe('space needle', () => {
	test('the model is a tower: 1 tall, narrow, standing on the ground', () => {
		const model = buildModel();
		expect(model.count).toBeGreaterThan(5000);
		expect(Math.min(...model.y)).toBeCloseTo(0, 1);
		expect(Math.max(...model.y)).toBeCloseTo(1);
		expect(Math.max(...model.x.map(Math.abs))).toBeLessThan(0.5);
		for (let i = 0; i < model.count; i += 97) {
			expect(Math.hypot(model.nx[i], model.ny[i], model.nz[i])).toBeCloseTo(1);
		}
	});

	test('draws characters in several part colors, centered in full screen', () => {
		const state = setup({ width: 800, height: 600 });
		const ctx = fakeContext();
		const options = { state, dt: 0, width: 800, height: 600, palette: flavors.mocha };
		draw(ctx, { ...options, full: true, reducedMotion: true });
		expect(ctx.drawn.length).toBeGreaterThan(300);
		expect(ctx.styles.has(flavors.mocha.peach.hex)).toBe(true); // the roof
		expect(ctx.styles.has(flavors.mocha.green.hex)).toBe(true); // the core
		expect(ctx.drawn.every((c) => c.trim() !== '')).toBe(true);
		expect(ctx.drawn.filter((c) => '|/\\-'.includes(c)).length).toBeGreaterThan(50); // legs
	});

	test('turns on its own only when advancing and not dragged', () => {
		const state = setup({ width: 400, height: 400 });
		const yaw = state.yaw;
		draw(fakeContext(), {
			state,
			dt: 0.5,
			width: 400,
			height: 400,
			palette: flavors.latte,
			advance: false
		});
		expect(state.yaw).toBe(yaw);
		draw(fakeContext(), { state, dt: 0.5, width: 400, height: 400, palette: flavors.latte });
		expect(state.yaw).toBeGreaterThan(yaw);
	});

	test('dragging turns and tilts within limits, and a fling keeps spinning', () => {
		const state = setup({ width: 400, height: 400 });
		const yaw = state.yaw;
		drag(state, { phase: 'start', dx: 0, dy: 0, time: 0 });
		drag(state, { phase: 'move', dx: 50, dy: 5000, time: 16 });
		expect(state.yaw).toBeGreaterThan(yaw);
		expect(state.pitch).toBeLessThanOrEqual(0.6);
		drag(state, { phase: 'end', dx: 0, dy: 0, time: 30 });
		expect(state.dragging).toBe(false);
		expect(state.spin).toBeGreaterThan(1);
		drag(state, { phase: 'start', dx: 0, dy: 0, time: 100 });
		drag(state, { phase: 'end', dx: 0, dy: 0, time: 500 }); // held still: no fling
		expect(state.spin).toBe(0);
	});

	test('arrow keys turn and tilt, R resets; other keys are not claimed', () => {
		const state = setup({ width: 400, height: 400 });
		const { yaw, pitch } = state;
		expect(key(state, { key: 'ArrowRight' })).toBe(true);
		expect(state.yaw).toBeGreaterThan(yaw);
		expect(key(state, { key: 'ArrowUp' })).toBe(true);
		expect(state.pitch).toBeLessThan(pitch);
		expect(key(state, { key: 'r', repeat: false })).toBe(true);
		expect(state.pitch).toBe(pitch);
		expect(key(state, { key: 't' })).toBe(false);
	});

	test('+/- zoom within limits, R and leaving full screen return to 1', () => {
		const state = setup({ width: 400, height: 400 });
		for (let i = 0; i < 20; i++) key(state, { key: '=' });
		expect(state.zoomTo).toBeCloseTo(1.6);
		for (let i = 0; i < 20; i++) key(state, { key: '-' });
		expect(state.zoomTo).toBeCloseTo(0.9);
		key(state, { key: 'r', repeat: false });
		expect(state.zoomTo).toBe(1);
		key(state, { key: '+' });
		draw(fakeContext(), { state, dt: 0.1, width: 400, height: 400, palette: flavors.mocha });
		expect(state.zoomTo).toBe(1);
	});

	test('a click spins it away from the clicked side, capped', () => {
		const state = setup({ width: 400, height: 400 });
		for (let i = 0; i < 10; i++) spawn(state, { x: 10, y: 10, width: 400 });
		expect(state.spin).toBe(8);
		spawn(state, { x: 390, y: 10, width: 400 });
		expect(state.spin).toBeLessThan(8);
	});

	test('entering full screen flies in over time; reduced motion jumps; leaving flies back', () => {
		const state = setup({ width: 800, height: 600 });
		const options = { state, width: 800, height: 600, palette: flavors.mocha, advance: false };
		const yaw = state.yaw;
		draw(fakeContext(), { ...options, dt: 0.7, full: true });
		expect(state.flight).toBeCloseTo(0.5);
		expect(state.yaw).not.toBe(yaw); // the camera orbits on the way, even while paused
		draw(fakeContext(), { ...options, dt: 1, full: true });
		expect(state.flight).toBe(1);
		expect(state.yaw).toBeCloseTo(yaw + 0.9);
		draw(fakeContext(), { ...options, dt: 5, full: false });
		expect(state.flight).toBe(0);
		expect(state.yaw).toBeCloseTo(yaw); // and back
		draw(fakeContext(), { ...options, dt: 0, full: true, reducedMotion: true });
		expect(state.flight).toBe(1);
	});

	test('a fresh tower builds from the ground up; a resize keeps the progress', () => {
		const state = setup({ width: 800, height: 600 });
		const options = { state, width: 800, height: 600, palette: flavors.mocha, advance: false };
		const count = (dt, extra = {}) => {
			const ctx = fakeContext();
			draw(ctx, { ...options, dt, ...extra });
			return ctx.drawn.length;
		};
		expect(count(0)).toBe(0); // nothing yet
		const half = count(1.25);
		expect(half).toBeGreaterThan(0);
		const resized = setup({ width: 800, height: 600, prev: state });
		expect(resized.build).toBe(state.build);
		const whole = count(5);
		expect(whole).toBeGreaterThan(half);
		expect(state.build).toBe(1);
		const fresh = setup({ width: 800, height: 600 });
		draw(fakeContext(), { ...options, state: fresh, dt: 0, reducedMotion: true });
		expect(fresh.build).toBe(1);
	});

	test('draw says when its own animations are unfinished, so pausing cannot cut them short', () => {
		const state = setup({ width: 400, height: 400 });
		const options = { state, width: 400, height: 400, palette: flavors.mocha, advance: false };
		const yaw = state.yaw;
		let frames = 0;
		// Slow frames, as the runner clamps them: at most 0.1s each.
		while (draw(fakeContext(), { ...options, dt: 0.1 })) frames++;
		expect(state.build).toBe(1);
		expect(frames).toBeGreaterThan(20);
		expect(state.yaw).toBe(yaw); // paused: built, but not turned
		expect(draw(fakeContext(), { ...options, dt: 0.1, full: true })).toBe(true); // flying in
	});

	test('leaving takes it down from the top, and coming back midway builds it up again', () => {
		const state = setup({ width: 800, height: 600 });
		const options = { state, width: 800, height: 600, palette: flavors.mocha, advance: false };
		while (draw(fakeContext(), { ...options, dt: 0.1 }));
		expect(state.build).toBe(1);
		expect(draw(fakeContext(), { ...options, dt: 0.6, leaving: true })).toBe(true);
		const midway = state.build;
		expect(midway).toBeLessThan(1);
		expect(midway).toBeGreaterThan(0);
		draw(fakeContext(), { ...options, dt: 0.2 }); // back before it was gone
		expect(state.build).toBeGreaterThan(midway);
		let frames = 0;
		while (draw(fakeContext(), { ...options, dt: 0.1, leaving: true })) frames++;
		expect(state.build).toBe(0);
		expect(frames).toBeGreaterThan(5);
		const ctx = fakeContext();
		draw(ctx, { ...options, dt: 0.1, leaving: true });
		expect(ctx.drawn.length).toBe(0); // gone
	});

	test('stands in the middle of the room beside the text, else behind it', () => {
		const at = (width, left, rest = {}) => {
			const state = setup({ width, height: 800 });
			draw(fakeContext(), {
				state,
				dt: 0,
				width,
				height: 800,
				palette: flavors.mocha,
				reducedMotion: true,
				room: { left, right: width, ...rest }
			});
			return state.rest;
		};
		const wide = at(1600, 1050);
		expect(wide.side).toBe(1);
		expect(wide.x).toBeCloseTo(1325); // the middle of the free 550px
		expect(wide.x - 0.17 * wide.scale).toBeGreaterThanOrEqual(1050 + 48 - 0.01); // a gap
		const tight = at(1280, 1100); // 180px free: too little
		expect(tight.side).toBe(0);
		expect(tight.x).toBe(640);
		// The homepage: up to the picker, and from the header to the bottom of the window.
		const home = at(1600, 944, { right: 1415, top: 64, bottom: 800 });
		expect([home.x, home.y, home.scale]).toEqual([1179.5, 432, 640]);
	});
});
