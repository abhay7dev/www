<script>
	import IconArrowLeft from '@tabler/icons-svelte-runes/icons/arrow-left';
	import IconArrowRight from '@tabler/icons-svelte-runes/icons/arrow-right';
	import Title from './Title.svelte';

	// Neighbors within a group: prev is the older post, next the newer one.
	let { prev, next } = $props();
</script>

{#if prev || next}
	<nav class="post-nav" aria-label="Previous and next post">
		{#if prev}
			<a href={prev.url} rel="prev"
				><IconArrowLeft size={16} stroke={1.75} aria-hidden="true" /><span
					><span class="dir">Previous</span><Title text={prev.title} /></span
				></a
			>
		{/if}
		{#if next}
			<a class="next" href={next.url} rel="next"
				><span><span class="dir">Next</span><Title text={next.title} /></span><IconArrowRight
					size={16}
					stroke={1.75}
					aria-hidden="true"
				/></a
			>
		{/if}
	</nav>
{/if}
