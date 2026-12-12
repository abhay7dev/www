<script>
	import { onMount } from 'svelte';
	import IconChevronDown from '@tabler/icons-svelte-runes/icons/chevron-down';
	import Head from '#lib/components/Head.svelte';
	import PostSummary from '#lib/components/blog/PostSummary.svelte';
	import { formatDate, plainTitle } from '#lib/blog/format.js';
	import Tags from '#lib/components/blog/Tags.svelte';
	import Title from '#lib/components/blog/Title.svelte';

	let { data } = $props();
	let list;

	const EASE_OUT = 'cubic-bezier(0.2, 0, 0, 1)';

	let enhanced = $state(false); // the open/close buttons only exist with JavaScript

	const isOpen = (group) => group.hasAttribute('data-open');

	/** Opens or closes a group, animating the height of its posts. */
	function setOpen(group, open) {
		const body = group.querySelector('.group-body');
		group.querySelector('.group-toggle')?.setAttribute('aria-expanded', String(open));
		body.getAnimations().forEach((animation) => animation.cancel());
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			group.toggleAttribute('data-open', open);
			body.hidden = !open;
			return;
		}
		if (open) {
			group.toggleAttribute('data-open', true);
			body.hidden = false;
		}
		group.classList.toggle('closing', !open); // flips the chevron as the close starts
		const height = `${body.offsetHeight}px`;
		body.style.overflow = 'hidden';
		const animation = body.animate(
			open
				? [
						{ height: '0px', opacity: 0 },
						{ height, opacity: 1 }
					]
				: [
						{ height, opacity: 1 },
						{ height: '0px', opacity: 0 }
					],
			{ duration: open ? 320 : 220, easing: EASE_OUT }
		);
		animation.onfinish = () => {
			body.style.overflow = '';
			group.classList.remove('closing');
			if (!open) {
				group.toggleAttribute('data-open', false);
				body.hidden = true;
			}
		};
	}

	const toggle = (group) => setOpen(group, !isOpen(group));

	// The button is the control for keyboards and assistive tech; for the pointer, the whole row
	// toggles too (except its title link, which navigates).
	function onHeadClick(event) {
		if (event.target.closest('a, button')) return;
		toggle(event.currentTarget.closest('.group'));
	}

	// Groups are prerendered open (readable without JS). Groups below the screen close now and
	// open as they scroll into view; once open they stay open. Archived groups start closed and
	// open only when asked (inside the closed Archive they would measure as on screen).
	onMount(() => {
		enhanced = true;
		const groups = [...list.querySelectorAll('.group')];
		const observer = new IntersectionObserver(
			(entries) => {
				for (const { isIntersecting, target } of entries) {
					if (!isIntersecting) continue;
					observer.unobserve(target);
					if (!isOpen(target)) setOpen(target, true);
				}
			},
			{ threshold: 0.4 }
		);
		const close = (group) => {
			group.toggleAttribute('data-open', false);
			group.querySelector('.group-body').hidden = true;
			group.querySelector('.group-toggle')?.setAttribute('aria-expanded', 'false');
		};
		for (const group of list.parentElement.querySelectorAll('.archive .group')) close(group);
		for (const group of groups) {
			if (group.getBoundingClientRect().top < innerHeight) continue;
			close(group);
			observer.observe(group);
		}
		return () => observer.disconnect();
	});
</script>

<Head title="Blog" description="Posts by Abhay Bhat." path="/blog" />

<h1>Blog</h1>

{#snippet entryCard(entry, i)}
	{#if entry.kind === 'post'}
		<li class="card" class:pinned={entry.pinned} style:--i={i}><PostSummary post={entry} /></li>
	{:else}
		<li class="card group-card" class:pinned={entry.pinned} style:--i={i}>
			<div class="group" data-open>
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the button below is the keyboard control) -->
				<div class="group-head" onclick={onHeadClick}>
					<span class="entry-head">
						<a href={entry.url}><Title text={entry.title} /></a>
						<time datetime={entry.date}>{formatDate(entry.date)}</time>
					</span>
					<span class="description">{entry.description}</span>
					<Tags tags={entry.tags} />
				</div>
				{#if enhanced}
					<button
						class="group-toggle"
						type="button"
						aria-expanded={true}
						aria-controls="{entry.slug}-posts"
						aria-label="Posts in {plainTitle(entry.title)}"
						onclick={(event) => toggle(event.currentTarget.closest('.group'))}
					>
						<IconChevronDown size={18} stroke={1.75} aria-hidden="true" />
					</button>
				{/if}
				<ul class="group-body" id="{entry.slug}-posts">
					{#each entry.posts as post (post.url)}
						<li class="row"><PostSummary {post} /></li>
					{/each}
				</ul>
			</div>
		</li>
	{/if}
{/snippet}

<ul class="post-list" bind:this={list}>
	{#each data.listing as entry, i (entry.url)}
		{@render entryCard(entry, i)}
	{:else}
		<li class="empty"><em>Nothing here yet :)</em></li>
	{/each}
</ul>

<!-- Posts and groups tagged "archive" (and groups made only of such posts), closed at the bottom. -->
{#if data.archive.length}
	<details class="archive">
		<summary>Archive</summary>
		<ul class="post-list">
			{#each data.archive as entry, i (entry.url)}
				{@render entryCard(entry, i)}
			{/each}
		</ul>
	</details>
{/if}
