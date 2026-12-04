import { describe, expect, test } from 'bun:test';
import { inherit, place, setup, spawn, step } from './sketch.js';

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
});
