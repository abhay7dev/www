import { describe, expect, test } from 'bun:test';
import { draw, erase, inherit, key, place, setup, spawn, step } from './game-of-life.js';
import { flavors } from '#lib/theme/catppuccin.js';

const grid = (cols, rows, alive) => {
	const cells = new Uint8Array(cols * rows);
	for (const [x, y] of alive) cells[y * cols + x] = 1;
	return cells;
};
const aliveOf = (cells, cols) =>
	[...cells.keys()].filter((i) => cells[i]).map((i) => [i % cols, Math.floor(i / cols)]);

describe('Game of Life', () => {
	test('a blinker oscillates', () => {
		const cells = grid(5, 5, [
			[1, 2],
			[2, 2],
			[3, 2]
		]);
		const next = new Uint8Array(25);
		step(cells, next, 5, 5);
		expect(aliveOf(next, 5)).toEqual([
			[2, 1],
			[2, 2],
			[2, 3]
		]);
	});

	test('a glider moves one cell diagonally every four generations, wrapping at the edges', () => {
		let cells = grid(6, 6, [
			[1, 0],
			[2, 1],
			[0, 2],
			[1, 2],
			[2, 2]
		]);
		let next = new Uint8Array(36);
		for (let i = 0; i < 4 * 6; i++) {
			step(cells, next, 6, 6);
			[cells, next] = [next, cells];
		}
		// 24 generations = 6 cells diagonally on a 6×6 torus: back where it started.
		expect(aliveOf(cells, 6)).toEqual([
			[1, 0],
			[2, 1],
			[0, 2],
			[1, 2],
			[2, 2]
		]);
	});

	test('placed patterns wrap around the edges', () => {
		const state = setup({ width: 30, height: 30 });
		state.cells.fill(0);
		const rolls = [0, 0.9]; // no rotation, no mirror
		const random = () => rolls.shift();
		place(
			state,
			[
				[0, 0],
				[1, 0]
			],
			state.cols - 1,
			0,
			random
		);
		// The second cell lands one past the last column and wraps to column 0.
		expect(aliveOf(state.cells, state.cols)).toEqual([
			[0, 0],
			[state.cols - 1, 0]
		]);
	});

	test('resizing keeps the overlapping part of the board', () => {
		const before = setup({ width: 60, height: 60 });
		const after = setup({ width: 120, height: 30, prev: before });
		expect(after.cells[0]).toBe(before.cells[0]);
		expect(after.cells[after.cols * 2 + 5]).toBe(before.cells[before.cols * 2 + 5]);
	});
});

describe('click sparks', () => {
	test('cells born next to a sparked cell inherit its spark; others stay unsparked', () => {
		// A blinker: the vertical phase is born from the horizontal one.
		const previous = grid(5, 5, [
			[1, 2],
			[2, 2],
			[3, 2]
		]);
		const cells = new Uint8Array(25);
		step(previous, cells, 5, 5);
		const spark = new Float32Array(25);
		spark[2 * 5 + 2] = 0.8; // the blinker's center
		inherit(cells, previous, spark, 5, 5);
		expect(spark[1 * 5 + 2]).toBeCloseTo(0.8); // born above the center
		expect(spark[3 * 5 + 2]).toBeCloseTo(0.8); // born below
		expect(spark[0]).toBe(0); // far away and dead
	});

	test('spawned patterns are fully sparked', () => {
		const state = setup({ width: 200, height: 200 });
		spawn(state, { x: 100, y: 100 });
		expect(Math.max(...state.spark)).toBe(1);
		expect(state.sparkLeft).toBeGreaterThan(0);
	});

	test('the single brush places one cell, only in full screen', () => {
		const state = setup({ width: 80, height: 80 });
		state.cells.fill(0);
		expect(key(state, { key: 'T', repeat: false })).toBe(true);
		expect(state.single).toBe(true);
		spawn(state, { x: 20, y: 20, full: true });
		expect(state.cells.reduce((a, b) => a + b)).toBe(1);
		expect(state.cells[2 * state.cols + 2]).toBe(1);
		spawn(state, { x: 60, y: 60 }); // outside full screen: a pattern, as always
		expect(state.cells.reduce((a, b) => a + b)).toBeGreaterThan(2);
		expect(key(state, { key: 'q', repeat: false })).toBe(false);
	});

	test('erase removes one cell and its spark; the brush survives a resize', () => {
		const state = setup({ width: 80, height: 80 });
		state.cells.fill(1);
		state.spark.fill(1);
		erase(state, { x: 20, y: 20 });
		expect(state.cells[2 * state.cols + 2]).toBe(0);
		expect(state.spark[2 * state.cols + 2]).toBe(0);
		expect(state.cells.reduce((a, b) => a + b)).toBe(state.cells.length - 1);
		state.single = true;
		expect(setup({ width: 40, height: 40, prev: state }).single).toBe(true);
	});

	test('draw advances generations and eases into full screen', () => {
		const state = setup({ width: 80, height: 80 });
		const ctx = new Proxy({}, { get: (_, name) => (name === 'globalAlpha' ? 1 : () => {}) });
		const options = { state, width: 80, height: 80, palette: flavors.mocha };
		draw(ctx, { ...options, dt: 0.5 }); // several generations
		expect(state.generation).toBeGreaterThan(0);
		draw(ctx, { ...options, dt: 0.25, full: true, advance: false });
		expect(state.fullness).toBeCloseTo(0.5);
		draw(ctx, { ...options, dt: 0, full: false, reducedMotion: true });
		expect(state.fullness).toBe(0);
	});

	test('the board builds from the bottom up, and is taken down from the top while leaving', () => {
		const state = setup({ width: 80, height: 80 });
		state.cells.fill(1);
		state.glow.fill(1);
		const ctx = new Proxy({}, { get: (_, name) => (name === 'globalAlpha' ? 1 : () => {}) });
		const options = { state, width: 80, height: 80, palette: flavors.mocha, advance: false };
		expect(draw(ctx, { ...options, dt: 0.7 })).toBe(true); // halfway
		const top = Math.max(...state.threshold.slice(0, state.cols));
		const bottom = Math.min(...state.threshold.slice(-state.cols));
		expect(bottom).toBeLessThan(state.reveal); // the bottom row has started…
		expect(Math.min(...state.threshold.slice(0, state.cols))).toBeGreaterThan(bottom); // …before the top
		while (draw(ctx, { ...options, dt: 0.1 }));
		expect(state.reveal).toBe(1);
		expect(top).toBeLessThan(1);
		let frames = 0;
		while (draw(ctx, { ...options, dt: 0.1, leaving: true })) frames++;
		expect(state.reveal).toBe(0);
		expect(frames).toBeGreaterThan(5);
		draw(ctx, { ...options, dt: 0, reducedMotion: true });
		expect(state.reveal).toBe(1);
	});
});
