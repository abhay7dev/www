<script>
	let { tags } = $props();
</script>

{#if tags.length}
	<ul class="tags" aria-label="Tags">
		{#each tags as tag (tag)}
			<li>#{tag}</li>
		{/each}
	</ul>
{/if}
