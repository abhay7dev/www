// Summaries are Markdown, rendered here at build time so the parser never ships to the browser.
// experience.js is the site owner's own content, so its HTML is trusted.
import { marked } from 'marked';
import { experience } from '../../../content/experience.js';

export function load() {
	return {
		experience: experience.map((item) => ({ ...item, summary: marked.parse(item.summary) }))
	};
}
