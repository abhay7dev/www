<script module>
	// Survives leaving and re-entering full screen (the panel is unmounted in between), and is
	// shared by every simulation's panel: one help window, in one place.
	const saved = { hidden: false, pos: null };
</script>

<script>
	// A small terminal-style window for a simulation's full-screen help (top right): square
	// corners, the title set into the top border, draggable by any non-control part. X (key or
	// button) hides it behind a "?" button. A simulation's panel wraps its content in this and
	// forwards its `key` export here. Content styling: a <dl> of keys gets the two-column layout.
	import { tick } from 'svelte';
	import { fade } from 'svelte/transition';

	let { title, children } = $props();
	const id = $props.id();
	let hidden = $state(saved.hidden);
	let pos = $state(saved.pos); // { x, y } in px after a drag; null = the top-right corner
	let panel = $state();
	let helpButton = $state();
	let closeButton = $state();

	const fadeOptions = () => ({
		duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 150
	});

	// Focus follows the swap, so keyboard users are never left on a vanished control.
	async function setHidden(value) {
		const focused = document.activeElement;
		hidden = saved.hidden = value;
		await tick();
		if (value && panel?.contains(focused)) helpButton?.focus();
		if (!value && focused === helpButton) closeButton?.focus();
	}

	/** X shows or hides the window. Returns true if it used the key. */
	export function key(event) {
		if (event.key.toLowerCase() !== 'x' || event.repeat) return false;
		setHidden(!hidden);
		return true;
	}

	function onpointerdown(event) {
		if (event.button !== 0 || event.target.closest('button, label, input')) return;
		const rect = panel.getBoundingClientRect();
		const dx = event.clientX - rect.left;
		const dy = event.clientY - rect.top;
		const clamp = (v, max) => Math.min(Math.max(v, 0), Math.max(max, 0));
		const move = (e) => {
			pos = saved.pos = {
				x: clamp(e.clientX - dx, innerWidth - rect.width),
				y: clamp(e.clientY - dy, innerHeight - rect.height)
			};
		};
		const up = () => {
			panel.removeEventListener('pointermove', move);
			panel.removeEventListener('pointerup', up);
			panel.removeEventListener('pointercancel', up);
		};
		panel.setPointerCapture(event.pointerId);
		panel.addEventListener('pointermove', move);
		panel.addEventListener('pointerup', up);
		panel.addEventListener('pointercancel', up);
	}
</script>

{#if hidden}
	<button
		class="icon-button help"
		type="button"
		data-simulation-ui
		bind:this={helpButton}
		onclick={() => setHidden(false)}
		aria-label="Show {title} help"
		transition:fade={fadeOptions()}>?</button
	>
{:else}
	<section
		class="tui"
		class:moved={pos}
		data-simulation-ui
		aria-labelledby={id}
		bind:this={panel}
		style:left={pos && `${pos.x}px`}
		style:top={pos && `${pos.y}px`}
		{onpointerdown}
		transition:fade={fadeOptions()}
	>
		<header>
			<h2 {id}>{title}</h2>
			<button
				type="button"
				bind:this={closeButton}
				onclick={() => setHidden(true)}
				aria-label="Hide help">[x]</button
			>
		</header>
		{@render children()}
	</section>
{/if}

<style>
	/* Square corners and a title set into the top border: a terminal window, on purpose unlike
	   the site's rounded popups. */
	.tui,
	.help {
		position: fixed;
		top: 1rem;
		right: 1rem;
		z-index: 6;
	}
	.tui {
		width: min(21rem, calc(100vw - 2rem));
		padding: 0 1rem 0.75rem;
		border: 1px solid var(--text-faint);
		background: var(--bg-raised);
		color: var(--text-muted);
		font-family: var(--font-mono);
		font-size: 0.875rem;
		line-height: 1.6;
		cursor: move;
		user-select: none;
		touch-action: none;
	}
	.tui.moved {
		right: auto;
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin: -0.8em -0.5rem 0.5rem;
	}
	h2,
	header button {
		margin: 0;
		padding: 0 0.5ch;
		background: var(--bg-raised);
		font: inherit;
	}
	h2 {
		color: var(--heading-accent);
		font-weight: 600;
	}
	header button {
		border: 0;
		border-radius: var(--radius-sm);
		color: var(--text-muted);
		cursor: pointer;
	}
	header button:hover {
		color: var(--text);
	}
	.tui :global(dl) {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.125rem 2ch;
		margin: 0;
	}
	.tui :global(dt) {
		color: var(--tag);
	}
	.tui :global(dd) {
		margin: 0;
	}
	.help {
		background: var(--bg-raised);
		border: 1px solid var(--border);
		font-family: var(--font-mono);
		font-size: 1rem;
	}
</style>
