import { error } from '@sveltejs/kit';
import { index } from '#lib/blog/content.server.js';

export function entries() {
	return index.posts
		.filter((post) => post.group)
		.map((post) => ({ group: post.group, slug: post.slug }));
}

const link = (post) => (post ? { title: post.title, url: post.url } : null);

export function load({ params }) {
	const post = index.posts.find((p) => p.group === params.group && p.slug === params.slug);
	if (!post) error(404, 'Not found');
	const group = index.groups.find((g) => g.name === post.group);
	// index.posts is always newest first; group.posts may be reversed for display.
	const members = index.posts.filter((p) => p.group === post.group);
	const i = members.indexOf(post);
	return {
		kind: 'post',
		post,
		source: post.source,
		back: { title: group.title, url: group.url },
		prev: link(members[i + 1]),
		next: link(members[i - 1]),
		// A documentation group lists all its pages, in its display order, beside each one.
		docs: group.docs ? { title: group.title, url: group.url, pages: group.posts.map(link) } : null
	};
}
