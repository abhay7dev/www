import { describe, expect, test } from 'bun:test';
import { simulationKeyAction } from './simulation-keys.js';

const act = (key, context, mods = {}) =>
	simulationKeyAction({ key, ...mods }, { full: false, shortcut: true, enabled: true, ...context });

describe('simulationKeyAction', () => {
	test('F and P work in and out of full screen; Escape only leaves full screen', () => {
		expect(act('f', {})).toBe('full');
		expect(act('F', { full: true })).toBe('full');
		expect(act('p', {})).toBe('pause');
		expect(act('Escape', { full: true })).toBe('leave');
		expect(act('Escape', {})).toBe(null);
	});
	test('other keys go to the simulation only in full screen', () => {
		expect(act('t', { full: true })).toBe('offer');
		expect(act('1', { full: true })).toBe('offer');
		expect(act('ArrowLeft', { full: true })).toBe('offer');
		expect(act('t', {})).toBe(null);
	});
	test('modifiers and the off switch keep keys from the simulation', () => {
		expect(act('t', { full: true }, { ctrlKey: true })).toBe(null);
		expect(act('r', { full: true }, { metaKey: true })).toBe(null);
		expect(act('t', { full: true, enabled: false })).toBe(null);
		expect(act('f', { shortcut: false })).toBe(null);
		expect(act('Escape', { full: true, enabled: false })).toBe('leave');
	});
});
