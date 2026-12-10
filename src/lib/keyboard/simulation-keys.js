// What a keydown on the homepage means for the background simulation. Pure, so the rules are
// tested on their own; SimulationBackground.svelte carries the action out.
//
// - Escape in full screen: 'leave'.
// - F / P (when single-key shortcuts may fire): 'full' (toggle full screen) / 'pause'.
// - Any other key in full screen without Ctrl/Cmd/Alt, while shortcuts are enabled: 'offer' (to
//   the simulation's panel, then its sketch; see #lib/simulation/registry.js).
// - Otherwise null: the key is not the simulation's.

/**
 * @param {KeyboardEvent} event
 * @param {{ full: boolean, shortcut: boolean, enabled: boolean }} context `shortcut`: isShortcut()
 *   allows it; `enabled`: shortcuts are switched on.
 * @returns {'leave' | 'full' | 'pause' | 'offer' | null}
 */
export function simulationKeyAction(event, { full, shortcut, enabled }) {
	const key = event.key?.toLowerCase();
	if (full && key === 'escape') return 'leave';
	if (shortcut && key === 'f') return 'full';
	if (shortcut && key === 'p') return 'pause';
	if (full && enabled && !event.ctrlKey && !event.metaKey && !event.altKey) return 'offer';
	return null;
}
