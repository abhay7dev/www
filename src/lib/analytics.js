// Umami, on the live site only (never dev or preview). It tracks SPA navigations itself;
// data-domains is a second guard should the script ever load elsewhere. Config: site.js.
import { onMount } from 'svelte';
import { analytics } from '#lib/site.js';

/** Call once from the root layout. */
export function loadAnalytics() {
	onMount(() => {
		if (location.hostname !== analytics.host) return;
		const script = document.createElement('script');
		script.defer = true;
		script.src = analytics.script;
		script.dataset.websiteId = analytics.websiteId;
		script.dataset.domains = analytics.host;
		document.head.append(script);
	});
}
