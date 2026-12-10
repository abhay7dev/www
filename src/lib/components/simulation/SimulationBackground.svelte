<script>
	// The background simulation, dimmed behind every page. Mounted by the root layout outside
	// <main>, so route transitions never fade it; the root layout leaves it out under /blog, which
	// therefore never loads the simulation chunk. Owns the running simulation (#lib/simulation),
	// the homepage's full-screen mode, and the simulation's keys (#lib/keyboard/simulation-keys.js);
	// the corner buttons are SimulationControls.
	import { onMount, tick } from 'svelte';
	import { fade } from 'svelte/transition';
	import { isShortcut, shortcutsEnabled } from '#lib/keyboard/shortcuts.js';
	import { simulationKeyAction } from '#lib/keyboard/simulation-keys.js';
	import { readSimulation, writeSimulation } from '#lib/simulation/registry.js';
	import { currentPalette, onThemeChange } from '#lib/theme/theme.js';
	import SimulationControls from './SimulationControls.svelte';

	// home: the homepage, whose first load fades the background up after the name types in.
	let { home = false } = $props();
	let canvas;
	const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	let simulation = $state(null); // the runner's controller
	let paused = $state(false);
	let chosen = $state(null); // id of the running simulation
	let full = $state(false); // full-screen simulation (homepage only)
	let Panel = $state(null); // the simulation's full-screen panel component, if it has one
	let panel = $state(); // its instance (for its optional key())
	let revision = $state(0); // bumped when a key changes the sketch's state, so the panel re-reads it
	let start; // the runner's start(), loaded on mount
	let destroyed = false;

	/** Swaps in a simulation; the old one keeps running until the new one has loaded. */
	async function run(entry) {
		chosen = entry.id;
		const [sketch, panelModule] = await Promise.all([entry.load(), entry.panel?.()]);
		if (destroyed || chosen !== entry.id) return;
		Panel = panelModule?.default ?? null;
		simulation?.stop();
		simulation = start(canvas, { sketch, palette: currentPalette(), reducedMotion: reduced() });
		if (!simulation) return;
		paused = simulation.paused; // starts paused under reduced motion; the reader can play it
		simulation.setFull(full);
	}

	onMount(() => {
		const stopTheme = onThemeChange(() => simulation?.setPalette(currentPalette()));
		import('#lib/simulation/runner.js').then((module) => {
			if (destroyed) return;
			start = module.start;
			run(readSimulation());
		});
		// Capture on window: runs before the page's own key listeners (on document), so in full
		// screen it can keep keys from them.
		const onkeydown = (event) => {
			if (!home || !simulation) return;
			if (full) event.stopPropagation(); // not preventDefault: Tab, Ctrl+R… keep working
			const action = simulationKeyAction(event, {
				full,
				shortcut: isShortcut(event),
				enabled: shortcutsEnabled()
			});
			if (action === 'leave') setFull(false);
			else if (action === 'full') setFull(!full);
			else if (action === 'pause') togglePaused();
			else if (action !== 'offer' || !offer(event)) return;
			event.preventDefault();
		};
		addEventListener('keydown', onkeydown, { capture: true });
		return () => {
			destroyed = true;
			stopTheme();
			simulation?.stop();
			removeEventListener('keydown', onkeydown, { capture: true });
			document.documentElement.classList.remove('simulation-only');
		};
	});

	/** Offers a full-screen key to the simulation: its panel first, then its sketch. */
	function offer(event) {
		if (panel?.key?.(event)) return true;
		if (!simulation.key(event)) return false;
		revision++; // the panel re-reads the sketch's state
		return true;
	}

	// Navigating away (e.g. with a number key) leaves full screen.
	$effect(() => {
		if (!home && full) setFull(false, false);
	});

	function setFull(on, animate = true) {
		const apply = async () => {
			full = on;
			document.documentElement.classList.toggle('simulation-only', on);
			simulation?.setFull(on);
			await tick();
		};
		if (!animate || !document.startViewTransition || reduced()) return apply();
		document.startViewTransition(apply); // the page cross-fades away / back
	}

	function choose(entry) {
		writeSimulation(entry.id);
		run(entry);
	}

	function togglePaused() {
		paused = !paused;
		simulation.setPaused(paused);
	}
</script>

<!-- Leaving for /blog removes this component; it fades out instead of vanishing. -->
<div
	class="background"
	class:home
	aria-hidden="true"
	out:fade|global={{ duration: reduced() ? 0 : 400 }}
>
	<canvas bind:this={canvas}></canvas>
</div>

{#if simulation}
	{#if full && Panel}
		<Panel bind:this={panel} {simulation} {revision} onchange={() => revision++} />
	{/if}
	<SimulationControls
		{home}
		{full}
		{paused}
		{chosen}
		onchoose={choose}
		ontogglefull={() => setFull(!full)}
		ontogglepause={togglePaused}
	/>
{/if}

<style>
	.background {
		position: fixed;
		inset: 0;
		z-index: -1;
		pointer-events: none;
		animation: background-in 800ms var(--ease-out) backwards;
	}
	canvas {
		display: block;
		width: 100%;
		height: 100%;
	}
	/* Homepage first load: the background fades up after the name has typed in. */
	:global(:root:not(.navigated)) .background.home {
		animation-delay: 1.1s;
	}
	@keyframes background-in {
		from {
			opacity: 0;
		}
	}
</style>
