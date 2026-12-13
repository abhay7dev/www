// Background: Seattle's Space Needle as rotating ASCII art. The tower is a 3D model sampled into
// points (legs, core, halo, top house, spire), each with a surface normal and a part. Every frame
// the points are turned, projected with perspective into a grid of character cells (nearest point
// wins), and lit (diffuse + a specular glint + a rim light). Surfaces are drawn with characters
// from a brightness ramp; thin parts (legs, halo, spire) with line characters (| / \ -) that follow
// their direction on screen; the core is a quiet `:` behind them. The far side is dimmer and the
// outline brighter, so the shape reads from any angle. Colors are Catppuccin, close to the real tower's: white legs, olive
// (Green) core, red halo, gold (Peach) roof, glass (Sapphire) windows. Everything is characters.
//
// Entering full screen, the camera flies in: the tower curves from its spot beside the page to
// the center while the camera swoops close, orbits a little, and looks up, then settles; leaving
// plays the flight backwards.
//
// A fresh tower (page load, or switching to it) builds from the ground up: characters appear
// up to a rising line, and the band just below it flickers through random characters as if
// being typed in. A resize keeps the progress. Leaving for a page without the simulation (the
// blog) plays it backwards, top down; coming back midway builds up again from there.
//
// Beside the page, it stands in the middle of the open area right of the text (`room` from the
// runner), as large as fits with a gap; without room it is centered behind the text, fainter. It
// slides when that area changes between pages.
//
// It turns on its own; a click flicks it faster. In full screen it can be dragged (turn and tilt,
// with momentum) or turned with the arrow keys. ../runner.js owns the canvas, timing, and events;
// this file is the sketch contract described in ../registry.js.

const FONT_SIZE = 9; // CSS px: small characters, so the tower has fine detail
const CELL_W = 5.4; // Fira Code's advance is 0.6em
const CELL_H = 10;
const RAMP = '.,:;-~=+*o#%&@'; // dim → bright; never a space, so dark faces still show their shape
const LINES = '-/|\\'; // by on-screen direction: 0°, 45°, 90°, 135°
const CORE_CHAR = ':'; // the core shaft: a quiet texture of its own, so it never merges with the legs
const BASE_SPIN = 0.35; // rad/s while left alone
const MAX_SPIN = 8;
const DRAG_TURN = 0.008; // rad per px dragged
// Full-screen zoom (+/-): more room in than out. Eased; leaving full screen returns to 1.
const ZOOM = { min: 0.9, max: 1.6, step: 0.1, speed: 10 };
const PITCH = { min: -0.45, max: 0.6, start: 0.12 }; // camera tilt; positive looks up at the underside
const DISTANCE = 3.4; // camera distance in model units (the tower is 1 tall)
const STEP = 0.005; // sampling distance between model points (finer than a cell at full size)
const FLIGHT = 1.4; // seconds to fly in to (or back out of) full screen
const ORBIT = 0.9; // rad the camera circles the tower during the flight
const BUILD = 2; // seconds to build the tower from the ground up
const UNBUILD = 1.2; // seconds to take it down when leaving
const BUILD_HOLD = 0.25; // seconds of empty ground first, so the start is seen
const BUILD_BAND = 0.05; // height (model units) of the flickering band at the building line

// Parts, in drawing order, with the Catppuccin color each is drawn in.
const PARTS = ['subtext0', 'text', 'green', 'red', 'sapphire', 'peach', 'lavender'];
const [UNDERSIDE, LEGS, CORE, HALO, GLASS, ROOF, SPIRE] = PARTS.keys();

// Opacity per theme in the background: clearly visible beside the page's text (wide screens), a
// faint tint when centered behind it (narrow screens). Full screen is full strength. Latte's
// light background needs more opacity to show the same.
const ALPHA = {
	beside: { dark: 0.55, light: 0.8 },
	behind: { dark: 0.16, light: 0.5 },
	full: 1
};
const GAP = 48; // px kept clear around the tower
const HALF_WIDTH = 0.17; // the tower's half-width in model units (the roof's rim, plus a little)
const MIN_SCALE = 0.45; // × height: smaller than this beside the text, it goes behind it instead
const SLIDE = 4; // per second: how fast the resting spot follows a change in the page
// Depth cues, so overlapping parts stay apart from any angle: the far side is dimmer, and the
// outline (cells next to empty space) brighter.
const FOG = 0.5; // light kept on the far side of the tower
const OUTLINE = 0.25; // light added at the silhouette

// Light from the upper left, slightly toward the viewer (the camera looks along +z).
const LIGHT = normalize([-0.55, 0.65, -0.55]);
const HALF = normalize([LIGHT[0], LIGHT[1], LIGHT[2] - 1]); // halfway to the viewer, for glints

function normalize([x, y, z]) {
	const length = Math.hypot(x, y, z) || 1;
	return [x / length, y / length, z / length];
}

const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
const lerp = (a, b, t) => a + (b - a) * t;
const approach = (value, target, step) =>
	value < target ? Math.min(target, value + step) : Math.max(target, value - step);
const smoother = (t) => t * t * t * (t * (6 * t - 15) + 10); // smootherstep: still at both ends

// Per point: position, normal, tangent (zero except on thin parts), part.
const FIELDS = ['x', 'y', 'z', 'nx', 'ny', 'nz', 'tx', 'ty', 'tz', 'part'];

/** The tower as points: one typed array per field in FIELDS, plus `count`. Built once. */
export function buildModel() {
	const points = [];
	const add = (position, normal, tangent, part) =>
		points.push(...position, ...normalize(normal), ...tangent, part);

	// A surface of revolution through `profile` ([r, y] from bottom to top along the surface);
	// the outward normal is the profile's tangent turned a quarter.
	function revolve(profile, part) {
		for (let i = 1; i < profile.length; i++) {
			const [r0, y0] = profile[i - 1];
			const [r1, y1] = profile[i];
			const along = Math.max(1, Math.ceil(Math.hypot(r1 - r0, y1 - y0) / STEP));
			for (let s = 0; s <= along; s++) {
				const r = r0 + ((r1 - r0) * s) / along;
				const y = y0 + ((y1 - y0) * s) / along;
				const around = Math.max(8, Math.ceil((2 * Math.PI * r) / STEP));
				for (let a = 0; a < around; a++) {
					const angle = (a / around) * 2 * Math.PI;
					const [c, sn] = [Math.cos(angle), Math.sin(angle)];
					add([r * c, y, r * sn], [(y1 - y0) * c, -(r1 - r0), (y1 - y0) * sn], [0, 0, 0], part);
				}
			}
		}
	}

	// A thin tube along `curve(s)` for s in [0, 1], about `length` long.
	function tube(curve, length, radius, part) {
		const along = Math.ceil(length / STEP);
		for (let i = 0; i <= along; i++) {
			const s = i / along;
			const c = curve(s);
			const ahead = curve(Math.min(1, s + 0.005));
			const behind = curve(Math.max(0, s - 0.005));
			const tangent = normalize([0, 1, 2].map((j) => ahead[j] - behind[j]));
			// Two directions across the tube: one horizontal, one in the curve's own plane. A
			// vertical tube (the spire) has no horizontal direction from its tangent: use x.
			const flat = Math.hypot(tangent[0], tangent[2]) > 1e-6;
			const u = flat ? normalize([-tangent[2], 0, tangent[0]]) : [1, 0, 0];
			const v = [
				tangent[1] * u[2] - tangent[2] * u[1],
				tangent[2] * u[0] - tangent[0] * u[2],
				tangent[0] * u[1] - tangent[1] * u[0]
			];
			for (let k = 0; k < 6; k++) {
				const angle = (k / 6) * 2 * Math.PI;
				const n = [0, 1, 2].map((j) => Math.cos(angle) * u[j] + Math.sin(angle) * v[j]);
				add(
					[0, 1, 2].map((j) => c[j] + radius * n[j]),
					n,
					tangent,
					part
				);
			}
		}
	}

	// Legs: three pairs that pinch to a waist about 3/5 up, then flare to hold the top house.
	const WAIST = 0.56;
	const TOP = 0.74;
	const legRadius = (y) =>
		y < WAIST
			? 0.028 + 0.14 * ((WAIST - y) / WAIST) ** 1.8
			: 0.028 + 0.035 * ((y - WAIST) / (TOP - WAIST)) ** 2;
	const legSpread = (y) =>
		y < WAIST ? 0.06 + 0.16 * ((WAIST - y) / WAIST) : 0.06 + 0.08 * ((y - WAIST) / (TOP - WAIST));
	for (let pair = 0; pair < 3; pair++) {
		const center = (pair * 2 * Math.PI) / 3 + Math.PI / 6;
		for (const side of [-1, 1]) {
			const leg = (s) => {
				const y = s * TOP;
				const angle = center + side * legSpread(y);
				return [legRadius(y) * Math.cos(angle), y, legRadius(y) * Math.sin(angle)];
			};
			tube(leg, 0.85, 0.009, LEGS);
		}
	}

	// The elevator core, the halo ring at 100 ft, and the top house from underside to spire.
	revolve(
		[
			[0.014, 0],
			[0.014, TOP]
		],
		CORE
	);
	const halo = legRadius(0.17) + 0.01;
	const ring = (s) => [halo * Math.cos(s * 2 * Math.PI), 0.17, halo * Math.sin(s * 2 * Math.PI)];
	tube(ring, 2 * Math.PI * halo, 0.006, HALO);
	// The top house: a funnel underside, outward-sloping glass, a gold rim and roof, a lantern.
	revolve(
		[
			[0.055, TOP],
			[0.1, 0.775],
			[0.118, 0.792]
		],
		UNDERSIDE
	);
	revolve(
		[
			[0.118, 0.792],
			[0.142, 0.826]
		],
		GLASS
	);
	revolve(
		[
			[0.142, 0.826],
			[0.152, 0.829],
			[0.152, 0.838],
			[0.05, 0.866]
		],
		ROOF
	);
	revolve(
		[
			[0.05, 0.866],
			[0.035, 0.878],
			[0.03, 0.9],
			[0.006, 0.905]
		],
		SPIRE
	);
	tube((s) => [0, 0.905 + s * 0.095, 0], 0.1, 0.004, SPIRE);

	// Details that make it recognizably the Space Needle: window frames on the glass, beams under
	// the top house and across the halo, and ribs around the roof. They sit just proud of their
	// surface, so they win the depth test and read as line characters.
	const straight = (a, b) => (s) => a.map((v, j) => v + (b[j] - v) * s);
	const at = (r, y, angle) => [r * Math.cos(angle), y, r * Math.sin(angle)];
	for (let k = 0; k < 24; k++) {
		const angle = (k / 24) * 2 * Math.PI;
		tube(straight(at(0.121, 0.792, angle), at(0.145, 0.826, angle)), 0.045, 0.002, UNDERSIDE);
		if (k % 2) continue;
		tube(straight(at(0.058, TOP, angle), at(0.121, 0.792, angle)), 0.09, 0.003, LEGS);
	}
	for (let k = 0; k < 6; k++) {
		const angle = (k / 6) * 2 * Math.PI + Math.PI / 6;
		tube(straight(at(0.016, 0.17, angle), at(halo, 0.17, angle)), halo, 0.003, HALO);
	}
	for (const [r, y] of [
		[0.122, 0.845],
		[0.088, 0.856]
	]) {
		const rib = (s) => at(r + 0.003, y + 0.002, s * 2 * Math.PI);
		tube(rib, 2 * Math.PI * r, 0.002, ROOF);
	}

	const count = points.length / FIELDS.length;
	const model = { count };
	for (const [f, field] of FIELDS.entries()) {
		const values = (model[field] =
			field === 'part' ? new Uint8Array(count) : new Float32Array(count));
		for (let i = 0; i < count; i++) values[i] = points[i * FIELDS.length + f];
	}
	return model;
}

let model; // built on first use, shared by every setup

/**
 * Called at start and after every resize; keeps the view (turn, tilt, spin) across resizes.
 * @param {{ width: number, height: number, prev?: object }} env CSS pixels
 */
export function setup({ width, height, prev }) {
	model ??= buildModel();
	const cols = Math.max(1, Math.ceil(width / CELL_W));
	const rows = Math.max(1, Math.ceil(height / CELL_H));
	return {
		cols,
		rows,
		depth: new Float32Array(cols * rows),
		light: new Float32Array(cols * rows),
		part: new Int8Array(cols * rows),
		line: new Int8Array(cols * rows), // index into LINES, or -1 for a surface character
		building: new Uint8Array(cols * rows), // 1 where the building band shows
		yaw: prev?.yaw ?? 0.6,
		pitch: prev?.pitch ?? PITCH.start,
		zoom: prev?.zoom ?? 1, // current, eased toward zoomTo
		zoomTo: prev?.zoomTo ?? 1,
		spin: prev?.spin ?? BASE_SPIN,
		dragging: false,
		velocity: 0,
		lastTime: 0,
		flight: prev?.flight ?? 0, // 0 beside the page … 1 full screen
		build: prev?.build ?? -BUILD_HOLD / BUILD, // below 0: still holding; 1: built
		rest: prev?.rest // { x, y, scale, side } of the resting spot, eased; set on the first frame
	};
}

/** A click flicks the tower: faster spin, away from the side that was clicked. */
export function spawn(state, { x, width }) {
	const side = width && x > width / 2 ? -1 : 1;
	state.spin = clamp(state.spin + side * 2.5, -MAX_SPIN, MAX_SPIN);
}

/** Full-screen drags: horizontal turns, vertical tilts; letting go keeps the spin (momentum). */
export function drag(state, { phase, dx, dy, time }) {
	if (phase === 'start') {
		Object.assign(state, { dragging: true, velocity: 0, lastTime: time });
	} else if (phase === 'end') {
		state.dragging = false;
		// A pause before letting go means no fling.
		state.spin = time - state.lastTime < 80 ? clamp(state.velocity, -MAX_SPIN, MAX_SPIN) : 0;
	} else {
		const turn = dx * DRAG_TURN;
		state.yaw += turn;
		// Dragging up pulls the base toward the viewer (looks up at the underside).
		state.pitch = clamp(state.pitch - dy * DRAG_TURN * 0.6, PITCH.min, PITCH.max);
		const seconds = Math.max(time - state.lastTime, 1) / 1000;
		state.lastTime = time;
		state.velocity = state.velocity * 0.5 + (turn / seconds) * 0.5;
	}
}

/** Full-screen keys: arrows turn and tilt (the keyboard way to drag); R resets the view. */
export function key(state, event) {
	const k = event.key.toLowerCase();
	if (k === 'arrowleft' || k === 'arrowright') {
		state.yaw += k === 'arrowleft' ? -0.12 : 0.12;
		state.spin = 0; // hold still where the reader turned it; it drifts back to its own pace
	} else if (k === 'arrowup' || k === 'arrowdown') {
		state.pitch = clamp(state.pitch + (k === 'arrowup' ? -0.06 : 0.06), PITCH.min, PITCH.max);
	} else if (k === '=' || k === '+' || k === '-' || k === '_') {
		const step = k === '-' || k === '_' ? -ZOOM.step : ZOOM.step;
		state.zoomTo = clamp(state.zoomTo + step, ZOOM.min, ZOOM.max);
	} else if (k === 'r' && !event.repeat) {
		Object.assign(state, { pitch: PITCH.start, spin: BASE_SPIN, zoomTo: 1 });
	} else return false;
	return true;
}

/** The line character for a direction on screen (y up), or -1 if it points at the viewer. */
function lineFor(dx, dy) {
	if (Math.abs(dx) + Math.abs(dy) < 0.25) return -1;
	const angle = (Math.atan2(dy, dx) + Math.PI) % Math.PI; // 0..π: a line has no direction
	return Math.round(angle / (Math.PI / 4)) % 4;
}

/**
 * Advances and draws one frame. With `advance: false` nothing turns (paused), but the build and
 * the flight still move; with dt = 0 the view is drawn as is. Returns true while the build or the
 * flight is unfinished, so the runner keeps drawing even while paused.
 * @param {CanvasRenderingContext2D} ctx
 */
export function draw(ctx, options) {
	const { state, dt, width, height, palette, advance = true, full = false } = options;
	if (advance && !state.dragging) {
		state.spin += (BASE_SPIN - state.spin) * Math.min(1, dt * 0.8); // momentum fades
		state.yaw += state.spin * dt;
	}

	// The entrance and exit, like the flight, run while paused (the runner plays their frames);
	// reduced motion jumps.
	const { leaving, reducedMotion } = options;
	if (leaving) state.build = reducedMotion ? 0 : Math.max(0, state.build - dt / UNBUILD);
	else state.build = reducedMotion ? 1 : Math.min(1, state.build + dt / BUILD);
	const built = state.build >= 1;
	const top = state.build > 0 ? smoother(state.build) * 1.02 : -Infinity; // tip is at 1

	const before = smoother(state.flight);
	state.flight = options.reducedMotion ? +full : approach(state.flight, +full, dt / FLIGHT);
	const f = state.flight;
	const ease = smoother(f);
	const arc = Math.sin(Math.PI * f); // 0 at either end, 1 midway
	if (!full) state.zoomTo = 1; // back to the page's own size on the way out
	state.zoom = reducedMotion
		? state.zoomTo
		: state.zoom + (state.zoomTo - state.zoom) * Math.min(1, dt * ZOOM.speed);
	if (Math.abs(state.zoomTo - state.zoom) < 0.001) state.zoom = state.zoomTo;
	state.yaw += (ease - before) * ORBIT;

	const { cols, rows, depth, light, part, line, building } = state;
	depth.fill(Infinity);
	part.fill(-1);

	// Resting spot: centered in the room beside the text, scaled to fit with GAP around it; too
	// small there, it goes behind the text instead. It eases toward the spot, so a change in the
	// page slides it; before anything is built it is simply put there.
	const room = options.room ?? { left: width * 0.6, right: width };
	const tall = room.bottom ? room.bottom - room.top - 2 * GAP : height * 0.72;
	const fit = Math.min(tall, (room.right - room.left - 2 * GAP) / (2 * HALF_WIDTH));
	const target =
		fit >= height * MIN_SCALE
			? {
					x: (room.left + room.right) / 2,
					y: room.bottom ? (room.top + room.bottom) / 2 : height / 2,
					scale: fit,
					side: 1
				}
			: { x: width / 2, y: height / 2, scale: Math.min(height * 0.72, width * 1.8), side: 0 };
	if (!state.rest || state.build <= 0) state.rest = { ...target };
	const follow = reducedMotion ? 1 : Math.min(1, dt * SLIDE);
	for (const k in target) state.rest[k] += (target[k] - state.rest[k]) * follow;
	const settled =
		Math.hypot(target.x - state.rest.x, target.y - state.rest.y) < 0.5 &&
		Math.abs(target.scale - state.rest.scale) < 0.5 &&
		Math.abs(target.side - state.rest.side) < 0.01;

	// Between the resting spot and full screen, x eases out while y dips and returns, so the path
	// curves; the camera also comes closer (bigger, stronger perspective) and lower midway.
	const cx = lerp(state.rest.x, width / 2, 1 - (1 - f) ** 3);
	const cy = lerp(state.rest.y, height / 2, ease) + height * 0.1 * arc;
	const fullScale = Math.min(height * 0.8, width * 1.8);
	const scale = lerp(state.rest.scale, fullScale * state.zoom, ease) * (1 + 0.35 * arc);
	const camera = DISTANCE - 1.5 * arc;
	const pitch = state.pitch - 0.3 * arc;
	const [cosYaw, sinYaw] = [Math.cos(state.yaw), Math.sin(state.yaw)];
	const [cosPitch, sinPitch] = [Math.cos(pitch), Math.sin(pitch)];
	// Turn about the vertical axis, then tilt about the horizontal one: [x, y, z] in view space.
	const turn = (x, y, z) => {
		const z1 = x * sinYaw + z * cosYaw;
		return [x * cosYaw - z * sinYaw, y * cosPitch - z1 * sinPitch, y * sinPitch + z1 * cosPitch];
	};
	const m = model;

	for (let i = 0; i < m.count; i++) {
		if (!built && m.y[i] > top) continue; // not built yet
		const [vx, vy, vz] = turn(m.x[i], m.y[i] - 0.5, m.z[i]); // centered at mid-height
		const distance = vz + camera;
		const perspective = (camera / distance) * scale;
		const col = Math.floor((cx + vx * perspective) / CELL_W);
		const row = Math.floor((cy - vy * perspective) / CELL_H);
		if (col < 0 || col >= cols || row < 0 || row >= rows) continue;
		const cell = row * cols + col;
		if (distance >= depth[cell]) continue;
		depth[cell] = distance;
		part[cell] = m.part[i];
		const near = clamp((camera + 0.15 - distance) / 0.3, 0, 1); // 1 at the front, 0 at the back
		building[cell] = !built && m.y[i] > top - BUILD_BAND ? 1 : 0;

		const [nx, ny, nz] = turn(m.nx[i], m.ny[i], m.nz[i]);
		const diffuse = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
		const glint = Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]) ** 24;
		const rim = (1 - Math.min(1, Math.abs(nz))) ** 3;
		const lit = Math.min(1, 0.15 + 0.7 * diffuse + 0.45 * glint + 0.25 * rim);
		light[cell] = lit * (FOG + (1 - FOG) * near);
		if (m.tx[i] || m.ty[i] || m.tz[i]) {
			const [tx, ty] = turn(m.tx[i], m.ty[i], m.tz[i]);
			line[cell] = lineFor(tx * CELL_H, ty * CELL_W); // in cells: they are taller than wide
		} else line[cell] = -1;
	}

	// The silhouette: occupied cells with an empty neighbor to the left, right, or above.
	for (let cell = cols; cell < part.length; cell++) {
		if (part[cell] < 0) continue;
		const col = cell % cols;
		const edge =
			(col > 0 && part[cell - 1] < 0) ||
			(col < cols - 1 && part[cell + 1] < 0) ||
			part[cell - cols] < 0;
		if (edge) light[cell] = Math.min(1, light[cell] + OUTLINE);
	}

	ctx.clearRect(0, 0, width, height);
	const flavor = palette.base.rgb[0] > 128 ? 'light' : 'dark';
	const resting = lerp(ALPHA.behind[flavor], ALPHA.beside[flavor], state.rest.side);
	const strength = lerp(resting, ALPHA.full, ease);
	ctx.font = `${FONT_SIZE}px "Fira Code", monospace`;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	for (const [index, color] of PARTS.entries()) {
		ctx.fillStyle = palette[color].hex;
		for (let cell = 0; cell < part.length; cell++) {
			if (part[cell] !== index) continue;
			const l = building[cell] ? 1 : light[cell];
			// A high floor keeps shaded faces in their color instead of fading into the background.
			ctx.globalAlpha = strength * (0.65 + 0.35 * l);
			const char = building[cell]
				? RAMP[Math.floor(Math.random() * RAMP.length)] // being typed in
				: line[cell] >= 0
					? LINES[line[cell]]
					: index === CORE
						? CORE_CHAR
						: RAMP[Math.round(l * (RAMP.length - 1))];
			ctx.fillText(char, ((cell % cols) + 0.5) * CELL_W, (Math.floor(cell / cols) + 0.5) * CELL_H);
		}
	}

	ctx.globalAlpha = 1;
	// Unfinished: still building (or taking down), flying, or sliding to a new spot.
	if (leaving) return state.build > 0;
	return state.build < 1 || state.flight !== +full || state.zoom !== state.zoomTo || !settled;
}
