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
	// away: the page is one the simulation never runs on (the blog): play the exit, then call
	// onleft so the layout removes this component. Back before that, the entrance plays again.
	let { home = false, away = false, onleft = () => {} } = $props();
	// Two stacked canvases: the running simulation draws on one; while switching, the previous one
	// plays its exit on the other as the new one builds.
	const canvases = [];
	let layer = 0; // the running simulation's canvas
	let outgoing = null; // the previous simulation, still playing its exit
	const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	// raw: a deep $state would proxy the controller, and left() compares it with the runner it got.
	let simulation = $state.raw(null); // the runner's controller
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
		// The homepage's first load fades the background in after the name types out (1.1s, see the
		// style below): hold the clock until then so an entrance (the Space Needle building) is seen.
		const firstHome = home && !document.documentElement.classList.contains('navigated');
		const previous = simulation;
		const delay = firstHome && !previous ? 1000 : 0;
		// A quick switch back cuts short an exit still playing on the other canvas.
		outgoing?.stop();
		outgoing = null;
		const target = previous ? 1 - layer : layer;
		const runner = start(canvases[target], {
			sketch,
			palette: currentPalette(),
			reducedMotion: reduced(),
			delay,
			onLeft: () => left(runner)
		});
		if (!runner) {
			previous?.stop();
			simulation = null;
			return onleft(); // no canvas: nothing to play
		}
		if (previous) {
			outgoing = previous;
			previous.setLeaving(true); // its exit plays while this one builds
		}
		layer = target;
		simulation = runner;
		simulation.setRoom(room);
		simulation.setLeaving(away);
		paused = simulation.paused; // starts paused under reduced motion; the reader can play it
		simulation.setFull(full);
	}

	// The open area beside the page's text ({ left, right, top?, bottom? } px), so a sketch can stand
	// clear of it. Usually everything right of the content column. The homepage's text is narrower
	// than its column and the picker fills the corner, so there it is the area between those two,
	// from the header down.
	let room = null;
	function measure() {
		const main = document.getElementById('main');
		if (!main || full || destroyed) return; // full screen hides the picker: keep the last room
		const { clientWidth, clientHeight } = document.documentElement;
		const hero = home && main.querySelector('.hero');
		if (hero) {
			const texts = [...hero.children, document.querySelector('.site-footer').lastElementChild];
			room = {
				// scrollWidth: the name's box is still growing while it types in.
				left: Math.max(...texts.map((el) => el.getBoundingClientRect().left + el.scrollWidth)),
				right: document.querySelector('.picker')?.getBoundingClientRect().left ?? clientWidth,
				top: document.querySelector('.site-header').offsetHeight,
				bottom: clientHeight
			};
		} else {
			const padding = parseFloat(getComputedStyle(main).paddingRight);
			room = { left: main.getBoundingClientRect().right - padding, right: clientWidth };
		}
		simulation?.setRoom(room);
	}

	// Once the page and the picker have rendered.
	$effect(() => {
		void [home, full, simulation];
		tick().then(measure);
	});

	$effect(() => {
		if (away && !simulation) onleft(); // not started yet (or no canvas): nothing to play
		simulation?.setLeaving(away);
	});

	onMount(() => {
		const stopTheme = onThemeChange(() => simulation?.setPalette(currentPalette()));
		// <main> changes width between pages (Projects is wider); a wider window only moves it.
		const mainResize = new ResizeObserver(measure);
		mainResize.observe(document.getElementById('main'));
		addEventListener('resize', measure);
		document.fonts.ready.then(measure);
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
			mainResize.disconnect();
			removeEventListener('resize', measure);
			simulation?.stop();
			outgoing?.stop();
			removeEventListener('keydown', onkeydown, { capture: true });
			document.documentElement.classList.remove('simulation-only');
		};
	});

	/** A simulation has finished its exit: the running one when leaving for the blog, else the
	 * previous one after a switch. */
	function left(runner) {
		if (runner === simulation) return onleft();
		runner.stop();
		if (outgoing === runner) outgoing = null;
	}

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
		// The page cross-fades away / back; the canvas stays live on top (see the style below),
		// so the sketch's own transition shows instead of two cross-faded snapshots.
		const root = document.documentElement;
		root.classList.add('simulation-flight');
		document
			.startViewTransition(apply)
			.finished.finally(() => root.classList.remove('simulation-flight'));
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
	<canvas bind:this={canvases[0]}></canvas>
	<canvas bind:this={canvases[1]}></canvas>
</div>

{#if simulation}
	{#if full && Panel}
		<Panel bind:this={panel} {simulation} {revision} onchange={() => revision++} />
	{/if}
	{#if !away}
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
		position: absolute;
		inset: 0;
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
	/* During the full-screen switch the canvas is its own live view-transition layer: no old
	   snapshot, no animation, so whatever the sketch draws (e.g. the Space Needle flying to the
	   center) plays through the page's cross-fade. */
	:global(:root.simulation-flight) .background {
		view-transition-name: simulation;
	}
	:global(::view-transition-old(simulation)) {
		display: none;
	}
	:global(::view-transition-new(simulation)),
	:global(::view-transition-group(simulation)) {
		animation: none;
	}
</style>
