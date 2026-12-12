<script module>
	// Where the marker was on the last page shown, so the next page can slide it from there.
	let last = null; // { group, y, height }
</script>

<script>
	// The pages of a documentation group (a group tagged "documentation"), shown on each of its
	// posts: a sticky list left of the article on wide screens, and a collapsed "Page n of m"
	// dropdown above it otherwise. The current page is marked like the active TOC section.
	import { onMount } from 'svelte';
	import Title from './Title.svelte';

	// docs: { title, url, pages: [{ title, url }] } in reading order; current: this post's URL.
	let { docs, current } = $props();

	const index = $derived(docs.pages.findIndex((page) => page.url === current));

	// The Lavender bar beside the current page. Each page renders its own list, so the bar starts
	// where the previous page of this group left it and slides to this page's row.
	let side;
	let marker = $state(null); // { y, height }
	let markerReady = $state(false);

	// Measures this page's row; the side list is hidden below 80rem, so it is measured again
	// whenever its size changes (e.g. the window widens).
	function measure() {
		const link = side.querySelector('a[aria-current]');
		if (!link.offsetParent) return false;
		// From the rects, not offsetTop: while the rows cascade in (route-transitions.js), a row
		// with a transform becomes the link's offsetParent and offsetTop reads 0. The cascade only
		// slides sideways, so the vertical position is right even mid-animation.
		const row = link.getBoundingClientRect();
		const top = row.top - side.getBoundingClientRect().top - side.clientTop + side.scrollTop;
		marker = { y: top, height: row.height };
		last = { group: docs.url, ...marker };
		return true;
	}

	onMount(() => {
		const from = last?.group === docs.url ? last : null;
		const resize = new ResizeObserver(() => measure());
		let frame = 0;
		if (from && side.offsetParent) {
			marker = from;
			// Paint it at the old row first, then let the transition carry it to this one.
			frame = requestAnimationFrame(() => {
				frame = requestAnimationFrame(() => {
					markerReady = true;
					measure();
					resize.observe(side);
				});
			});
		} else {
			measure();
			resize.observe(side);
			frame = requestAnimationFrame(() => (markerReady = true));
		}
		return () => {
			cancelAnimationFrame(frame);
			resize.disconnect();
		};
	});
</script>

{#snippet pages()}
	<ol>
		{#each docs.pages as page (page.url)}
			<li>
				<a href={page.url} aria-current={page.url === current ? 'page' : undefined}
					><Title text={page.title} /></a
				>
			</li>
		{/each}
	</ol>
{/snippet}

<!-- Two copies, one per breakpoint; CSS hides the inactive one (display: none also hides it from assistive tech). -->
<details class="toc-inline docs-inline">
	<!-- One child, so the label sits like the Contents dropdown's, beside the chevron. -->
	<summary
		><span
			>Page {index + 1} of {docs.pages.length}<span class="docs-current"
				><Title text={docs.pages[index].title} /></span
			></span
		></summary
	>
	{@render pages()}
</details>
<nav class="docs-side" data-group={docs.url} aria-label="Pages in {docs.title}" bind:this={side}>
	<a class="docs-title" href={docs.url}><Title text={docs.title} /></a>
	{@render pages()}
	{#if marker}
		<span
			class="toc-marker docs-marker"
			class:ready={markerReady}
			style:translate="0 {marker.y}px"
			style:height="{marker.height}px"
		></span>
	{/if}
</nav>
