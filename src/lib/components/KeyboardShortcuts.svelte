<script>
	// The shortcut list on /about, with the switch that turns them all off (WCAG 2.1.4: single-key
	// shortcuts must be possible to turn off). The switch needs JavaScript, like the shortcuts.
	import { onMount } from 'svelte';
	import { nav } from '#lib/site.js';
	import { setShortcutsEnabled, shortcutsEnabled } from '#lib/keyboard/shortcuts.js';

	let enabled = $state(null);
	onMount(() => (enabled = shortcutsEnabled()));
	const pages = ['Home', ...nav.map((link) => link.label)].join(', ');
</script>

<ul>
	{#if nav.length <= 9}
		<li><kbd>0</kbd>–<kbd>{nav.length}</kbd>: {pages}</li>
	{:else}
		<li><kbd>0</kbd>: Home</li>
	{/if}
	<li><kbd>←</kbd> <kbd>→</kbd>: the previous or next of those pages (not on blog posts)</li>
	<li>
		<kbd>F</kbd>: full-screen simulation on the homepage; <kbd>Esc</kbd> leaves it (the keys above are
		off while it is open)
	</li>
	<li><kbd>P</kbd>: pause or play the simulation on the homepage</li>
</ul>
{#if enabled !== null}
	<label class="shortcuts-switch">
		<input
			type="checkbox"
			checked={enabled}
			onchange={(event) => setShortcutsEnabled((enabled = event.currentTarget.checked))}
		/>
		Enable keyboard shortcuts
	</label>
{/if}

<style>
	.shortcuts-switch {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		cursor: pointer;
	}
	input {
		margin: 0;
		accent-color: var(--accent);
	}
</style>
