<script>
	// The Game of Life's full-screen help: the controls, and a switch for the click brush (also T).
	// Loaded as the simulation's `panel` (../registry.js); the window itself is TuiPanel.
	import TuiPanel from '#lib/components/simulation/TuiPanel.svelte';

	let { simulation, revision, onchange } = $props();
	let tui;

	// The brush lives in the sketch's state; `revision` says a key (T) may have changed it.
	const single = $derived.by(() => {
		void revision;
		return simulation.state.single;
	});

	function setBrush(value) {
		simulation.state.single = value;
		onchange();
	}

	/** Offered every full-screen key before the sketch. */
	export const key = (event) => tui.key(event);
</script>

<TuiPanel title="Game of Life" bind:this={tui}>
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
</TuiPanel>

<style>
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
</style>
