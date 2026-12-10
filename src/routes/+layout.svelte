<script>
	import '../app.css';
	import { page } from '$app/state';
	import regularLatin from '../fonts/FiraSans-Regular-latin.woff2?url';
	import Footer from '#lib/components/chrome/Footer.svelte';
	import Header from '#lib/components/chrome/Header.svelte';
	import SimulationBackground from '#lib/components/simulation/SimulationBackground.svelte';
	import { loadAnalytics } from '#lib/analytics.js';
	import { externalLinksInNewTab } from '#lib/external-links.js';
	import { navigationShortcuts } from '#lib/keyboard/navigation.js';
	import { routeTransitions } from '#lib/motion/route-transitions.js';

	let { children } = $props();
	let main;

	const onBlog = $derived(/^\/blog(\/|$)/.test(page.url.pathname));
	let lingering = $state(false); // mounted, and stays so on entering /blog until its exit ends
	$effect(() => {
		if (!onBlog) lingering = true;
	});

	routeTransitions(() => main);
	navigationShortcuts();
	externalLinksInNewTab();
	loadAnalytics();
</script>

<svelte:head>
	<link rel="preload" href={regularLatin} as="font" type="font/woff2" crossorigin="anonymous" />
</svelte:head>

<a class="skip-link" href="#main">Skip to content</a>

<Header />

<main id="main" bind:this={main}>
	{@render children()}
</main>

<Footer />

<!-- A page that starts under /blog never mounts the background, so it never loads the simulation.
	Navigating into /blog keeps it until its exit has played (e.g. the Space Needle taking itself
	down), then removes it; coming back out before then lets it build back up. -->
{#if !onBlog || lingering}
	<SimulationBackground
		home={page.url.pathname === '/'}
		away={onBlog}
		onleft={() => (lingering = false)}
	/>
{/if}
