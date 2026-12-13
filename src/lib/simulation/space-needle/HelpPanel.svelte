<script>
	// The Space Needle's full-screen help: how to turn it. Loaded as the simulation's `panel`
	// (../registry.js); the window itself is TuiPanel.
	import TuiPanel from '#lib/components/simulation/TuiPanel.svelte';

	let tui;

	/** Offered every full-screen key before the sketch. */
	export const key = (event) => tui.key(event);
</script>

<TuiPanel title="Space Needle" bind:this={tui}>
	<dl>
		<dt>drag</dt>
		<dd>turn and tilt</dd>
		<dt>click</dt>
		<dd>give it a spin</dd>
		<dt>← →</dt>
		<dd>turn</dd>
		<dt>↑ ↓</dt>
		<dd>tilt</dd>
		<dt>+ −</dt>
		<dd>zoom in / out</dd>
		<dt>r</dt>
		<dd>reset the view</dd>
		<dt>p</dt>
		<dd>pause / play</dd>
		<dt>x</dt>
		<dd>hide this help</dd>
		<dt>esc</dt>
		<dd>leave full screen</dd>
	</dl>
</TuiPanel>
