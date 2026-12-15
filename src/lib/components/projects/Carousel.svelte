<script>
	// Scroll-snap carousel: swipes and scrolls without JavaScript. JS adds buttons, dots, arrow
	// keys, and each slide's distance from the center (--p signed, --d absolute, in slide widths),
	// which drives the scale, fade, and parallax in CSS.
	import { onMount } from 'svelte';
	import IconChevronLeft from '@tabler/icons-svelte-runes/icons/chevron-left';
	import IconChevronRight from '@tabler/icons-svelte-runes/icons/chevron-right';
	import IconPlayerPlay from '@tabler/icons-svelte-runes/icons/player-play';

	/**
	 * slides: [{ picture, alt }], or [{ video | youtube | vimeo, poster, label }] where video is a
	 * URL and poster an enhanced-img picture; label names the carousel. YouTube and Vimeo load only
	 * when played (click-to-load, like the article embeds); without JS the poster links to the video.
	 */
	let { slides, label } = $props();

	let track;
	let index = $state(0);
	let playing = $state(-1); // the slide whose YouTube or Vimeo player is loaded

	const page = (slide) =>
		slide.youtube
			? `https://www.youtube.com/watch?v=${slide.youtube}`
			: `https://vimeo.com/${slide.vimeo}`;
	const player = (slide) =>
		slide.youtube
			? `https://www.youtube-nocookie.com/embed/${slide.youtube}?autoplay=1`
			: `https://player.vimeo.com/video/${slide.vimeo}?autoplay=1&dnt=1`;
	let enhanced = $state(false);
	let frame = 0;

	const smooth = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;

	function measure() {
		frame = 0;
		const items = [...track.children];
		if (!items[0]?.offsetWidth) return; // inside a closed dialog
		const center = track.scrollLeft + track.clientWidth / 2;
		let nearest = Infinity;
		for (const [i, slide] of items.entries()) {
			const p = (slide.offsetLeft + slide.offsetWidth / 2 - center) / slide.offsetWidth;
			slide.style.setProperty('--p', Math.max(-1, Math.min(1, p)).toFixed(3));
			slide.style.setProperty('--d', Math.min(1, Math.abs(p)).toFixed(3));
			if (Math.abs(p) < nearest) {
				nearest = Math.abs(p);
				index = i;
			}
		}
		// A video keeps playing only while its slide is the current one.
		for (const [i, slide] of items.entries())
			if (i !== index) slide.querySelector('video')?.pause();
	}
	const pauseAll = () => track.querySelectorAll('video').forEach((video) => video.pause());
	const schedule = () => (frame ||= requestAnimationFrame(measure));

	function go(i) {
		const slide = track.children[Math.max(0, Math.min(slides.length - 1, i))];
		track.scrollTo({
			left: slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2,
			behavior: smooth() ? 'smooth' : 'instant'
		});
	}

	function onkeydown(event) {
		const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
		if (!step) return;
		event.preventDefault();
		go(index + step);
	}

	onMount(() => {
		enhanced = true;
		// Also fires when the dialog opens and the track gets a size.
		const resizer = new ResizeObserver(schedule);
		resizer.observe(track);
		// Closing the project dialog stops any video.
		const dialog = track.closest('dialog');
		dialog?.addEventListener('close', pauseAll);
		return () => {
			dialog?.removeEventListener('close', pauseAll);
			resizer.disconnect();
			cancelAnimationFrame(frame);
		};
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section class="carousel" aria-roledescription="carousel" aria-label={label} {onkeydown}>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<ul class="track" bind:this={track} onscroll={schedule} tabindex="0">
		{#each slides as slide, i (i)}
			<li class="slide" aria-roledescription="slide" aria-label="{i + 1} of {slides.length}">
				{#if slide.youtube || slide.vimeo}
					{#if playing === i}
						<iframe
							src={player(slide)}
							title={slide.label}
							allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
							allowfullscreen
						></iframe>
					{:else}
						<a class="embed-poster" href={page(slide)} aria-label="{slide.label} (video)">
							<enhanced:img
								src={slide.poster}
								alt=""
								sizes="(min-width: 64rem) 72vw, 100vw"
								loading="lazy"
							/>
						</a>
						{#if enhanced}
							<button class="video-play embed-play" type="button" onclick={() => (playing = i)}>
								<IconPlayerPlay size={18} stroke={1.75} aria-hidden="true" />Play {slide.label}
							</button>
						{/if}
					{/if}
				{:else if slide.video}
					<!-- Project videos are screen recordings without speech (silent or music only). -->
					<!-- svelte-ignore a11y_media_has_caption -->
					<video
						src={slide.video}
						poster={slide.poster.img.src}
						aria-label={slide.label}
						controls
						playsinline
						preload="none"
					></video>
				{:else}
					<enhanced:img
						src={slide.picture}
						alt={slide.alt}
						sizes="(min-width: 64rem) 72vw, 100vw"
						loading="lazy"
					/>
				{/if}
			</li>
		{/each}
	</ul>
	{#if enhanced && slides.length > 1}
		<div class="controls">
			<button
				class="icon-button"
				type="button"
				onclick={() => go(index - 1)}
				disabled={index === 0}
				aria-label="Previous slide"
			>
				<IconChevronLeft size={20} stroke={1.75} aria-hidden="true" />
			</button>
			<div class="dots">
				{#each slides, i (i)}
					<button
						type="button"
						class="dot"
						onclick={() => go(i)}
						aria-label="Show slide {i + 1}"
						aria-current={i === index}
					></button>
				{/each}
			</div>
			<button
				class="icon-button"
				type="button"
				onclick={() => go(index + 1)}
				disabled={index === slides.length - 1}
				aria-label="Next slide"
			>
				<IconChevronRight size={20} stroke={1.75} aria-hidden="true" />
			</button>
		</div>
	{/if}
</section>

<style>
	.track {
		position: relative; /* offsetLeft of slides is measured from here */
		display: flex;
		gap: 1rem;
		margin: 0;
		padding: 0 9%;
		list-style: none;
		overflow-x: auto;
		overscroll-behavior-x: contain;
		scroll-snap-type: x mandatory;
		scrollbar-width: none;
	}
	.track::-webkit-scrollbar {
		display: none;
	}
	.track:focus-visible {
		outline-offset: -2px;
	}
	/* A single image fills the width. */
	.slide:only-child {
		flex-basis: 100%;
	}
	.track:has(.slide:only-child) {
		padding: 0;
	}
	.slide {
		flex: 0 0 82%;
		margin: 0;
		aspect-ratio: 16 / 9;
		overflow: hidden;
		border-radius: var(--radius);
		background: var(--bg-sunken);
		scroll-snap-align: center;
		scale: calc(1 - 0.08 * var(--d, 0));
		opacity: calc(1 - 0.6 * var(--d, 0));
	}
	.slide :global(img) {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
		scale: 1.2; /* room for the parallax shift */
		translate: calc(var(--p, 0) * -8%) 0;
	}
	.slide {
		position: relative;
	}
	/* Videos are letterboxed, never cropped or shifted, so their controls stay in view. */
	.slide iframe {
		display: block;
		width: 100%;
		height: 100%;
		border: 0;
	}
	.embed-poster {
		display: block;
		height: 100%;
	}
	/* The play button sits on the poster; it is the JS path, the poster link the no-JS one. */
	/* Styled like the article embeds' button (.video-play); placed on the poster. */
	.embed-play {
		position: absolute;
		inset: auto auto 1rem 1rem;
	}
	.slide video {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
		border-radius: 0;
		background: var(--bg-sunken);
	}
	@media (prefers-reduced-motion: reduce) {
		.slide {
			scale: none;
			opacity: 1;
		}
		.slide :global(img) {
			scale: none;
			translate: none;
		}
	}

	.controls {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.75rem;
		margin-block-start: 0.75rem;
	}
	.controls .icon-button:disabled {
		opacity: 0.35;
		cursor: default;
		background: transparent;
	}
	.dots {
		display: flex;
		gap: 0.25rem;
	}
	/* 24px hit area around an 8px dot. */
	.dot {
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
	}
	.dot::before {
		content: '';
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--ctp-surface2);
		transition:
			background-color var(--duration) var(--ease-out),
			scale var(--duration) var(--ease-out);
	}
	.dot:hover::before {
		background: var(--text-muted);
	}
	.dot[aria-current='true']::before {
		background: var(--accent);
		scale: 1.25;
	}
</style>
