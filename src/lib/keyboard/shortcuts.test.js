import { describe, expect, test } from 'bun:test';
import { shortcutTarget } from './shortcuts.js';

const links = ['/a', '/b', '/blog', '/c'].map((href) => ({ href }));
const go = (key, path, l = links) => shortcutTarget(key, path, l);

describe('shortcutTarget', () => {
	test('0 goes home from anywhere, but not from home', () => {
		expect(go('0', '/blog/x/y')).toBe('/');
		expect(go('0', '/')).toBe(null);
	});
	test('digits open nav links, only while there are at most nine', () => {
		expect(go('1', '/')).toBe('/a');
		expect(go('4', '/blog/post')).toBe('/c');
		expect(go('5', '/')).toBe(null);
		expect(go('1', '/a')).toBe(null);
		const ten = Array.from({ length: 10 }, (_, i) => ({ href: `/${i}` }));
		expect(go('1', '/', ten)).toBe(null);
		expect(go('0', '/1', ten)).toBe('/');
	});
	test('arrows step through home then the nav, without wrapping', () => {
		expect(go('ArrowRight', '/')).toBe('/a');
		expect(go('ArrowLeft', '/a')).toBe('/');
		expect(go('ArrowLeft', '/')).toBe(null);
		expect(go('ArrowRight', '/c')).toBe(null);
		expect(go('ArrowRight', '/blog')).toBe('/c');
	});
	test('arrows do nothing on blog posts, group pages, or pages outside the nav', () => {
		expect(go('ArrowRight', '/blog/post')).toBe(null);
		expect(go('ArrowLeft', '/blog/group/post')).toBe(null);
		expect(go('ArrowRight', '/licenses')).toBe(null);
	});
	test('other keys do nothing', () => {
		expect(go('f', '/')).toBe(null);
		expect(go('ArrowUp', '/')).toBe(null);
	});
});
