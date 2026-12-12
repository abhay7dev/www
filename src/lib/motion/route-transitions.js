// Route transitions: the current page's visible blocks fade out top to bottom, then the new
// page's blocks rise in. The first page load gets the same entrance from CSS (app.css), which
// works without JavaScript; the `navigated` class on <html> switches that off afterwards. The
// footer flies from where it sat to where it sits on the new page (down off screen when the new
// page is long, up when it is short). A documentation page list (DocsNav) has its own motion:
// it stays put between pages of its set, and otherwise its rows cascade in from, or out to, the
// left, with the current-page marker riding along. Between pages of one documentation set, the
// back link and the side contents' title stay put too, and the previous/next links slide into
// their new places (see slidePostNav).
import { onMount } from 'svelte';
import { beforeNavigate, onNavigate } from '$app/navigation';

// Lists of cards (blog listing, projects) stagger card by card.
const BLOCKS =
	':scope > *, :scope > article > *, .article-body > *, :scope > :is(.post-list, .project-grid) > li';
const EASE_OUT = 'cubic-bezier(0.2, 0, 0, 1)';
const SKELETON_AFTER = 200; // ms; prerendered + preloaded pages rarely take this long

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Between pages of a documentation set these stay put; the header and the side contents are
// split into their parts so only the rest of them moves.
const DOCS_KEEP = '.back-link, .article-header > .post-nav, .toc-title, .toc-marker';

function blocksOf(main, withinDocs = false) {
	const blocks = [...main.querySelectorAll(BLOCKS)].filter(
		(el) =>
			// The documentation page list moves on its own (see docsPartsOf).
			!el.matches('article, .article-body, .post-list, .project-grid, .docs-side') &&
			el.getClientRects().length
	);
	if (!withinDocs) return blocks;
	return blocks
		.flatMap((el) => (el.matches('.article-header, .toc-side') ? [...el.children] : [el]))
		.filter((el) => !el.matches(DOCS_KEEP) && el.getClientRects().length);
}

/** The header's previous/next links, as { prev, next } of { href, left } (or null). */
function postNavOf(main) {
	const link = (rel) => {
		const a = main.querySelector(`.article-header > .post-nav a[rel="${rel}"]`);
		return a && { href: a.pathname, left: a.getBoundingClientRect().left };
	};
	return { prev: link('prev'), next: link('next') };
}

/**
 * Previous/next links between neighboring pages: going forward, the old Next link slides left
 * into the Previous spot (it is now the page just left) while its text turns into the new title,
 * and the new Next fades in from the right; going back, the mirror image. Other jumps fade them.
 */
function slidePostNav(main, before, to) {
	const nav = main.querySelector('.article-header > .post-nav');
	if (!nav) return;
	const prev = nav.querySelector('a[rel="prev"]');
	const next = nav.querySelector('a[rel="next"]');
	const forward = to === before.next?.href;
	const back = to === before.prev?.href;
	const glide = (a, fromLeft) => {
		a.animate(
			[
				{ transform: `translateX(${fromLeft - a.getBoundingClientRect().left}px)` },
				{ transform: 'none' }
			],
			{
				duration: 420,
				easing: EASE_OUT
			}
		);
		// The arrow travels; the words fade from the old title into the new one.
		a.querySelector('span')?.animate([{ opacity: 0 }, { opacity: 1 }], {
			duration: 320,
			delay: 100,
			easing: EASE_OUT,
			fill: 'backwards'
		});
	};
	const arrive = (a, side) =>
		a.animate(
			[
				{ opacity: 0, transform: `translateX(${side * 0.75}rem)` },
				{ opacity: 1, transform: 'none' }
			],
			{
				duration: 300,
				delay: 140,
				easing: EASE_OUT,
				fill: 'backwards'
			}
		);
	if (forward && prev) glide(prev, before.next.left);
	else if (prev) arrive(prev, -1);
	if (back && next) glide(next, before.prev.left);
	else if (next) arrive(next, 1);
}

const inView = (el) => {
	const { top, bottom } = el.getBoundingClientRect();
	return bottom > 0 && top < innerHeight;
};

// The documentation page list's parts, in cascade order: its title, its rows, and the marker
// (which rides with its row). Empty when there is no list, or it is hidden (narrow screens).
function docsPartsOf(main) {
	const side = main.querySelector('.docs-side');
	if (!side?.getClientRects().length) return [];
	return [...side.querySelectorAll('.docs-title, li, .docs-marker')];
}

const docsGroupOf = (main) => main.querySelector('.docs-side')?.dataset.group ?? null;

function docsMotion(parts, out) {
	const away = { opacity: 0, transform: 'translateX(-0.75rem)' };
	const here = { opacity: 1, transform: 'none' };
	return parts.map((el, i) => {
		// The marker is not in the list, so it takes the step of the current page's row.
		const row = el.matches('.docs-marker') && el.parentElement.querySelector('[aria-current]');
		const step = row ? parts.indexOf(row.closest('li')) : i;
		return el.animate(out ? [here, away] : [away, here], {
			duration: out ? 110 : 280,
			delay: Math.max(step, 0) * (out ? 20 : 45),
			easing: out ? 'ease-in' : EASE_OUT,
			fill: out ? 'forwards' : 'backwards'
		});
	});
}

/** Height of the side contents, if shown (its left rule runs its full length). */
const tocHeight = (main) => main.querySelector('.toc-side')?.getBoundingClientRect().height || 0;

// Between pages of a documentation set, the side contents' rule grows or shrinks to its new
// length with the rest of the transition instead of snapping.
function resizeToc(main, from) {
	const side = main.querySelector('.toc-side');
	const to = tocHeight(main);
	if (!from || !to || Math.abs(from - to) < 1) return;
	side.animate(
		[
			{ height: `${from}px`, overflow: 'hidden' },
			{ height: `${to}px`, overflow: 'hidden' }
		],
		{
			duration: 320,
			easing: EASE_OUT
		}
	);
}

function enter(main, withinDocs = false) {
	blocksOf(main, withinDocs).forEach((el, i) =>
		el.animate(
			[
				{ opacity: 0, transform: 'translateY(0.5rem)' },
				{ opacity: 1, transform: 'none' }
			],
			{ duration: 260, delay: Math.min(i, 8) * 40, easing: EASE_OUT, fill: 'backwards' }
		)
	);
}

/** Slides the footer from its old viewport position to its new one; off-screen ends are clamped
 * to the bottom edge, so it flies out of or in from below the screen. */
function flyFooter(footer, from) {
	const to = footer.getBoundingClientRect().top;
	const start = Math.min(from, innerHeight) - to;
	const end = Math.min(innerHeight - to, 0);
	if (Math.abs(start - end) < 2) return;
	footer.animate([{ transform: `translateY(${start}px)` }, { transform: `translateY(${end}px)` }], {
		duration: 400,
		easing: EASE_OUT
	});
}

/** Call once from the root layout with a getter for the <main> element. */
export function routeTransitions(getMain) {
	let skeleton;

	// Leaving the site (willUnload) must not start the skeleton: the browser would keep it in
	// the back/forward cache and show it on return.
	beforeNavigate(({ to, from, willUnload }) => {
		if (willUnload || to?.url.pathname === from?.url.pathname) return;
		skeleton = setTimeout(() => getMain()?.classList.add('loading'), SKELETON_AFTER);
	});
	// A page restored from the back/forward cache never shows a stale skeleton.
	onMount(() => {
		const onPageShow = () => {
			clearTimeout(skeleton);
			getMain()?.classList.remove('loading');
		};
		addEventListener('pageshow', onPageShow);
		return () => removeEventListener('pageshow', onPageShow);
	});

	onNavigate((navigation) => {
		clearTimeout(skeleton);
		const main = getMain();
		const samePage = navigation.from?.url.pathname === navigation.to?.url.pathname;
		if (!main || samePage) return;
		document.documentElement.classList.add('navigated');
		const wasLoading = main.classList.contains('loading');
		main.classList.remove('loading');
		if (reducedMotion()) return;

		// The documentation page list stays put while moving within its set (to one of its posts),
		// and otherwise cascades out, then in on the next page if that page has one.
		const group = docsGroupOf(main);
		const withinDocs = group && navigation.to?.url.pathname.startsWith(`${group}/`);
		const leaving = wasLoading ? [] : blocksOf(main, withinDocs).filter(inView).slice(0, 8);
		const postNav = withinDocs && postNavOf(main);
		const tocFrom = withinDocs ? tocHeight(main) : 0;
		const docsOut = wasLoading || withinDocs ? [] : docsMotion(docsPartsOf(main), true);
		const animations = [
			...docsOut,
			...leaving.map((el, i) =>
				el.animate(
					[
						{ opacity: 1, transform: 'none' },
						{ opacity: 0, transform: 'translateY(0.375rem)' }
					],
					{ duration: 100, delay: Math.min(i, 3) * 30, easing: 'ease-in', fill: 'forwards' }
				)
			)
		];
		return Promise.all(animations.map((a) => a.finished)).then(() => {
			// Hides the swap until the new blocks are animating; not within a documentation set,
			// where the parts that stay would blink.
			if (!withinDocs) main.style.opacity = '0';
			const footer = document.querySelector('.site-footer');
			const footerTop = footer?.getBoundingClientRect().top;
			const reset = () => {
				animations.forEach((a) => a.cancel()); // elements that persist must not stay faded
				main.style.opacity = '';
			};
			navigation.complete.then(() => {
				reset();
				enter(main, withinDocs);
				if (postNav) slidePostNav(main, postNav, navigation.to.url.pathname);
				if (withinDocs) resizeToc(main, tocFrom);
				if (!withinDocs) docsMotion(docsPartsOf(main), false);
				if (footer) flyFooter(footer, footerTop);
			}, reset);
		});
	});
}
