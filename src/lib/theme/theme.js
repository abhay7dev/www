// Browser-only theme state. The inline script in app.html applies a stored choice before paint;
// with no stored choice the page follows prefers-color-scheme.
import { flavors, themes } from './catppuccin.js';

const KEY = 'theme';
const dark = () => matchMedia('(prefers-color-scheme: dark)');

/** The theme in effect: 'light' or 'dark'. */
export const currentTheme = () =>
	document.documentElement.dataset.theme ?? (dark().matches ? 'dark' : 'light');

/** The Catppuccin flavor in effect, as `flavors.latte` / `flavors.mocha`. */
export const currentPalette = () => flavors[themes[currentTheme()]];

/** The reader's choice: 'light', 'dark', or 'system' (follow the browser). */
export const currentChoice = () => document.documentElement.dataset.theme ?? 'system';

/** Applies and remembers a choice ('light', 'dark', or 'system'), and tells listeners. */
export function setTheme(choice) {
	const root = document.documentElement;
	if (choice === 'system') delete root.dataset.theme;
	else root.dataset.theme = choice;
	try {
		if (choice === 'system') localStorage.removeItem(KEY);
		else localStorage.setItem(KEY, choice);
	} catch {
		// Storage blocked: the choice lasts for this page only.
	}
	// Each theme-color meta matches one color scheme; a pinned choice overrides both.
	for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
		const theme = choice === 'system' ? (meta.media.includes('dark') ? 'dark' : 'light') : choice;
		meta.content = flavors[themes[theme]].base.hex;
	}
	dispatchEvent(new CustomEvent('themechange', { detail: currentTheme() }));
}

/** Calls `callback(theme)` when the theme changes, by toggle or by the system. Returns cleanup. */
export function onThemeChange(callback) {
	const fromToggle = (event) => callback(event.detail);
	const fromSystem = () => {
		if (!document.documentElement.dataset.theme) callback(currentTheme());
	};
	const media = dark();
	addEventListener('themechange', fromToggle);
	media.addEventListener('change', fromSystem);
	return () => {
		removeEventListener('themechange', fromToggle);
		media.removeEventListener('change', fromSystem);
	};
}
