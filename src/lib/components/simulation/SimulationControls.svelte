<script>
	// The simulation's corner controls: on the homepage a picker (hidden in full screen) and a
	// full-screen button, everywhere a pause button. Presentational: the host owns all state.
	import { fade } from 'svelte/transition';
	import IconArrowsMaximize from '@tabler/icons-svelte-runes/icons/arrows-maximize';
	import IconArrowsMinimize from '@tabler/icons-svelte-runes/icons/arrows-minimize';
	import IconPlayerPause from '@tabler/icons-svelte-runes/icons/player-pause';
	import IconPlayerPlay from '@tabler/icons-svelte-runes/icons/player-play';
	import { simulations } from '#lib/simulation/registry.js';

	let { home, full, paused, chosen, onchoose, ontogglefull, ontogglepause } = $props();

	const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	// Leaving for /blog removes the controls with the background; they fade out together.
	const leave = () => ({ duration: reduced() ? 0 : 400 });
	// The homepage-only controls fade with the page change (and when full screen hides the picker).
	const homeFade = () => ({ duration: reduced() ? 0 : 200 });
</script>

<div class="controls" out:fade|global={leave()}>
	{#if home && !full}
		<fieldset class="picker" transition:fade={homeFade()}>
			<legend class="visually-hidden">Background simulation</legend>
			{#each simulations as entry (entry.id)}
				<label>
					<input
						type="radio"
						name="simulation"
						value={entry.id}
						checked={entry.id === chosen}
						onchange={() => onchoose(entry)}
					/>{entry.label}
				</label>
			{/each}
		</fieldset>
	{/if}
	<div class="buttons">
		{#if home}
			<button
				class="icon-button"
				type="button"
				transition:fade={homeFade()}
				onclick={ontogglefull}
				aria-label={full ? 'Exit full-screen simulation' : 'Show only the simulation'}
			>
				{#key full}
					<span class="swap">
						{#if full}
							<IconArrowsMinimize size={18} stroke={1.75} aria-hidden="true" />
						{:else}
							<IconArrowsMaximize size={18} stroke={1.75} aria-hidden="true" />
						{/if}
					</span>
				{/key}
			</button>
		{/if}
		<button
			class="icon-button"
			type="button"
			onclick={ontogglepause}
			aria-label={paused ? 'Play background animation' : 'Pause background animation'}
		>
			{#key paused}
				<span class="swap">
					{#if paused}
						<IconPlayerPlay size={18} stroke={1.75} aria-hidden="true" />
					{:else}
						<IconPlayerPause size={18} stroke={1.75} aria-hidden="true" />
					{/if}
				</span>
			{/key}
		</button>
	</div>
</div>

<style>
	/* Bottom right: the picker (homepage) above the full-screen (homepage) and pause buttons. */
	.controls {
		position: fixed;
		right: 1rem;
		bottom: 1rem;
		z-index: 5;
		display: grid;
		justify-items: end;
		gap: 0.5rem;
		animation: controls-in 400ms var(--ease-out) backwards;
	}
	@keyframes controls-in {
		from {
			opacity: 0;
		}
	}
	.buttons {
		display: flex;
		gap: 0.5rem;
	}
	.icon-button,
	.picker {
		background: var(--bg-raised);
		border: 1px solid var(--border);
	}
	.picker {
		display: grid;
		margin: 0;
		padding: 0.25rem;
		border-radius: var(--radius);
		font-family: var(--font-mono);
		font-size: 0.875rem;
	}
	label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.375rem 0.5rem;
		border-radius: var(--radius-sm);
		color: var(--text-muted);
		cursor: pointer;
	}
	label:hover,
	label:has(:checked) {
		color: var(--text);
	}
	input {
		margin: 0;
		accent-color: var(--accent);
	}
	/* The new icon grows in from small, so the arrows read as turning inward / outward. */
	.swap {
		display: grid;
		animation: swap 250ms var(--ease-out);
	}
	@keyframes swap {
		from {
			opacity: 0;
			scale: 0.5;
		}
	}
</style>
