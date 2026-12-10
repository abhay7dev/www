// External http(s) links open in a new tab, wherever they come from (articles, components).
// Without JavaScript they open in the same tab.
import { onMount } from 'svelte';

/** Call once from the root layout. */
export function externalLinksInNewTab() {
	onMount(() => {
		const onclick = (event) => {
			const link = event.target.closest?.('a[href]');
			if (!link || link.target || !/^https?:$/.test(link.protocol)) return;
			if (link.origin === location.origin) return;
			link.target = '_blank';
			link.rel = [...new Set([...link.rel.split(' '), 'noopener', 'noreferrer'])].join(' ').trim();
		};
		document.addEventListener('click', onclick, { capture: true });
		return () => document.removeEventListener('click', onclick, { capture: true });
	});
}
