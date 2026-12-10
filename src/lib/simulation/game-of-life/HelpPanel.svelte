<script module>
	// Survives leaving and re-entering full screen (the panel is unmounted in between).
	const saved = { hidden: false, pos: null };
</script>

<script>
	// The Game of Life's full-screen help: a small terminal-style window, top right, draggable by
	// any non-control part. It lists the controls and switches the click brush (also T). X (key or
	// button) hides it behind a "?" button. Loaded as the simulation's `panel` (../registry.js).
	import { tick } from 'svelte';
	import { fade } from 'svelte/transition';

	let { simulation, revision, onchange } = $props();
	let hidden = $state(saved.hidden);
	let pos = $state(saved.pos); // { x, y } in px after a drag; null = the top-right corner
	let panel = $state();
	let helpButton = $state();
	let closeButton = $state();

	// The brush lives in the sketch's state; `revision` says a key (T) may have changed it.
	const single = $derived.by(() => {
		void revision;
		return simulation.state.single;
	});
	const fadeOptions = () => ({
		duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 150
	});

	function setBrush(value) {
		simulation.state.single = value;
		onchange();
	}

	// Focus follows the swap, so keyboard users are never left on a vanished control.
	async function setHidden(value) {
		const focused = document.activeElement;
		hidden = saved.hidden = value;
		await tick();
		if (value && panel?.contains(focused)) helpButton?.focus();
		if (!value && focused === helpButton) closeButton?.focus();
	}

	/** Offered every full-screen key before the sketch; X shows or hides the panel. */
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
		aria-label="Show Game of Life help"
		transition:fade={fadeOptions()}>?</button
	>
{:else}
	<section
		class="tui"
		class:moved={pos}
		data-simulation-ui
		aria-labelledby="life-help-title"
		bind:this={panel}
		style:left={pos && `${pos.x}px`}
		style:top={pos && `${pos.y}px`}
		{onpointerdown}
		transition:fade={fadeOptions()}
	>
		<header>
			<h2 id="life-help-title">Game of Life</h2>
			<button
				type="button"
				bind:this={closeButton}
				onclick={() => setHidden(true)}
				aria-label="Hide help">[x]</button
			>
		</header>
		<dl>
			<dt>click</dt>
			<dd>add {single ? 'one cell' : 'a random pattern'}</dd>
			<dt>right click</dt>
			<dd>remove a cell</dd>
			<dt>t</dt>
			<dd>
				<fieldset>
					<legend>brush</legend>
					<label
						><input
							class="visually-hidden"
							type="radio"
							name="life-brush"
							checked={!single}
							onchange={() => setBrush(false)}
						/>patterns</label
					>
					<label
						><input
							class="visually-hidden"
							type="radio"
							name="life-brush"
							checked={single}
							onchange={() => setBrush(true)}
						/>cell</label
					>
				</fieldset>
			</dd>
			<dt>p</dt>
			<dd>pause / play</dd>
			<dt>x</dt>
			<dd>hide this help</dd>
			<dt>esc</dt>
			<dd>leave full screen</dd>
		</dl>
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
	dl {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.125rem 2ch;
		margin: 0;
	}
	dt {
		color: var(--tag);
	}
	dd {
		margin: 0;
	}
	/* "brush" on its own line, then one option per line, at any panel width. */
	fieldset {
		display: grid;
		justify-items: start;
		margin: 0;
		padding: 0;
		border: 0;
	}
	legend {
		padding: 0;
	}
	label {
		border-radius: var(--radius-sm);
		cursor: pointer;
	}
	label::before {
		content: '( ) ' / '';
		white-space: pre;
	}
	label:has(:checked) {
		color: var(--text);
	}
	label:has(:checked)::before {
		content: '(•) ' / '';
	}
	label:hover {
		color: var(--text);
	}
	label:has(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.help {
		background: var(--bg-raised);
		border: 1px solid var(--border);
		font-family: var(--font-mono);
		font-size: 1rem;
	}
</style>
