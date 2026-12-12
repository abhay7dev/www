// Background: Conway's Game of Life on a small grid that wraps at the edges. Cells fade in and
// out (a short trail) instead of blinking, and a click spawns a random pattern where it lands.
// Clicked patterns start bright green ("spark") and fade back to the dim Lavender of the rest;
// cells born next to sparked cells inherit their spark, so a moving pattern stays green as it goes.
// ../runner.js owns the canvas, timing, sizing, pausing, theme, and pointer events; this file is the
// sketch contract described in ../registry.js.
//
// `palette` is the current Catppuccin flavor (Latte in light mode, Mocha in dark), with every
// color as `{ hex, rgb }`. It changes when the theme does, so it is read on every frame.

const CELL = 8; // CSS pixels per cell, including a 1px gap
const GENERATION = 0.16; // seconds per generation
const SEED_DENSITY = 0.12;
// Cell opacity per theme: ordinary cells are a faint tint that keeps text legible (the board
// fills the page, under the text, so it stays very dim); a freshly clicked cell is bright. Latte's light background needs much more opacity to show the same.
// `full` is the full-screen simulation, with no text to keep legible.
const ALPHA = {
	dark: { base: 0.03, spark: 0.55 },
	light: { base: 0.1, spark: 0.75 },
	full: { dark: { base: 0.5, spark: 0.95 }, light: { base: 0.6, spark: 1 } }
};
const FADE_IN = 3; // glow per second
const FULLNESS_FADE = 0.5; // seconds to brighten into (or dim out of) full screen
// Coming into sight the board builds from the bottom up with a ragged edge, and leaving it is
// taken down from the top (like the Space Needle): each cell shows once `reveal` passes its
// threshold, which rises up the screen with some noise.
const BUILD = 1.4; // seconds to build the board
const UNBUILD = 0.9; // seconds to take it down
const RAGGED = 0.35; // share of the threshold that is noise
const SOFT = 0.08; // reveal over which a cell fades in
const FADE_OUT = 2.2;
const SPARK_FADE = 2.5; // seconds for a click's green to fade back to Lavender
const LEVELS = 6; // ordinary cells are drawn in this many alpha steps, one fill per step

// Patterns as [x, y] cells. Spawned with a random rotation and mirror.
const PATTERNS = [
	[
		[1, 0],
		[2, 1],
		[0, 2],
		[1, 2],
		[2, 2]
	], // glider
	[
		[1, 0],
		[4, 0],
		[0, 1],
		[0, 2],
		[4, 2],
		[0, 3],
		[1, 3],
		[2, 3],
		[3, 3]
	], // lightweight spaceship
	[
		[1, 0],
		[2, 0],
		[0, 1],
		[1, 1],
		[1, 2]
	], // R-pentomino
	[
		[1, 0],
		[3, 1],
		[0, 2],
		[1, 2],
		[4, 2],
		[5, 2],
		[6, 2]
	], // acorn
	[
		[6, 0],
		[0, 1],
		[1, 1],
		[1, 2],
		[5, 2],
		[6, 2],
		[7, 2]
	], // diehard
	[
		[0, 0],
		[1, 0],
		[2, 0],
		[4, 0],
		[0, 1],
		[3, 2],
		[4, 2],
		[1, 3],
		[2, 3],
		[4, 3],
		[0, 4],
		[2, 4],
		[4, 4]
	] // 5×5 infinite growth
];

/** One generation: writes the successor of `cells` into `next` (both cols × rows, wrapping). */
export function step(cells, next, cols, rows) {
	for (let y = 0; y < rows; y++) {
		const up = ((y + rows - 1) % rows) * cols;
		const row = y * cols;
		const down = ((y + 1) % rows) * cols;
		for (let x = 0; x < cols; x++) {
			const left = (x + cols - 1) % cols;
			const right = (x + 1) % cols;
			const n =
				cells[up + left] +
				cells[up + x] +
				cells[up + right] +
				cells[row + left] +
				cells[row + right] +
				cells[down + left] +
				cells[down + x] +
				cells[down + right];
			next[row + x] = n === 3 || (n === 2 && cells[row + x]) ? 1 : 0;
		}
	}
}

/** Gives each cell born this generation the strongest spark among its neighbors. */
export function inherit(cells, previous, spark, cols, rows) {
	for (let y = 0; y < rows; y++) {
		for (let x = 0; x < cols; x++) {
			const i = y * cols + x;
			if (!cells[i] || previous[i]) continue;
			let max = 0;
			for (let dy = -1; dy <= 1; dy++) {
				for (let dx = -1; dx <= 1; dx++) {
					const j = ((y + dy + rows) % rows) * cols + ((x + dx + cols) % cols);
					if (j !== i && spark[j] > max) max = spark[j];
				}
			}
			spark[i] = max;
		}
	}
}

/** Places `pattern` centered on cell (cx, cy), randomly rotated and mirrored, with `heat` spark. */
export function place(state, pattern, cx, cy, random = Math.random, heat = 0) {
	const { cols, rows, cells, spark } = state;
	const turns = Math.floor(random() * 4);
	const mirror = random() < 0.5 ? -1 : 1;
	for (let [x, y] of pattern) {
		x *= mirror;
		for (let i = 0; i < turns; i++) [x, y] = [-y, x];
		const col = (((cx + x) % cols) + cols) % cols;
		const row = (((cy + y) % rows) + rows) % rows;
		cells[row * cols + col] = 1; // glow is untouched: new cells fade in like any other
		spark[row * cols + col] = Math.max(spark[row * cols + col], heat);
	}
	if (heat) state.sparkLeft = SPARK_FADE;
}

const randomPattern = () => PATTERNS[Math.floor(Math.random() * PATTERNS.length)];

/**
 * Called at start and after every resize. Keeps the overlapping part of the previous grid, so
 * a resize (e.g. a phone's address bar) does not reset the board.
 * @param {{ width: number, height: number, prev?: object }} env CSS pixels
 */
export function setup({ width, height, prev }) {
	const cols = Math.max(1, Math.ceil(width / CELL));
	const rows = Math.max(1, Math.ceil(height / CELL));
	const cells = new Uint8Array(cols * rows);
	const glow = new Float32Array(cols * rows);
	const spark = new Float32Array(cols * rows);
	if (prev) {
		for (let y = 0; y < Math.min(rows, prev.rows); y++) {
			for (let x = 0; x < Math.min(cols, prev.cols); x++) {
				cells[y * cols + x] = prev.cells[y * prev.cols + x];
				glow[y * cols + x] = prev.glow[y * prev.cols + x];
				spark[y * cols + x] = prev.spark[y * prev.cols + x];
			}
		}
	} else {
		for (let i = 0; i < cells.length; i++) {
			cells[i] = Math.random() < SEED_DENSITY ? 1 : 0;
			glow[i] = cells[i]; // a still frame (reduced motion) shows the seed at once
		}
	}
	return {
		cols,
		rows,
		cells,
		glow,
		spark,
		sparkLeft: prev?.sparkLeft ?? 0, // seconds until every spark has faded; 0 skips spark work
		single: prev?.single ?? false, // full-screen brush: one cell instead of a random pattern
		fullness: prev?.fullness ?? 0, // 0 faint tint … 1 full strength, eased on the switch
		reveal: prev?.reveal ?? 0, // 0 nothing shown … 1 the whole board
		threshold: thresholds(cols, rows),
		next: new Uint8Array(cols * rows),
		clock: 0,
		generation: 0
	};
}

// Low at the bottom, high at the top, with noise: the order cells appear in.
function thresholds(cols, rows) {
	const values = new Float32Array(cols * rows);
	for (let i = 0; i < values.length; i++) {
		const up = 1 - Math.floor(i / cols) / Math.max(1, rows - 1);
		values[i] = ((1 - RAGGED) * up + RAGGED * Math.random()) * (1 - SOFT);
	}
	return values;
}

/** Spawns a freshly sparked random pattern (or, in full screen with the single brush, one cell)
 * at (x, y) in CSS pixels. */
export function spawn(state, { x, y, full = false }) {
	const pattern = full && state.single ? [[0, 0]] : randomPattern();
	place(state, pattern, Math.floor(x / CELL), Math.floor(y / CELL), Math.random, 1);
}

/** Removes the cell at (x, y) in CSS pixels (right click in full screen); it fades out. */
export function erase(state, { x, y }) {
	const col = Math.min(state.cols - 1, Math.max(0, Math.floor(x / CELL)));
	const row = Math.min(state.rows - 1, Math.max(0, Math.floor(y / CELL)));
	state.cells[row * state.cols + col] = 0;
	state.spark[row * state.cols + col] = 0;
}

/** Full-screen keys: T switches the click brush between random patterns and a single cell. */
export function key(state, event) {
	if (event.key.toLowerCase() !== 't' || event.repeat) return false;
	state.single = !state.single;
	return true;
}

const mixRgb = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(' ')})`;

/**
 * Advances and draws one frame. With `advance: false` only the fades move (used to fade in a
 * clicked pattern while paused); with dt = 0 the board is drawn as is (reduced motion).
 * @param {CanvasRenderingContext2D} ctx
 */
export function draw(ctx, options) {
	const { state, dt, width, height, palette, advance = true, full = false } = options;
	const { leaving, reducedMotion } = options;
	const { cols, rows, glow, threshold } = state;

	// Building up or taking down runs even while paused (the runner plays its frames).
	const speed = leaving ? -1 / UNBUILD : 1 / BUILD;
	if (reducedMotion) state.reveal = leaving ? 0 : 1;
	else state.reveal = Math.min(1, Math.max(0, state.reveal + dt * speed));
	const shown = (i) => Math.min(1, Math.max(0, (state.reveal - threshold[i]) / SOFT));

	if (advance) state.clock += dt;
	while (state.clock >= GENERATION) {
		state.clock -= GENERATION;
		step(state.cells, state.next, cols, rows);
		[state.cells, state.next] = [state.next, state.cells];
		if (state.sparkLeft > 0) inherit(state.cells, state.next, state.spark, cols, rows);
		// A board that has burned out gets a new pattern now and then.
		if (++state.generation % 40 === 0 && population(state.cells) < state.cells.length * 0.01) {
			place(
				state,
				randomPattern(),
				Math.floor(Math.random() * cols),
				Math.floor(Math.random() * rows)
			);
		}
	}

	const { cells, spark } = state;
	const sparking = state.sparkLeft > 0;
	if (sparking) state.sparkLeft -= dt;
	const cool = dt / SPARK_FADE;
	// Ordinary cells are drawn in a few batched alpha steps (at this faint alpha the steps are
	// invisible). Sparked cells are few and fade over a wide range, so each is drawn exactly.
	const buckets = Array.from({ length: LEVELS }, () => []);
	const sparked = [];
	for (let i = 0; i < cells.length; i++) {
		const g = cells[i] ? Math.min(1, glow[i] + dt * FADE_IN) : Math.max(0, glow[i] - dt * FADE_OUT);
		glow[i] = g;
		const s = sparking ? (spark[i] = Math.max(0, spark[i] - cool)) : 0;
		const v = g * shown(i);
		if (v <= 0.02) continue;
		if (s > 0.002) sparked.push(i);
		else buckets[Math.min(LEVELS - 1, Math.floor(v * LEVELS))].push(i);
	}

	// The palette switches with the theme (inside the theme toggle's reveal); so does the opacity.
	const flavor = palette.base.rgb[0] > 128 ? 'light' : 'dark';
	// Entering or leaving full screen, the cells brighten or dim over FULLNESS_FADE seconds.
	const fade = reducedMotion ? 1 : dt / FULLNESS_FADE;
	state.fullness += Math.max(-fade, Math.min(fade, +full - state.fullness));
	const [dim, bright] = [ALPHA[flavor], ALPHA.full[flavor]];
	const alpha = {
		base: dim.base + (bright.base - dim.base) * state.fullness,
		spark: dim.spark + (bright.spark - dim.spark) * state.fullness
	};
	ctx.clearRect(0, 0, width, height);
	ctx.fillStyle = palette.lavender.hex;
	for (const [level, indices] of buckets.entries()) {
		if (!indices.length) continue;
		ctx.globalAlpha = ((level + 1) / LEVELS) * alpha.base;
		ctx.beginPath();
		for (const i of indices) rect(ctx, i, cols);
		ctx.fill();
	}
	for (const i of sparked) {
		// Smoothstep: the fade lingers near bright green and settles gently into Lavender.
		const s = spark[i] * spark[i] * (3 - 2 * spark[i]);
		ctx.fillStyle = mixRgb(palette.lavender.rgb, palette.green.rgb, s);
		ctx.globalAlpha = glow[i] * shown(i) * (alpha.base + (alpha.spark - alpha.base) * s);
		ctx.fillRect((i % cols) * CELL, Math.floor(i / cols) * CELL, CELL - 1, CELL - 1);
	}
	ctx.globalAlpha = 1;
	// Unfinished: still building or taking down, or brightening/dimming for full screen.
	if (leaving) return state.reveal > 0;
	return state.reveal < 1 || state.fullness !== +full;
}

const rect = (ctx, i, cols) =>
	ctx.rect((i % cols) * CELL, Math.floor(i / cols) * CELL, CELL - 1, CELL - 1);

function population(cells) {
	let n = 0;
	for (const cell of cells) n += cell;
	return n;
}
