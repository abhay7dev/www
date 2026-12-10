// Wires the navigation shortcuts (#lib/keyboard/shortcuts.js) to the page. SvelteKit moves focus
// to the new page and announces its title, as for a clicked link.
import { onMount } from 'svelte';
import { goto } from '$app/navigation';
import { isShortcut, shortcutTarget } from './shortcuts.js';

/** Call once from the root layout. */
export function navigationShortcuts() {
	onMount(() => {
		const onkeydown = (event) => {
			const href = isShortcut(event) && shortcutTarget(event.key, location.pathname);
			if (!href) return;
			event.preventDefault();
			goto(href);
		};
		document.addEventListener('keydown', onkeydown);
		return () => document.removeEventListener('keydown', onkeydown);
	});
}
