import { describe, expect, test } from 'bun:test';
import { buildIndex, classify, parseDate } from './model.js';

const post = (date, extra = {}) => ({ title: 'T', description: 'D', date, ...extra });
const group = { title: 'Group', description: 'G' };
const build = (metadata, extra = {}) =>
	buildIndex({
		files: Object.keys(metadata),
		metadata,
		today: '2026-11-15',
		includeDrafts: false,
		...extra
	});

describe('listing order', () => {
	test('interleaves posts and groups by newest date, groups keep posts together', () => {
		const { listing } = build({
			'standalone-a.svx': post('2026-11-14'),
			'standalone-b.svx': post('2026-11-10'),
			'graphics/index.svx': group,
			'graphics/newest.svx': post('2026-11-12'),
			'graphics/older.svx': post('2026-11-08'),
			'website/index.svx': group,
			'website/a.svx': post('2026-11-05'),
			'website/b.svx': post('2026-10-28')
		});
		expect(listing.map((e) => [e.kind, e.slug, e.date])).toEqual([
			['post', 'standalone-a', '2026-11-14'],
			['group', 'graphics', '2026-11-12'],
			['post', 'standalone-b', '2026-11-10'],
			['group', 'website', '2026-11-05']
		]);
		expect(listing[1].posts.map((p) => p.slug)).toEqual(['newest', 'older']);
		expect(listing[1].posts[0].url).toBe('/blog/graphics/newest');
	});

	test('a group with `reverse` lists oldest first but keeps its date and place', () => {
		const files = {
			'a.svx': post('2026-11-10'),
			'g/index.svx': { ...group, reverse: true },
			'g/new.svx': post('2026-11-12'),
			'g/old.svx': post('2026-11-08')
		};
		const { listing, posts } = build(files);
		expect(listing.map((e) => e.slug)).toEqual(['g', 'a']);
		expect(listing[0].date).toBe('2026-11-12');
		expect(listing[0].posts.map((p) => p.slug)).toEqual(['old', 'new']);
		expect(posts.filter((p) => p.group).map((p) => p.slug)).toEqual(['new', 'old']); // for prev/next
		expect(() => build({ ...files, 'g/index.svx': { ...group, reverse: 'yes' } })).toThrow(
			'reverse'
		);
	});

	test('equal dates fall back to slug order', () => {
		const { listing } = build({ 'b.svx': post('2026-01-01'), 'a.svx': post('2026-01-01') });
		expect(listing.map((e) => e.slug)).toEqual(['a', 'b']);
	});

	test('drafts are hidden in production and a draft-only group disappears', () => {
		const metadata = {
			'live.svx': post('2026-01-01'),
			'wip.svx': post('2026-02-01', { draft: true }),
			'g/index.svx': group,
			'g/only-draft.svx': post('2026-03-01', { draft: true })
		};
		expect(build(metadata).listing.map((e) => e.slug)).toEqual(['live']);
		expect(build(metadata, { includeDrafts: true }).listing.map((e) => e.slug)).toEqual([
			'g',
			'wip',
			'live'
		]);
	});

	test('a group is dated by its newest visible post', () => {
		const { groups } = build({
			'g/index.svx': group,
			'g/old.svx': post('2025-01-01'),
			'g/new-draft.svx': post('2026-01-01', { draft: true })
		});
		expect(groups[0].date).toBe('2025-01-01');
	});
});

describe('validation failures', () => {
	const fails = (metadata, message) => expect(() => build(metadata)).toThrow(message);

	test('future dates on non-drafts', () => {
		fails({ 'a.svx': post('2026-11-16') }, 'in the future');
		fails({ 'a.svx': post('2026-01-01', { updated: '2026-12-01' }) }, 'in the future');
		expect(() => build({ 'a.svx': post('2027-01-01', { draft: true }) })).not.toThrow();
	});

	test('missing or malformed fields', () => {
		fails({ 'a.svx': { title: 'T', date: '2026-01-01' } }, '"description" is required');
		fails({ 'a.svx': post('2026-01-01', { description: 'two\nlines' }) }, 'single line');
		fails({ 'a.svx': post('2026-02-30') }, 'not a real calendar date');
		fails({ 'a.svx': post('Jan 1') }, 'YYYY-MM-DD');
		fails({ 'a.svx': post('2026-02-01', { updated: '2026-01-01' }) }, 'earlier than');
		fails({ 'a.svx': post('2026-01-01', { descripton: 'typo' }) }, 'unknown frontmatter field');
		fails({ 'a.svx': post('2026-01-01', { redirect_from: ['no-slash'] }) }, 'redirect_from');
	});

	test('slug collisions, reserved names, and bad slugs', () => {
		fails(
			{ 'x.svx': post('2026-01-01'), 'g/index.svx': group, 'g/x.svx': post('2026-01-01') },
			'already used'
		);
		fails(
			{ 'g.svx': post('2026-01-01'), 'g/index.svx': group, 'g/a.svx': post('2026-01-01') },
			'both a post and a group'
		);
		fails({ '404.svx': post('2026-01-01') }, 'reserved');
		fails({ 'Bad_Name.svx': post('2026-01-01') }, 'lowercase');
	});
});

describe('classify', () => {
	test('asset folders, groups, and grouped asset folders', () => {
		const result = classify([
			'a.svx',
			'a/fig.png',
			'a/deep/x.png',
			'g/index.svx',
			'g/p.svx',
			'g/p/img.png'
		]);
		expect(result.posts.map((p) => p.source)).toEqual(['a.svx', 'g/p.svx']);
		expect(result.groups).toEqual([{ source: 'g/index.svx', name: 'g' }]);
	});

	test('rejects stray folders, stray files, nested groups, and a root index', () => {
		expect(() => classify(['stray/x.png'])).toThrow('neither a group');
		expect(() => classify(['notes.txt'])).toThrow('only .svx');
		expect(() => classify(['g/index.svx', 'g/img.png'])).toThrow('only .svx');
		expect(() => classify(['g/index.svx', 'g/h/index.svx'])).toThrow('cannot be nested');
		expect(() => classify(['g/index.svx', 'g/h/x.png'])).toThrow('not an asset folder');
		expect(() => classify(['index.svx'])).toThrow('cannot have an index.svx');
	});
});

test('parseDate accepts mdsvex midnight-UTC strings', () => {
	expect(parseDate('2024-06-26T00:00:00.000Z', 'f', 'date')).toBe('2024-06-26');
	expect(() => parseDate('2023-04-08T17:27:53.000Z', 'f', 'date')).toThrow('YYYY-MM-DD');
});

describe('time, tags, archive', () => {
	test('time orders posts on the same day; missing time is midnight; base-60 YAML is read', () => {
		const { listing } = build({
			'a.svx': post('2026-01-01'),
			'b.svx': post('2026-01-01', { time: '14:30' }),
			'c.svx': post('2026-01-01', { time: 9 * 60 + 5 }) // unquoted 09:05
		});
		expect(listing.map((e) => [e.slug, e.time])).toEqual([
			['b', '14:30'],
			['c', '09:05'],
			['a', '00:00']
		]);
		expect(() => build({ 'a.svx': post('2026-01-01', { time: '2pm' }) })).toThrow('"time"');
	});

	test('tags must be a list of distinct one-line strings', () => {
		expect(build({ 'a.svx': post('2026-01-01', { tags: ['x', 'y'] }) }).posts[0].tags).toEqual([
			'x',
			'y'
		]);
		expect(() => build({ 'a.svx': post('2026-01-01', { tags: 'x' }) })).toThrow('"tags"');
		expect(() => build({ 'a.svx': post('2026-01-01', { tags: ['x', 'x'] }) })).toThrow('duplicate');
	});

	test('archived posts, and groups whose posts are all archived, move to the archive', () => {
		const archived = { tags: ['archive'] };
		const { listing, archive } = build({
			'live.svx': post('2026-01-01'),
			'old.svx': post('2026-01-02', archived),
			'mixed/index.svx': group,
			'mixed/m1.svx': post('2026-01-03', archived),
			'mixed/m2.svx': post('2026-01-04'),
			'gone/index.svx': group,
			'gone/g1.svx': post('2026-01-05', archived)
		});
		expect(listing.map((e) => e.slug)).toEqual(['mixed', 'live']);
		expect(archive.map((e) => e.slug)).toEqual(['gone', 'old']);
	});
});

describe('group tags', () => {
	test("a group's own tags archive or pin it whatever its posts say", () => {
		const { listing, archive } = build({
			'live.svx': post('2026-01-09'),
			'g/index.svx': { ...group, tags: ['r', 'archive'] },
			'g/g1.svx': post('2026-01-01'),
			'top/index.svx': { ...group, tags: ['pinned'] },
			'top/t1.svx': post('2026-01-02')
		});
		expect(listing.map((e) => e.slug)).toEqual(['top', 'live']);
		expect(archive.map((e) => [e.slug, e.tags])).toEqual([['g', ['r', 'archive']]]);
	});

	test('a group tagged documentation is a documentation set', () => {
		const { groups } = build({
			'docs/index.svx': { ...group, tags: ['documentation'] },
			'docs/a.svx': post('2026-01-01'),
			'plain/index.svx': group,
			'plain/b.svx': post('2026-01-02')
		});
		expect(groups.map((g) => [g.name, g.docs])).toEqual([
			['docs', true],
			['plain', false]
		]);
	});

	test('bad tags, and a pinned post in an archived group, fail the build', () => {
		const tagged =
			(tags, member = {}) =>
			() =>
				build({ 'g/index.svx': { ...group, tags }, 'g/a.svx': post('2026-01-01', member) });
		expect(tagged('x')).toThrow('"tags"');
		expect(tagged(['pinned', 'archive'])).toThrow('both');
		expect(tagged(['archive'], { tags: ['pinned'] })).toThrow('pinned post');
	});
});

describe('hidden', () => {
	test('a hidden post, with its assets, is ignored, and is not even validated', () => {
		const { posts, listing } = build({
			'live.svx': post('2026-01-01'),
			'secret.svx': { tags: ['hidden'] }, // no title, date, or description: still fine
			'secret/figure.png': undefined,
			'g/index.svx': group,
			'g/shown.svx': post('2026-01-02'),
			'g/gone.svx': post('2099-01-01', { tags: ['hidden'], title: 'gone' }) // future date ignored
		});
		expect(posts.map((p) => p.slug)).toEqual(['shown', 'live']);
		expect(listing.find((e) => e.slug === 'g').posts.map((p) => p.slug)).toEqual(['shown']);
	});

	test('a hidden group is ignored with all its posts, and frees its names', () => {
		const { groups, posts } = build({
			'g/index.svx': { ...group, tags: ['documentation', 'hidden'] },
			'g/a.svx': post('2026-01-01'),
			'g/a/figure.png': undefined,
			'a.svx': post('2026-01-02') // same slug as the hidden group's post: no collision
		});
		expect(groups).toEqual([]);
		expect(posts.map((p) => p.url)).toEqual(['/blog/a']);
	});
});

describe('pinned', () => {
	test('pinned posts and groups holding one go first; pinned and archive conflict', () => {
		const pinned = { tags: ['pinned'] };
		const { listing } = build({
			'new.svx': post('2026-01-05'),
			'pin.svx': post('2026-01-01', pinned),
			'g/index.svx': group,
			'g/p1.svx': post('2026-01-02', pinned)
		});
		expect(listing.map((e) => [e.slug, e.pinned])).toEqual([
			['g', true],
			['pin', true],
			['new', false]
		]);
		expect(() => build({ 'a.svx': post('2026-01-01', { tags: ['pinned', 'archive'] }) })).toThrow(
			'both'
		);
	});
});
