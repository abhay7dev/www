# www

The 5th iteration of my personal website, built with SvelteKit and mdsvex, prerendered to static files served by a Cloudflare Worker (static assets only, no Worker script). Project rules and decisions live in [AGENTS.md](AGENTS.md); feature details in [FEATURES.md](FEATURES.md).

## Commands

Requires Bun ≥ 1.4.4 (production builds use exactly 1.4.4).

| Command | What it does |
| --- | --- |
| `bun install` | Install dependencies (from `bun.lock`) |
| `bun run dev` | Dev server; drafts are visible |
| `bun run build` | Production build to `build/`; drafts excluded |
| `INCLUDE_DRAFTS=1 bun run build` | Production build including drafts (preview only, never deploy) |
| `bun run preview` | Serve `build/` locally |
| `bun run verify` | Check `build/`: pages, 404s, CSP, links, feed, sitemap, redirects, JS per page |
| `bun run test` | Unit tests (`bun test`) |
| `bun run lint` / `bun run format` | Prettier + ESLint |

## Deploying (Cloudflare Workers)

`wrangler.toml` sets the Worker's name (`www`, must match the dashboard), compatibility date, and static assets: the `build` directory, with `404-page` handling so the nearest `404.html` is served for unknown paths. Set these in the Worker's build settings in the dashboard:

- Root directory: `/`
- Build command: `bun run build` (Cloudflare detects Bun 1.4.4 from the lockfile and runs `bun install --frozen-lockfile` itself)
- Deploy command: `npx wrangler deploy`
- Non-production branch builds: disabled (production branch only)

`static/_headers` sets security and cache headers; `_redirects` is generated from `src/redirects.txt` and each post's `redirect_from`.

## Where things go

- **Page:** `src/routes/(site)/<name>/+page.svelte` (the background simulation runs behind every page outside `/blog`). Add it to `nav`/`pages` in `src/lib/site.js`.
- **Article:** `src/content/blog/<slug>.svx` with frontmatter `title`, `date` (`YYYY-MM-DD`), `description` (one line), optional `updated`, `draft`, `redirect_from`.
- **Group:** `src/content/blog/<group>/index.svx` (`title`, `description`, optional `reverse: true` to list its posts oldest first, optional `tags`, where `archive` or `pinned` applies to the whole group and `documentation` gives its posts a page list like a docs site; body is the group page) plus posts in that folder. One level only.
- **Hiding:** add `hidden` to a post's `tags` (or a group's `index.svx` tags, to hide the whole group) and the blog ignores it entirely, in dev too. It is still compiled, so it is not secret.
- **Article images:** a folder named like the post, next to it (`<slug>/fig.png`), referenced as `![alt](./<slug>/fig.png "optional caption")`.
- **Components for articles:** `src/lib/components/content/` (`Callout`, `Tabs`/`Tab`, `YouTube`, `Tweet`, `Interactive`); import them in the article's `<script>`.
- **Site-wide static files:** `static/` (copied as-is, never processed).
- **Simulations:** each lives in its own folder under `src/lib/simulation/` (the Game of Life is `game-of-life/`) and is listed in `src/lib/simulation/registry.js`, which documents the sketch contract (`setup`, `draw`, `spawn`, optional `key`, `erase`, and a full-screen `panel`). `runner.js` handles the canvas, timing, pausing, and theme.

## Licensing

Implementation code: AGPL-3.0 ([LICENSE](LICENSE)). Article prose and illustrations: © 2026 Abhay Bhat, CC BY-NC-SA 4.0 unless otherwise noted. Code samples in articles: MIT. Fonts: SIL OFL 1.1 (`src/fonts/OFL-*.txt`). Full notices at `/licenses`.
