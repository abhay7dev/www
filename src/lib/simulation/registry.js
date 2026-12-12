// Adding a simulation: make a folder here (./<name>/) holding its sketch, its tests, and optionally
// its panel, then add an entry below. Nothing else needs to change.
//
// Background simulations, in menu order; the first is the default. Each entry loads its sketch on
// demand: a module exporting setup, draw, and spawn (e.g. ./game-of-life/game-of-life.js), and
// optionally key, erase, and drag. An entry may also load a `panel`: a Svelte component shown only in
// full screen (help, settings). It gets `simulation` (the controller; read `simulation.state`),
// `revision` (bumped whenever a key changed the state: re-read it), and `onchange` (call it after
// changing the state yourself); it may export `key(event)`, offered each key before the sketch.
//
// Pointer: a click calls `spawn(state, { x, y, full, width, height })` (CSS px). In full screen, a
// right click calls `erase(state, { x, y })` instead of opening the context menu (sketches without
// erase keep the menu), and a drag calls `drag(state, { phase, dx, dy, time })` with phase
// 'start', 'move' (dx/dy in px since the last call), then 'end'; the click that ends a drag is
// swallowed. Sketches with `drag` get a grab cursor in full screen. Elements marked
// `data-simulation-ui` never spawn, erase, or drag.
//
// Keys, in full screen only (homepage): Escape, F (leave full screen) and P (pause) are reserved;
// every other key without Ctrl/Cmd/Alt goes to `key(state, event)`, including digits and arrows (the
// site's own shortcuts are off in full screen). Return true to claim the key: its default is then
// prevented and the board redrawn. Repeats and Shift are passed through; `event.repeat` and
// `event.shiftKey` tell them apart. The draw call's `full` flag says whether it is full screen; a sketch eases its own switch
// (the runner plays frames for it even while paused), jumping when `reducedMotion` is true.
// `draw` returns true while an animation of its own (an entrance, that switch) is unfinished:
// the runner then keeps drawing frames, with `advance: false`, even while paused. Pausing stops
// the simulation, not those.
//
// Entrances and exits: a sketch builds itself in on start, and takes itself down while `leaving`
// is true (switching simulations, going to the blog), returning true from draw until done. On a
// switch the previous simulation's exit plays on a second canvas while the new one builds.
// Turning keyboard shortcuts off on /about turns these off too (WCAG 2.1.4).
export const simulations = [
	{
		id: 'space-needle',
		label: 'Space Needle',
		load: () => import('./space-needle/space-needle.js'),
		panel: () => import('./space-needle/HelpPanel.svelte')
	},
	{
		id: 'life',
		label: 'Game of Life',
		load: () => import('./game-of-life/game-of-life.js'),
		panel: () => import('./game-of-life/HelpPanel.svelte')
	}
];

const KEY = 'simulation';

/** The remembered simulation, or the first one when none (or an unknown one) is stored. */
export function readSimulation() {
	let id = null;
	try {
		id = localStorage.getItem(KEY);
	} catch {
		// Storage blocked: use the default.
	}
	return simulations.find((s) => s.id === id) ?? simulations[0];
}

export function writeSimulation(id) {
	try {
		localStorage.setItem(KEY, id);
	} catch {
		// Storage blocked: the choice lasts for this page only.
	}
}
