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
	const i = group.posts.indexOf(post); // newest first
	return {
		kind: 'post',
		post,
		source: post.source,
		back: { title: group.title, url: group.url },
		prev: link(group.posts[i + 1]),
		next: link(group.posts[i - 1])
	};
}
