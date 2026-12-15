// Pure projects model: validates project files and frontmatter and sorts them newest first.
// No filesystem or framework access, so it can be unit-tested directly.
import { checkFields, checkSlug, fail, parseDate, requireLine } from '#lib/blog/model.js';

// `toc` is added by the Markdown pipeline, not written by authors.
const FIELDS = new Set([
	'title',
	'description',
	'date',
	'images',
	'videos',
	'stack',
	'links',
	'draft',
	'order',
	'toc'
]);
const LINKS = new Set(['repo', 'live', 'devpost']);
// Formats enhanced-img can process (SVG screenshots are not supported).
const RASTER = /\.(avif|gif|heif|jpeg|jpg|png|tiff|webp)$/i;

function validateImages(images = [], slug, source, files) {
	if (!Array.isArray(images)) fail(source, '"images" must be a list of { src, alt }');
	return images.map((image) => {
		if (image === null || typeof image !== 'object') fail(source, 'each image needs src and alt');
		const src = requireLine(image.src, source, 'images[].src');
		const alt = requireLine(image.alt, source, 'images[].alt');
		const file = `${slug}/${src}`;
		if (src.includes('/') || !RASTER.test(src)) {
			fail(source, `image "${src}" must be a raster file directly in ${slug}/`);
		}
		if (!files.has(file)) fail(source, `image ${file} does not exist`);
		return { src: file, alt };
	});
}

// Videos follow the images in the carousel. Each is a file in the project folder (`src`) or a
// YouTube or Vimeo id, loaded only on click. The poster is a raster image in the same folder.
const VIDEO_SOURCES = ['src', 'youtube', 'vimeo'];
function validateVideos(videos = [], slug, source, files) {
	if (!Array.isArray(videos))
		fail(source, '"videos" must be a list of { src | youtube | vimeo, poster, label }');
	return videos.map((video) => {
		if (video === null || typeof video !== 'object')
			fail(source, 'each video needs a source, poster, and label');
		const given = VIDEO_SOURCES.filter((key) => video[key] !== undefined);
		if (given.length !== 1) fail(source, 'each video needs exactly one of src, youtube, or vimeo');
		const kind = given[0];
		const id = requireLine(String(video[kind]), source, `videos[].${kind}`);
		const poster = requireLine(video.poster, source, 'videos[].poster');
		const label = requireLine(video.label, source, 'videos[].label');
		if (kind === 'src' && (id.includes('/') || !/\.(mp4|webm)$/i.test(id))) {
			fail(source, `video "${id}" must be an .mp4 or .webm file directly in ${slug}/`);
		}
		if (kind === 'youtube' && !/^[\w-]{11}$/.test(id)) fail(source, `invalid YouTube id "${id}"`);
		if (kind === 'vimeo' && !/^\d+$/.test(id)) fail(source, `invalid Vimeo id "${id}"`);
		if (poster.includes('/') || !RASTER.test(poster)) {
			fail(source, `poster "${poster}" must be a raster file directly in ${slug}/`);
		}
		for (const name of kind === 'src' ? [id, poster] : [poster]) {
			if (!files.has(`${slug}/${name}`)) fail(source, `${slug}/${name} does not exist`);
		}
		const target = kind === 'src' ? { src: `${slug}/${id}` } : { [kind]: id };
		return { ...target, poster: `${slug}/${poster}`, label };
	});
}

function validateStack(stack = [], source) {
	if (!Array.isArray(stack)) fail(source, '"stack" must be a list');
	return stack.map((item) => requireLine(item, source, 'stack[]'));
}

function validateLinks(links = {}, source) {
	if (links === null || typeof links !== 'object' || Array.isArray(links)) {
		fail(source, '"links" must be { repo, live, devpost }');
	}
	for (const [key, url] of Object.entries(links)) {
		if (!LINKS.has(key)) fail(source, `unknown link "${key}" (use repo, live, or devpost)`);
		if (typeof url !== 'string' || !URL.canParse(url) || new URL(url).protocol !== 'https:') {
			fail(source, `link "${key}" must be an https URL`);
		}
	}
	return Object.fromEntries([...LINKS].map((key) => [key, links[key] ?? null]));
}

/**
 * A project is `<slug>.svx`; a folder named `<slug>` holds its images. Anything else is an error.
 * @param {{ files: string[], metadata: Record<string, object>, today: string, includeDrafts: boolean }} input
 *   `files` and `metadata` keys are paths relative to the projects root, `/`-separated.
 */
export function buildProjects({ files, metadata, today, includeDrafts }) {
	const set = new Set(files);
	for (const file of files) {
		const parts = file.split('/');
		if (parts.length === 1 && file.endsWith('.svx')) continue;
		if (parts.length === 2 && set.has(`${parts[0]}.svx`)) continue;
		fail(file, 'only <slug>.svx files and <slug>/ image folders belong here');
	}

	const projects = files
		.filter((file) => file.endsWith('.svx') && !file.includes('/'))
		.map((source) => {
			const slug = source.slice(0, -4);
			const meta = metadata[source];
			checkFields(meta, FIELDS, source);
			checkSlug(slug, source);
			const draft = meta.draft ?? false;
			if (typeof draft !== 'boolean') fail(source, '"draft" must be true or false');
			const date = parseDate(meta.date, source, 'date');
			const order = meta.order ?? null;
			if (order !== null && !(Number.isInteger(order) && order > 0)) {
				fail(source, '"order" must be a positive whole number');
			}
			if (!draft && date > today) fail(source, `"date" ${date} is in the future`);
			return {
				source,
				slug,
				title: requireLine(meta.title, source, 'title'),
				description: requireLine(meta.description, source, 'description'),
				date,
				draft,
				order,
				images: validateImages(meta.images, slug, source, set),
				videos: validateVideos(meta.videos, slug, source, set),
				stack: validateStack(meta.stack, source),
				links: validateLinks(meta.links, source)
			};
		})
		.filter((project) => includeDrafts || !project.draft)
		.sort(byOrderThenDate);

	// Every project body shares /projects, so heading ids must be unique across projects and must
	// not clash with the ids the page itself uses (layout `main`, and each card and dialog).
	const owners = new Map([['main', 'the page layout']]);
	for (const { slug } of projects) {
		for (const id of [slug, `${slug}-card`, `${slug}-title`]) owners.set(id, `project "${slug}"`);
	}
	for (const { source, slug } of projects) {
		for (const id of headingIds(metadata[source].toc)) {
			if (owners.has(id)) {
				fail(
					source,
					`heading id "#${id}" is already used by ${owners.get(id)}; rename the heading`
				);
			}
			owners.set(id, `a heading in project "${slug}"`);
		}
	}
	return projects;
}

// Projects with `order` come first, lowest first; the rest follow newest first. Ties: slug.
function byOrderThenDate(a, b) {
	if (a.order !== b.order) {
		if (a.order === null) return 1;
		if (b.order === null) return -1;
		return a.order - b.order;
	}
	if (a.date !== b.date) return a.date < b.date ? 1 : -1;
	return a.slug < b.slug ? -1 : 1;
}

const headingIds = (toc = []) => toc.flatMap((item) => [item.id, ...headingIds(item.children)]);
