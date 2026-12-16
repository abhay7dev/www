export const site = {
	origin: 'https://abhay7.dev',
	name: 'Abhay Bhat',
	description: 'Personal website and blog of Abhay Bhat.',
	repo: 'https://github.com/abhay7dev/www',
	tagline: 'Hi! It\'s nice to meet you. Welcome to my corner of the w3 :)'
};

/** Primary navigation, in display order. The site name in the header links home. */
export const nav = [
	{ href: '/about', label: 'About' },
	{ href: '/projects', label: 'Projects' },
	{ href: '/experience', label: 'Experience' },
	{ href: '/blog', label: 'Blog' },
	{ href: '/random', label: 'Random' },
	{ href: '/contact', label: 'Contact' }
];

/** Non-blog pages, for the sitemap. Blog URLs are added from content. */
export const pages = [
	'/',
	'/about',
	'/projects',
	'/experience',
	'/contact',
	'/licenses',
	'/blog',
	'/random'
];

export const contact = {
	github: 'https://github.com/abhay7dev',
	linkedin: 'https://linkedin.com/in/abhaygbhat',
	x: 'https://x.com/abhaygb7',
	// Discord and Spotify profile URLs hold numeric/opaque ids, so the usernames are listed too.
	discord: 'https://discord.com/users/727594745878151239',
	discordName: 'misterchief7',
	spotify: 'https://open.spotify.com/user/31orueggpay2u4cvz2ujfmlyd63e',
	spotifyName: 'iusearchbtw7',
	// Addresses (or mailto: URLs); the first is the primary, the only one shown off the Contact
	// page. An empty list hides email. Résumé: a path, null until supplied.
	emails: ['me@abhay7.dev', 'abhayb7@cs.washington.edu'],
	resume: null
};

/** The address without `mailto:`, and the link to it. */
export const emailAddress = (email) => email.replace(/^mailto:/, '');
export const mailto = (email) => `mailto:${emailAddress(email)}`;

// Giscus comments (GitHub Discussions on this repo, category "Blog Post"). The IDs come from
// https://giscus.app. giscus.json at the repo root limits which origins may embed them.
export const giscus = {
	repo: 'abhay7dev/www',
	repoId: 'R_kgDOVuu0_g',
	category: 'Blog Post',
	categoryId: 'DIC_kwDOVuu0_s4DLS81'
};

// Umami analytics (self-hosted, cookieless, so no consent banner). The tracker loads only on the
// production host, never in dev or preview; `share` is the public dashboard linked in the footer.
export const analytics = {
	host: 'abhay7.dev',
	script: 'https://umami.abhay7.dev/sh-stats.js',
	websiteId: 'b1f41e37-2471-4fc8-a6f4-5e4ae807ddba',
	share: 'https://umami.abhay7.dev/share/NNUGMYShBivziSfx'
};
