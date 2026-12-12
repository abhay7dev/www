<script>
	import Article from '#lib/components/blog/Article.svelte';

	let { data } = $props();
</script>

{#key data.source}
	<Article
		post={data.post}
		content={data.content}
		back={data.back}
		prev={data.prev}
		next={data.next}
		docs={data.docs}
	/>
{/key}
