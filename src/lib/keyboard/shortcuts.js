// Site-wide keyboard shortcuts: 0 goes home, 1–n open the nav links (only while there are at most
// nine), and ←/→ step through home + nav in order (not on blog posts or group pages). The homepage
// adds F (full-screen simulation) and P (pause): see ./simulation-keys.js. In full screen the
// simulation takes every key, so these never fire there. Wired up by ./navigation.js. Single-key shortcuts can trip up
// speech-input users (WCAG 2.1.4), so the reader can turn them all off on /about.
import { nav } from '#lib/site.js';

const KEY = 'keyboard-shortcuts';
// Where keys already mean something: typing, menus, tabs, carousels, scrollable code and tables.
const BUSY =
	'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="menu"], [role="tablist"], [role="radiogroup"], .carousel, pre, .table-wrap';

export function shortcutsEnabled() {
	try {
		return localStorage.getItem(KEY) !== 'off';
	} catch {
		return true;
	}
}

export function setShortcutsEnabled(on) {
	try {
		if (on) localStorage.removeItem(KEY);
		else localStorage.setItem(KEY, 'off');
	} catch {
		// Storage blocked: the choice lasts for this page only.
	}
}

/** True when a keydown is free to act as a shortcut. */
export function isShortcut(event) {
	return (
		!event.defaultPrevented &&
		!event.repeat &&
		!event.ctrlKey &&
		!event.metaKey &&
		!event.altKey &&
		!event.shiftKey &&
		!event.target?.closest?.(BUSY) &&
		!document.querySelector('dialog[open]') &&
		shortcutsEnabled()
	);
}

/** The page a key leads to from `pathname`, or null. */
export function shortcutTarget(key, pathname, links = nav) {
	let href = null;
	if (key === '0') href = '/';
	else if (/^[1-9]$/.test(key)) href = links.length <= 9 ? (links[key - 1]?.href ?? null) : null;
	else if ((key === 'ArrowLeft' || key === 'ArrowRight') && !/^\/blog\/./.test(pathname)) {
		const order = ['/', ...links.map((link) => link.href)];
		const at = order.indexOf(pathname);
		if (at >= 0) href = order[at + (key === 'ArrowRight' ? 1 : -1)] ?? null;
	}
	return href === pathname ? null : href;
}
