<script>
	// A click toggles light/dark. Resting the pointer on the button (or a long press on touch, or
	// ArrowDown) opens a small menu: Light, Dark, or Browser (follow the system). While following
	// the browser, a click opens that menu instead, so the choice is never lost by accident.
	import { onMount, tick } from 'svelte';
	import IconDeviceDesktop from '@tabler/icons-svelte-runes/icons/device-desktop';
	import IconMoon from '@tabler/icons-svelte-runes/icons/moon';
	import IconSun from '@tabler/icons-svelte-runes/icons/sun';
	import { currentChoice, currentTheme, onThemeChange, setTheme } from '#lib/theme/theme.js';

	const OPTIONS = [
		{ value: 'light', label: 'Light', icon: IconSun },
		{ value: 'dark', label: 'Dark', icon: IconMoon },
		{ value: 'system', label: 'Browser', icon: IconDeviceDesktop }
	];
	const HOVER_DELAY = 500;

	// null until mounted: without JavaScript there is no button that cannot work.
	let theme = $state(null); // in effect: 'light' | 'dark'
	let choice = $state(null); // chosen: 'light' | 'dark' | 'system'
	let open = $state(false);
	let slot;
	let button;
	let menu;
	let timer = 0;
	let longPressed = false;

	onMount(() => {
		theme = currentTheme();
		choice = currentChoice();
		const stop = onThemeChange((next) => {
			theme = next;
			choice = currentChoice();
		});
		const onOutside = (event) => open && !slot.contains(event.target) && (open = false);
		document.addEventListener('pointerdown', onOutside);
		return () => {
			stop();
			clearTimeout(timer);
			document.removeEventListener('pointerdown', onOutside);
		};
	});

	/** Applies a choice; if the visible theme changes, it spreads in a circle from the button. */
	function apply(next) {
		const before = theme;
		const run = () => setTheme(next);
		const willChange =
			(next === 'system'
				? matchMedia('(prefers-color-scheme: dark)').matches
					? 'dark'
					: 'light'
				: next) !== before;
		if (
			!willChange ||
			!document.startViewTransition ||
			matchMedia('(prefers-reduced-motion: reduce)').matches
		) {
			return run();
		}
		const { left, top, width, height } = button.getBoundingClientRect();
		const x = left + width / 2;
		const y = top + height / 2;
		const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
		const root = document.documentElement;
		root.classList.add('theme-transition');
		const transition = document.startViewTransition(run);
		transition.ready.then(() =>
			root.animate(
				{ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
				{
					duration: 500,
					easing: 'cubic-bezier(0.2, 0, 0, 1)',
					pseudoElement: '::view-transition-new(root)'
				}
			)
		);
		transition.finished.finally(() => root.classList.remove('theme-transition'));
	}

	function onclick() {
		if (longPressed) return (longPressed = false); // the long press already opened the menu
		if (choice === 'system') return (open = !open);
		open = false;
		apply(theme === 'dark' ? 'light' : 'dark');
	}

	function choose(value) {
		open = false;
		button.focus();
		apply(value);
	}

	// Mouse: open after resting on the button; close shortly after leaving button and menu.
	function onpointerenter(event) {
		clearTimeout(timer);
		if (event.pointerType === 'mouse' && !open)
			timer = setTimeout(() => (open = true), HOVER_DELAY);
	}
	function onpointerleave(event) {
		clearTimeout(timer);
		if (event.pointerType === 'mouse') timer = setTimeout(() => (open = false), 300);
	}
	// Touch: a long press opens the menu (touch has no hover).
	function onpointerdown(event) {
		if (event.pointerType !== 'touch') return;
		clearTimeout(timer);
		timer = setTimeout(() => {
			longPressed = true;
			open = true;
		}, HOVER_DELAY);
	}
	const cancelPress = () => clearTimeout(timer);

	async function onkeydown(event) {
		const items = [...(menu?.querySelectorAll('button') ?? [])];
		const at = items.indexOf(document.activeElement);
		if (event.key === 'Escape' && open) {
			open = false;
			button.focus();
		} else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			if (!open) {
				open = true;
				await tick(); // let the menu render
				return menu?.querySelector('[aria-checked="true"]')?.focus();
			}
			const step = event.key === 'ArrowDown' ? 1 : -1;
			items[(at + step + items.length) % items.length]?.focus();
		}
	}
	const onfocusout = (event) => !slot.contains(event.relatedTarget) && (open = false);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<span class="slot" bind:this={slot} {onpointerenter} {onpointerleave} {onkeydown} {onfocusout}>
	{#if theme}
		<button
			class="icon-button"
			type="button"
			bind:this={button}
			{onclick}
			{onpointerdown}
			onpointerup={cancelPress}
			onpointercancel={cancelPress}
			oncontextmenu={(event) => event.pointerType === 'touch' && event.preventDefault()}
			aria-haspopup="menu"
			aria-expanded={open}
			aria-label={choice === 'system'
				? 'Theme: following browser. Choose theme'
				: theme === 'dark'
					? 'Switch to light theme (arrow down for more)'
					: 'Switch to dark theme (arrow down for more)'}
		>
			{#key choice === 'system' ? 'system' : theme}
				<span class="swap">
					{#if choice === 'system'}
						<IconDeviceDesktop size={20} stroke={1.75} aria-hidden="true" />
					{:else if theme === 'dark'}
						<IconSun size={20} stroke={1.75} aria-hidden="true" />
					{:else}
						<IconMoon size={20} stroke={1.75} aria-hidden="true" />
					{/if}
				</span>
			{/key}
		</button>
		{#if open}
			<div class="menu" role="menu" aria-label="Theme" bind:this={menu}>
				{#each OPTIONS as { value, label, icon: Icon } (value)}
					<button
						type="button"
						role="menuitemradio"
						aria-checked={choice === value}
						onclick={() => choose(value)}
					>
						<Icon size={16} stroke={1.75} aria-hidden="true" />{label}
					</button>
				{/each}
			</div>
		{/if}
	{/if}
</span>

<style>
	/* Reserves the button's space so nothing shifts when it appears after hydration. */
	.slot {
		position: relative;
		display: inline-grid;
		width: 2.5rem;
		height: 2.5rem;
	}
	.swap {
		display: grid;
		animation: swap 350ms var(--ease-out);
	}
	@keyframes swap {
		from {
			opacity: 0;
			rotate: -90deg;
			scale: 0.6;
		}
	}
	/* Hangs under the button, right-aligned; the top padding bridges the gap for the pointer. */
	.menu {
		position: absolute;
		top: 100%;
		right: 0;
		z-index: 20;
		display: grid;
		min-width: 9rem;
		margin-block-start: 0.375rem;
		padding: 0.25rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--bg-raised);
		animation: menu-in 150ms var(--ease-out);
	}
	.menu::before {
		content: '';
		position: absolute;
		inset: -0.5rem 0 100%;
	}
	@keyframes menu-in {
		from {
			opacity: 0;
			translate: 0 -4px;
		}
	}
	.menu button {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		padding: 0.5rem 0.625rem;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		color: var(--text-muted);
		font: inherit;
		font-family: var(--font-mono);
		font-size: 0.875rem;
		text-align: start;
		cursor: pointer;
	}
	.menu button:hover,
	.menu button:focus-visible {
		background: var(--bg-sunken);
		color: var(--text);
	}
	/* The current choice: full-strength text, Lavender icon (Lavender text fails contrast in Latte). */
	.menu button[aria-checked='true'] {
		color: var(--text);
		font-weight: 600;
	}
	.menu button[aria-checked='true'] :global(svg) {
		color: var(--accent);
	}
</style>
