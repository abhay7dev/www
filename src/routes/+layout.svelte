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

<!-- Never under /blog, so blog pages never load the simulation. -->
{#if !/^\/blog(\/|$)/.test(page.url.pathname)}
	<SimulationBackground home={page.url.pathname === '/'} />
{/if}
