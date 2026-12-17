import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { enhancedImages } from '@sveltejs/enhanced-img';
import { mdsvexOptions } from './src/lib/markdown/options.js';
import { mdsvexFirst } from './src/lib/markdown/vite-plugin.js';

// CSP hashes for the inline scripts in app.html (Kit only hashes the scripts it generates).
// Dev only: adding or removing a content file (a post, project, or image) leaves import.meta.glob
// results cached, so pages look up files that are not in their maps. Start over with a reload.
const reloadOnContentChange = {
	name: 'reload-on-content-change',
	apply: 'serve',
	configureServer(server) {
		const reload = (file) => {
			if (!file.replaceAll('\\', '/').includes('/src/content/')) return;
			for (const environment of Object.values(server.environments)) {
				environment.moduleGraph.invalidateAll();
			}
			server.ws.send({ type: 'full-reload' });
		};
		server.watcher.on('add', reload);
		server.watcher.on('unlink', reload);
	}
};

const inlineScriptHashes = [
	...readFileSync('src/app.html', 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)
].map(([, code]) => `sha256-${createHash('sha256').update(code).digest('base64')}`);

export default defineConfig({
	// The placeholder logo's markup, for the giscus theme (src/lib/blog/giscus-theme.js). Read here
	// because Vite does not let JavaScript import files from static/.
	define: { __FAVICON_SVG__: JSON.stringify(readFileSync('static/favicon.svg', 'utf8')) },
	plugins: [
		// Order matters: mdsvex must compile .svx before enhanced-img's markup transform runs.
		mdsvexFirst(mdsvexOptions),
		enhancedImages(),
		reloadOnContentChange,
		sveltekit({
			adapter: adapter(),
			extensions: ['.svelte', '.svx'],
			paths: {
				origin: 'https://abhay7.dev',
				// 404.html is served at arbitrary depths, so asset URLs must be root-absolute.
				relative: false
			},
			csp: {
				mode: 'hash',
				directives: {
					'default-src': ['self'],
					// Only X's widgets.js (on posts with an embed) runs third-party code. giscus is a
					// bundled web component that only frames giscus.app (see frame-src).
					'script-src': [
						'self',
						...inlineScriptHashes,
						'https://platform.twitter.com',
						'https://umami.abhay7.dev' // analytics, loaded only on abhay7.dev
					],
					// Shiki and Mermaid emit inline style attributes.
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:'],
					'font-src': ['self'],
					'connect-src': ['self', 'https://umami.abhay7.dev'],
					'frame-src': [
						'https://giscus.app',
						'https://www.youtube-nocookie.com',
						'https://player.vimeo.com', // project demo videos, loaded on click
						'https://platform.twitter.com',
						'https://syndication.twitter.com'
					],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self']
				}
			},
			prerender: {
				handleHttpError: 'fail',
				handleMissingId: 'fail',
				// Blog post routes and default project thumbnails are populated from content via entries();
				// they are legitimately empty when there is nothing to build. Any other unseen route is a bug.
				handleUnseenRoutes: ({ routes, message }) => {
					const allowed = new Set(['/blog/[slug]', '/blog/[group]/[slug]', '/projects/[slug].png']);
					if (routes.some((route) => !allowed.has(route))) throw new Error(message);
				}
			},
			// The default is Date.now(), which makes every build's HTML differ. Cloudflare Pages
			// provides the commit SHA during builds.
			version: { name: process.env.WORKERS_CI_COMMIT_SHA ?? 'local' }
		})
	]
});
