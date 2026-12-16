<script>
	import IconArrowUpRight from '@tabler/icons-svelte-runes/icons/arrow-up-right';
	import IconBrandDiscord from '@tabler/icons-svelte-runes/icons/brand-discord';
	import IconBrandGithub from '@tabler/icons-svelte-runes/icons/brand-github';
	import IconBrandLinkedin from '@tabler/icons-svelte-runes/icons/brand-linkedin';
	import IconBrandSpotify from '@tabler/icons-svelte-runes/icons/brand-spotify';
	import IconBrandX from '@tabler/icons-svelte-runes/icons/brand-x';
	import IconFileCv from '@tabler/icons-svelte-runes/icons/file-cv';
	import IconMail from '@tabler/icons-svelte-runes/icons/mail';
	import { onMount } from 'svelte';
	import CopyButton from '#lib/components/blog/CopyButton.svelte';
	import Head from '#lib/components/Head.svelte';
	import { contact, emailAddress, mailto } from '#lib/site.js';

	// Handles are derived from the URLs, so they cannot drift from them.
	const handle = (url) => new URL(url).pathname.split('/').filter(Boolean).at(-1);

	// Each service gets its own Catppuccin color, spread around the palette.
	const links = [
		...contact.emails.map((email) => ({
			href: mailto(email),
			label: 'Email',
			detail: emailAddress(email),
			color: 'var(--ctp-peach)',
			icon: IconMail
		})),
		{
			href: contact.github,
			label: 'GitHub',
			detail: handle(contact.github),
			color: 'var(--ctp-green)',
			icon: IconBrandGithub
		},
		{
			href: contact.linkedin,
			label: 'LinkedIn',
			detail: handle(contact.linkedin),
			color: 'var(--ctp-sapphire)',
			icon: IconBrandLinkedin
		},
		{
			href: contact.x,
			label: 'X',
			detail: `@${handle(contact.x)}`,
			color: 'var(--ctp-pink)',
			icon: IconBrandX
		},
		// Shown once supplied in site.js.
		contact.resume && {
			href: contact.resume,
			label: 'Résumé',
			detail: 'PDF',
			copy: false,
			color: 'var(--ctp-yellow)',
			icon: IconFileCv
		},
		{
			href: contact.discord,
			label: 'Discord',
			detail: contact.discordName,
			color: 'var(--ctp-blue)',
			icon: IconBrandDiscord
		},
		{
			href: contact.spotify,
			label: 'Spotify',
			detail: contact.spotifyName,
			color: 'var(--ctp-teal)',
			icon: IconBrandSpotify
		}
	].filter(Boolean);

	// The copy buttons need the clipboard API, so they appear only after hydration.
	let enhanced = $state(false);
	onMount(() => (enhanced = true));
</script>

<Head title="Contact" description="Ways to reach Abhay Bhat." path="/contact" />

<h1>Contact</h1>

<p class="intro">
	Feel free to reach me at any of the places listed below. Looking forward to hearing from you :)
</p>

<!-- The link fills the row; the copy button is a sibling stacked over it (a button cannot sit
     inside a link), with space kept for it in the link's grid. -->
<ul class="links" class:enhanced>
	{#each links as { href, label, detail, color, copy = true, icon: Icon }, i (href)}
		<li style:--i={i} style:--color={color}>
			<a {href} rel="me">
				<span class="icon"><Icon size={22} stroke={1.75} aria-hidden="true" /></span>
				<span class="label">{label}</span>
				<span class="detail">{detail}</span>
				<span class="copy-space"></span>
				<span class="arrow"><IconArrowUpRight size={18} stroke={1.75} aria-hidden="true" /></span>
			</a>
			{#if enhanced && copy}
				<div class="copy"><CopyButton text={detail} label="Copy {label} {detail}" /></div>
			{/if}
		</li>
	{/each}
</ul>

<style>
	.intro {
		color: var(--text-muted);
		margin-block-end: 2rem;
	}
	.links {
		display: grid;
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: grid;
		margin: 0;
	}
	li > * {
		grid-area: 1 / 1;
	}
	a {
		display: grid;
		grid-template-columns: auto auto 1fr auto auto;
		align-items: center;
		gap: 1rem;
		padding: 1rem 1.25rem;
		border: 1px solid transparent;
		border-radius: var(--radius);
		background: var(--bg-raised);
		transition: border-color var(--duration) var(--ease-out);
	}
	/* li:hover, so the row stays highlighted while the pointer is on the copy button. */
	li:hover a {
		border-color: color-mix(in srgb, var(--color) 50%, transparent);
	}
	/* 2rem for the copy button, minus the gap that the empty column would otherwise add. */
	.enhanced .copy-space {
		width: 2rem;
	}
	.links:not(.enhanced) .copy-space {
		margin-inline-start: -1rem;
	}
	/* Over the reserved space: right padding + arrow + gap. */
	.copy {
		justify-self: end;
		align-self: center;
		margin-inline-end: calc(1.25rem + 18px + 1rem);
	}
	.copy :global(.copy-button) {
		color: var(--text-muted);
	}
	.copy :global(.copy-button:hover) {
		color: var(--color);
	}
	/* The icon sits on a tile of its own color. */
	.icon {
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: var(--radius-sm);
		background: color-mix(in srgb, var(--color) 16%, transparent);
		color: var(--color);
	}
	.label {
		font-family: var(--font-mono);
		font-weight: 600;
	}
	.detail {
		font-family: var(--font-mono);
		font-size: 0.875rem;
		color: var(--text-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.arrow {
		display: grid;
		color: var(--text-muted);
		transition:
			translate var(--duration) var(--ease-out),
			color var(--duration) var(--ease-out);
	}
	li:hover .arrow {
		color: var(--color);
		translate: 2px -2px;
	}
</style>
