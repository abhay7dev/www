<script>
	import IconChartBar from '@tabler/icons-svelte-runes/icons/chart-bar';
	import IconCode from '@tabler/icons-svelte-runes/icons/code';
	import IconLicense from '@tabler/icons-svelte-runes/icons/license';
	import IconRss from '@tabler/icons-svelte-runes/icons/rss';
	import IconSitemap from '@tabler/icons-svelte-runes/icons/sitemap';
	import { analytics, site } from '#lib/site.js';
</script>

<footer class="site-footer">
	<span>© 2026 {site.name}</span>
	<!-- Text stays visible on phones (no .label), unlike the icon-only links. -->
	<a class="icon-link" href="/licenses"
		><IconLicense size={18} stroke={1.75} aria-hidden="true" />Licenses</a
	>
	<a class="icon-link" href="/rss.xml">
		<IconRss size={18} stroke={1.75} aria-hidden="true" /><span class="label">RSS</span>
	</a>
	<a class="icon-link" href="/sitemap.xml">
		<IconSitemap size={18} stroke={1.75} aria-hidden="true" /><span class="label">Sitemap</span>
	</a>
	<a class="icon-link" href={analytics.share}>
		<IconChartBar size={18} stroke={1.75} aria-hidden="true" /><span class="label">Analytics</span>
	</a>
	<a class="icon-link" href={site.repo}>
		<IconCode size={18} stroke={1.75} aria-hidden="true" /><span class="label">Source</span>
	</a>
</footer>

<style>
	.site-footer {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.75rem 1.5rem;
		width: 100%;
		max-width: var(--wide);
		margin-inline: auto;
		/* The bottom leaves room for the fixed corner buttons (simulation controls, or contents on posts). */
		padding: 3rem var(--gutter) 5rem;
		font-family: var(--font-mono);
		font-size: 0.875rem;
		color: var(--text-muted);
		white-space: nowrap;
	}
	a {
		background: none;
		transition: color var(--duration) var(--ease-out);
	}
	a:hover {
		color: var(--text);
	}
	/* The padding gives a ~30px tap target; the negative margin keeps the layout unchanged. */
	.icon-link {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		flex-shrink: 0;
		padding: 0.375rem;
		margin: -0.375rem;
	}
	.icon-link :global(svg) {
		transition: translate var(--duration) var(--ease-out);
	}
	.icon-link:hover :global(svg) {
		translate: 0 -2px;
	}
	/* Phones: RSS and Source become icon-only (the text stays for screen readers). */
	@media (max-width: 30rem) {
		.site-footer {
			column-gap: 1rem;
		}
		.label {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
	}
</style>
