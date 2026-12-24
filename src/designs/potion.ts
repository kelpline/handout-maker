/** A potion in a glass bottle. The light is followed ray by ray through glass, liquid and air, so the bottle bends and tints what is behind it as a real one does. */
import { body, f, gaps, has, look, M, own, tint, WAXES, type Handout, type Style } from '../kit';
import { edge, emblem, EMBLEMS, engraved, flourish, isFlat, mix, newCanvas, path, rgb, rgba, settle, shade, sheet, WAX, type Pt } from '../paper';
import { plain, type Block } from '../parse';
import { dots, keep } from '../keep';
import { field, hills, mask, soften, solid, type Field } from '../relief';
import { between, rng, type Rng } from '../rng';
import { columns, flow, font, letters, paintFlow, put, rows, type Ctx, type Flow, type Look } from '../text';

type V3 = readonly [number, number, number];
const STEP = 4, TILT = 0.115; // heights to a unit, and how far the eye looks down on the bottle
const step = (a: number, b: number, x: number) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };
const root = (v: number) => Math.sqrt(Math.max(0, v));

/** The shape of a bottle: half its width, outside and inside, for every quarter of a unit from the top of the lip down. */
interface Bottle {
	R: number; h: number; neck: number; neckH: number; lipH: number; lip: number; floor: number; level: number; cork: number; bore: number; labelTop: number;
	out: Float32Array; inn: Float32Array; dOut: Float32Array; dInn: Float32Array;
	/** How square it is at each height, for a bottle with flat sides. */
	sq: Float32Array | null;
}
const cap = (u: number, p: number) => (u <= 0 ? 1 : u >= 1 ? 0 : Math.pow(1 - Math.pow(u, p), 1 / p));
/** The larger of two lengths, with a smooth bend of `k` where they meet. */
const melt = (a: number, b: number, k: number) => { const t = Math.max(0, Math.min(1, 0.5 + (a - b) / (2 * k))); return b + (a - b) * t + k * t * (1 - t); };

interface Form { R: number; wide: number; neck: number; neckH: number; top: number; low: number; p: number; foot: number; over: number; under: number; tall: number }
/** Round, tall or square, with half the width `R`. `over` and `under` are the glass left bare above and below the label, `tall` how many times its width it may be high. */
function form(shape: string, R: number): Form {
	const z = shape === 'tall' ? Math.pow(R / 100, 0.72) : shape === 'square' ? Math.pow(R / 118, 0.72) : Math.pow(R / 142, 0.72);
	if (shape === 'tall') return { R, wide: R * 1.62, neck: 31 * z, neckH: 88 * z, top: R * 0.98, low: 26 * z, p: 2.05, foot: 0.86, over: R * 0.72, under: 26 * z, tall: 3.3 };
	if (shape === 'square') return { R, wide: R * 1.62, neck: 36 * z, neckH: 50 * z, top: R * 0.62, low: 24 * z, p: 2.3, foot: 0.9, over: R * 0.56, under: 28 * z, tall: 1.9 };
	return { R, wide: R * 1.68, neck: 36 * z, neckH: 74 * z, top: R * 0.92, low: R * 0.62, p: 2.1, foot: 0.6, over: R * 0.52, under: R * 0.26, tall: 1.62 };
}
function blow(shape: string, F: Form, labelH: number): Bottle {
	const { R, neck, neckH, top, low, p, foot } = F, z = neck / 36, lipH = 14 * z, lip = 8 * z, wall = 4.6 * z, thick = 17 * z, bodyH = Math.max(top + low, F.over + labelH + F.under + thick), h = neckH + bodyH, floor = h - thick, square = shape === 'square';
	const side = (y: number, d: number) => {
		const a = neckH + top, b = h - low;
		if (y < a) return (R - d) * cap((a - y) / (top - d * 0.8), p);
		return y > b ? (R - d) * (foot + (1 - foot) * cap((y - b) / (low + 2), 2.4)) : R - d;
	};
	const N = Math.ceil(h * STEP) + 2, out = new Float32Array(N + 1), inn = new Float32Array(N + 1), dOut = new Float32Array(N + 1), dInn = new Float32Array(N + 1), sq = square ? new Float32Array(N + 1) : null, bore = neck - 7 * z;
	for (let i = 0; i <= N; i++) {
		const y = i / STEP, up = y < neckH + top, nk = neck * (1 + 0.035 * Math.cos((y / neckH) * 5.2));
		let o = up ? melt(nk, side(y, 0), 15 * z) : side(y, 0), n = up ? melt(nk - 7 * z, side(y, wall), 13 * z) : side(y, wall);
		if (y < lipH + 6) { const u = Math.abs((y - lipH / 2) / (lipH / 2)); o = melt(o, u < 1 ? neck + lip * Math.pow(1 - Math.pow(u, 2.6), 1 / 2.6) : 0, 2.2 * z); }
		const q = (floor - y) / (20 * z); if (q < 1) n = Math.min(n, side(floor - 20 * z, wall) * (0.8 + 0.2 * root(1 - (1 - Math.max(0, q)) ** 2)));
		out[i] = o; inn[i] = Math.max(0.5, n); if (sq) sq[i] = step(neckH - 6, neckH + top * 0.8, y);
	}
	for (let i = 0; i <= N; i++) { const a = Math.max(0, i - 1), b = Math.min(N, i + 1); dOut[i] = ((out[b]! - out[a]!) * STEP) / (b - a); dInn[i] = ((inn[b]! - inn[a]!) * STEP) / (b - a); }
	return { R, h, neck, neckH, lipH, lip, floor, level: neckH + F.over * 0.52, cork: 27 * z, bore, labelTop: neckH + F.over, out, inn, dOut, dInn, sq };
}

/** What the liquid keeps back of red, green and blue over half the width of the bottle, and the colour of the light caught in it. */
const BREW: Record<string, { a: V3; glow: V3 }> = {
	red: { a: [0.42, 3.6, 3.1], glow: [0.95, 0.035, 0.03] }, blue: { a: [3.4, 1.5, 0.3], glow: [0.02, 0.24, 0.95] }, green: { a: [2.7, 0.42, 2.0], glow: [0.05, 0.75, 0.2] }, gold: { a: [0.16, 0.85, 3.8], glow: [1.0, 0.5, 0.03] },
	violet: { a: [1.4, 3.4, 0.55], glow: [0.42, 0.05, 0.85] }, black: { a: [5, 5.4, 4.6], glow: [0.05, 0.03, 0.09] }, clear: { a: [0.14, 0.07, 0.05], glow: [0.05, 0.06, 0.07] },
};

const unit = (x: number, y: number, z: number): V3 => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
/** A lamp or a window as a function of the way one looks: where it is, how wide and high, how bright, how soft its edge. */
function lamp(x: number, y: number, z: number, w: number, h: number, I: number, s: number, bars = false) {
	const [a, b, c] = unit(x, y, z), [ux, , uz] = unit(c, 0, -a), vx = b * uz, vy = c * ux - a * uz, vz = -b * ux;
	return (dx: number, dy: number, dz: number) => {
		const d = dx * a + dy * b + dz * c; if (d < 0.2) return 0;
		const u = Math.abs((dx * ux + dz * uz) / d), t = (dx * vx + dy * vy + dz * vz) / d, v = Math.abs(t); if (u > w + s || v > h + s) return 0;
		let q = I * (1 - step(w - s, w + s, u)) * (1 - step(h - s, h + s, v)) * (0.72 - (0.28 * t) / h); if (bars) q *= step(0.008, 0.03, u) * step(0.008, 0.03, Math.abs(t + h * 0.24)); return q;
	};
}
const sun = lamp(-0.86, -0.46, 0.5, 0.3, 0.6, 9, 0.035, true), strip = lamp(0.95, -0.16, -0.6, 0.045, 0.8, 2.6, 0.03), behind = lamp(-0.66, -0.4, -0.64, 0.32, 0.42, 2.8, 0.16);
/** The light that falls on dull things, 1 where they face the eye. */
const lit = (x: number, y: number, z: number, low: number) => low + ((1 - low) * Math.max(0, -0.46 * x - 0.6 * y + 0.655 * z)) / 0.655;

/** The label as the tracer reads it: its dots, and a soft copy of its shape for its shadow. */
interface Label { w: number; h: number; q: number; W: number; H: number; d: Uint8ClampedArray; soft: Field; top: number; lean: number }
/** The grain of the cork, by how far round it and how far down. */
interface Cork { w: number; h: number; tone: Field; pit: Field }
const corkOf = (B: Bottle, up: number, seed: string) => keep(`cork ${B.bore} ${B.cork} ${up} ${seed}`, [], () => grainOf(B, up, seed), (t) => t.tone.a.length * 2);
function grainOf(B: Bottle, up: number, seed: string): Cork {
	const w = B.bore * 3.5, h = up + B.cork + 4, r = rng(seed + ':cork'), tone = field(w, h, 2.2), pit = field(w, h, 2.2);
	hills(tone, r, 16, 0.7); hills(tone, r, 4.5, 0.6, 1.8); hills(tone, r, 1.4, 0.55); hills(pit, r, 5.5, 1, 2.1); hills(pit, r, 2.2, 0.75, 1.6); return { w, h, tone, pit };
}
const TAN: V3 = [0.56, 0.33, 0.155], PALE: V3 = [0.78, 0.55, 0.32], PORE: V3 = [0.12, 0.055, 0.024];
const TONE = new Uint8ClampedArray(4097).map((_, i) => { const x = i / 512; return 255 * Math.pow(Math.min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)), 1 / 2.2); });
const OFF = [-0.36, -0.16, 0.16, 0.36, 0.34, -0.3];
/** Bright light as a film would show it. */
const film = (x: number) => TONE[x > 7.99 ? 4090 : x < 0 ? 0 : (x * 512) | 0]!;

/** Follows the light from the eye through glass and liquid to the room behind. Three pictures: what is seen through the glass, the label that lies on it, and what shines on it. The first and the last are kept under `key` while only the words on the label change. */
function trace(key: string, B: Bottle, brew: { a: V3; glow: V3 }, w: number, h: number, cx: number, y0: number, q: number, seed: string, tag: Label, plug: Cork, plugUp: number): HTMLCanvasElement[] {
	const W = Math.ceil(w * q), H = Math.ceil(h * q), CE = Math.sqrt(1 - TILT * TILT), { out, inn, dOut, dInn, sq, level, floor } = B, N = out.length - 1, rim = B.neck / 15;
	const at = (t: Float32Array, y: number) => { const u = y * STEP; if (u <= 0) return t[0]!; if (u >= N) return t[N]!; const i = u | 0; return t[i]! + (t[i + 1]! - t[i]!) * (u - i); };
	// Old glass is never quite even: a slow wave in it bends what it shows.
	const g = 0.5, wave = field(w, h, g), r = rng(seed + ':glass'), gw = wave.W, gx = new Float32Array(wave.a.length), gy = new Float32Array(wave.a.length); hills(wave, r, 90, 3); hills(wave, r, 34, 0.4);
	for (let j = 1; j < wave.H - 1; j++) for (let i = 1; i < gw - 1; i++) { const n = j * gw + i; gx[n] = (wave.a[n + 1]! - wave.a[n - 1]!) * g * 0.5; gy[n] = (wave.a[n + gw]! - wave.a[n - gw]!) * g * 0.5; }
	const k = 1 / B.R, [ar, ag, ab] = [brew.a[0] * k, brew.a[1] * k, brew.a[2] * k], [Gr, Gg, Gb] = brew.glow, mid = (B.neckH + B.h) / 2, half = (B.h - B.neckH) / 2;
	// The ray: where it is, where it goes, the way the wall faces there, what it ends on, and the dot it makes.
	const p = { x: 0.1, y: 0.1, z: 0.1 }, d = { x: 0.1, y: 0.1, z: 0.1 }, n = { x: 0.1, y: 0.1, z: 0.1 }, c = { r: 0.1, g: 0.1, b: 0.1 }, dot = { r: 0.1, g: 0.1, b: 0.1, a: 0.1, s: 0.1 };
	/** The room: a wall lit from the upper left, a dark table, a window behind on the left. */
	const room = () => {
		const el = step(-0.09, 0.05, -d.y), s = step(-0.75, 0.95, -d.x * 0.62 - d.y * 0.8), front = d.z > 0 ? d.z : 0, side = 1 - 0.75 * step(0.45, 0.98, Math.abs(d.x));
		const wall = (0.07 + 0.42 * s) * side * (1 - 0.7 * front), top = (0.05 + 0.1 * step(-0.6, 0.8, -d.x)) * (1 - 0.5 * front), v = top + (wall - top) * el;
		const I = behind(d.x, d.y, d.z) + strip(d.x, d.y, d.z) * 0.4 + (d.z > 0 ? sun(d.x, d.y, d.z) * 0.4 : 0); c.r = v * 1.05 + I; c.g = v * 0.86 + I * 0.96; c.b = v * 0.66 + I * 0.88;
	};
	const bend = (eta: number) => { const e = -(d.x * n.x + d.y * n.y + d.z * n.z), s = 1 - eta * eta * (1 - e * e); if (s < 0) { d.x += 2 * e * n.x; d.y += 2 * e * n.y; d.z += 2 * e * n.z; return false; } const m = eta * e - Math.sqrt(s); d.x = eta * d.x + m * n.x; d.y = eta * d.y + m * n.y; d.z = eta * d.z + m * n.z; return true; };
	/** How far along the ray a wall `R` out from the middle is met, near side or far; `v` is how square it is. Less than nought when it is missed. */
	const meet = (R: number, v: number, far: boolean, A: number, b2: number, pp: number) => {
		const G = v ? R * 1.32 : R, D = b2 * b2 - A * (pp - G * G); if (D < 0) return far ? Math.max(0, -b2 / A) : -1; let s = (far ? Math.sqrt(D) - b2 : -b2 - Math.sqrt(D)) / A; if (!v) return s;
		// Square and round mixed: walk in from outside, where the way down is always steep enough.
		const X0 = p.x / R, Z0 = p.z / R, dX = d.x / R, dZ = d.z / R;
		for (let i = 0; i < 12; i++) { const X = X0 + dX * s, Z = Z0 + dZ * s, X2 = X * X, Z2 = Z * Z, X6 = X2 * X2 * X2, Z6 = Z2 * Z2 * Z2, g1 = (1 - v) * 2 * (X * dX + Z * dZ) + v * 8 * (X6 * X * dX + Z6 * Z * dZ); if (far ? g1 <= 1e-9 : g1 >= -1e-9) return far ? s : -1; const e = ((1 - v) * (X2 + Z2) + v * (X6 * X2 + Z6 * Z2) - 1) / g1; s -= e; if (Math.abs(e) < 0.01) break; }
		return s;
	};
	/** How far along the ray the wall is, for a wall that is not the same all the way down. */
	const reach = (t: Float32Array, far: boolean) => {
		const A = d.x * d.x + d.z * d.z, b2 = p.x * d.x + p.z * d.z, pp = p.x * p.x + p.z * p.z; let y = p.y, s = 0; if (A < 1e-6) return 1e6;
		for (let i = 0; i < 8; i++) { s = meet(at(t, y), sq ? at(sq, y) : 0, far, A, b2, pp); if (s < 0) { if (!far) return -1; s = 0; } const y1 = p.y + d.y * s; if (Math.abs(y1 - y) < 0.03) break; y = i > 1 ? (y + y1) / 2 : y1; }
		return s;
	};
	const go = (s: number) => { p.x += d.x * s; p.y += d.y * s; p.z += d.z * s; };
	/** The way the wall faces here, turned towards the ray. */
	const face = (t: Float32Array, dt: Float32Array) => {
		let x: number, z: number; const m = at(dt, p.y);
		if (sq) { const R = at(t, p.y), v = at(sq, p.y), X = p.x / R, Z = p.z / R, X2 = X * X, Z2 = Z * Z; x = X * (1 - v + 4 * v * X2 * X2 * X2); z = Z * (1 - v + 4 * v * Z2 * Z2 * Z2); const l = Math.sqrt(x * x + z * z) || 1; x /= l; z /= l; } else { const R = Math.sqrt(p.x * p.x + p.z * p.z) || 1; x = p.x / R; z = p.z / R; }
		const l = (d.x * x - d.y * m + d.z * z > 0 ? -1 : 1) / Math.sqrt(1 + m * m); n.x = x * l; n.y = -m * l; n.z = z * l;
	};
	const flat = () => { n.x = 0; n.z = 0; n.y = d.y > 0 ? -1 : 1; };
	/** Starts a ray: `x`, `ys` on the picture, at height `Y` of the glass, which stands `Z` out from the middle there. */
	const start = (x: number, ys: number, Y: number, Z: number) => {
		p.x = x; p.y = Y; p.z = Z; d.x = 0; d.y = TILT; d.z = -CE; face(out, dOut);
		const gi = Math.max(0, Math.min(gw - 2, (x + cx) * g - 0.5)), gj = Math.max(0, Math.min(wave.H - 2, (ys + y0) * g - 0.5)), i0 = gi | 0, j0 = gj | 0, n0 = j0 * gw + i0, u = gi - i0, v = gj - j0, c0 = (1 - u) * (1 - v), c1 = u * (1 - v), c2 = (1 - u) * v, c3 = u * v;
		n.x -= gx[n0]! * c0 + gx[n0 + 1]! * c1 + gx[n0 + gw]! * c2 + gx[n0 + gw + 1]! * c3; n.y -= gy[n0]! * c0 + gy[n0 + 1]! * c1 + gy[n0 + gw]! * c2 + gy[n0 + gw + 1]! * c3; const l = 1 / Math.sqrt(n.x * n.x + n.y * n.y + n.z * n.z); n.x *= l; n.y *= l; n.z *= l;
	};
	const shoot = (x: number, ys: number, Y: number, Z: number) => {
		start(x, ys, Y, Z); const Nx = n.x, Ny = n.y, Nz = n.z, ci = Math.max(0.02, CE * Nz - TILT * Ny), i1 = 1 - ci, F = 0.04 + 0.96 * i1 * i1 * i1 * i1 * i1;
		// What the outside throws back.
		d.x = 2 * ci * Nx; d.y = TILT + 2 * ci * Ny; d.z = -CE + 2 * ci * Nz; dot.s = film((sun(d.x, d.y, d.z) + strip(d.x, d.y, d.z)) * 1.5 * F); room(); let R0 = c.r * F, G0 = c.g * F, B0 = c.b * F;
		d.x = 0; d.y = TILT; d.z = -CE; n.x = Nx; n.y = Ny; n.z = Nz; bend(1 / 1.5);
		let t = 1 - F, way = 0, wet = false, clear = 0, len = 0, inside = false, done = false, cork = false;
		// Glass, liquid, air: from one wall to the next until the light is out again.
		for (let e = 0; e < 9 && !done; e++) {
			if (!inside) {
				let s = reach(out, true), what = 0; if (d.y > 1e-4) { const u = (B.h - p.y) / d.y; if (u < s) { s = u; what = 1; } }
				if (d.x * p.x + d.z * p.z < 0) { const u = reach(inn, false); if (u >= 0 && u < s && p.y + d.y * u < floor) { s = u; what = 2; } }
				if (what !== 2 && d.y < -1e-4 && p.y > floor) { const u = (floor - p.y) / d.y; if (u < s && Math.hypot(p.x + d.x * u, p.z + d.z * u) < at(inn, floor)) { s = u; what = 3; } }
				go(s); way += s;
				if (what === 0) { face(out, dOut); if (bend(1.5)) { room(); done = true; } else t *= 0.92; } else if (what === 1) { flat(); if (bend(1.5)) { c.r = 0.05 + Gr * 0.15; c.g = 0.04 + Gg * 0.15; c.b = 0.03 + Gb * 0.15; done = true; } }
				else if (what === 2 && p.y < B.cork) {
					// The cork, tight against the glass.
					const T = plug.tone, u = Math.min(T.W - 1, Math.max(0, ((Math.atan2(p.x, p.z) * B.bore + plug.w / 2) * T.q) | 0)), v = Math.min(T.H - 1, Math.max(0, ((p.y + plugUp) * T.q) | 0)), m = v * T.W + u, tn = Math.max(0, Math.min(1, 0.45 + T.a[m]! * 0.8)), pore = step(0.34, 0.62, plug.pit.a[m]!) * 0.85, l = lit(p.x / B.bore, 0, p.z / B.bore, 0.16) * 0.5 * (1 - 0.7 * step(B.cork - 5, B.cork + 1, p.y));
					c.r = ((TAN[0] + (PALE[0] - TAN[0]) * tn) * (1 - pore) + PORE[0] * pore) * l; c.g = ((TAN[1] + (PALE[1] - TAN[1]) * tn) * (1 - pore) + PORE[1] * pore) * l; c.b = ((TAN[2] + (PALE[2] - TAN[2]) * tn) * (1 - pore) + PORE[2] * pore) * l; done = cork = true;
				} else { if (what === 2) face(inn, dInn); else flat(); const m = p.y > level; if (what === 2 && !m && p.y > level - rim) { const u = (p.y - level + rim) / rim, v = (u - 0.3) * 5; len += B.R * 0.9 * u; const w1 = 0.3 * Math.exp(-v * v); R0 += w1 * (0.4 + Gr); G0 += w1 * (0.35 + Gg); B0 += w1 * (0.3 + Gb); } if (bend(1.5 / (m ? 1.34 : 1))) { inside = true; wet = m; } }
			} else {
				let s = reach(inn, true), what = 0; if (d.y > 1e-4) { const u = (floor - p.y) / d.y; if (u < s) { s = u; what = 1; } }
				if (wet ? d.y < -1e-4 : d.y > 1e-4) { const u = (level - p.y) / d.y; if (u > 1e-3 && u < s) { s = u; what = 2; } }
				go(s); if (wet) len += s;
				if (what === 2) {
					if (wet) { d.y = -d.y; p.y = level + 1e-3; continue; }
					// The top of the liquid is half a mirror at this angle: it shows the glass behind it.
					const f2 = Math.min(0.75, 0.02 + 0.98 * Math.pow(1 - Math.abs(d.y), 5)), kx = d.x, ky = d.y, kz = d.z, qx = p.x, qz = p.z; d.y = -d.y; p.y = level - 1e-3; go(reach(inn, true)); face(inn, dInn); bend(1 / 1.5); go(reach(out, true)); face(out, dOut); bend(1.5); room();
					const m = f2 * t * 0.5, u = 0.025 + 0.16 * step(-0.5, 1, (qx * 0.75 - qz * 0.65) / B.R); R0 += c.r * m + Gr * u; G0 += c.g * m + Gg * u; B0 += c.b * m + Gb * u; t *= 1 - f2; d.x = kx; d.y = ky; d.z = kz; p.x = qx; p.z = qz; p.y = level + 1e-3; n.x = 0; n.y = -1; n.z = 0; bend(1 / 1.34); wet = true; continue;
				}
				// The liquid climbs the wall a little way.
				if (!wet && what === 0 && p.y > level - rim) len += B.R * 0.7;
				if (what === 1) flat(); else face(inn, dInn);
				if (bend((wet ? 1.34 : 1) / 1.5)) inside = false;
			}
		}
		if (!done) c.r = c.g = c.b = 0.05;
		// Light that goes nearly straight through shows the page itself.
		if (!len && !cork) clear = step(0.8, 0.985, d.y * TILT - d.z * CE) * 0.72 * t;
		const e = t - clear; R0 += c.r * Math.exp(-len * ar - way * 0.0046) * e; G0 += c.g * Math.exp(-len * ag - way * 0.0022) * e; B0 += c.b * Math.exp(-len * ab - way * 0.003) * e;
		if (len) {
			// The liquid is a lens: the light that comes in at the upper left gathers at the lower right, brightest just inside the wall.
			const u = x / B.R, v = (Y - mid) / half, rr = Math.sqrt(u * u + v * v), to = (u * 0.64 + v * 0.77) / (rr + 0.05), near = rr - 0.92, m = (1 - Math.exp(-len * k * 1.3)) * t;
			const I = 0.03 + 0.17 * Math.exp(-((u - 0.5) * (u - 0.5) + (v - 0.5) * (v - 0.5)) * 2.6) + 0.5 * step(0.45, 1, to) * Math.exp(-near * near * 30); R0 += Gr * m * I; G0 += Gg * m * I; B0 += Gb * m * I;
		}
		const al = 1 - clear; dot.r = film(R0 / al); dot.g = film(G0 / al); dot.b = film(B0 / al); dot.a = al * 255;
	};
	/** How far the front of the bottle stands out at `x`. */
	const front = (R: number, v: number, x: number) => { if (x >= R) return 0; if (!v) return Math.sqrt(R * R - x * x); const X2 = (x / R) ** 2, C = 1 - (1 - v) * X2 - v * X2 ** 4; let Z = 1; for (let i = 0; i < 7; i++) { const Z2 = Z * Z, e = ((1 - v) * Z2 + v * Z2 ** 4 - C) / (2 * (1 - v) * Z + 8 * v * Z2 ** 3 * Z + 1e-9); Z -= e; if (Math.abs(e) < 1e-3) break; } return Math.max(0, Z) * R; };
	const all = W * H, lab = tag.d, soft = tag.soft, { Ys, Zs } = keep(`${key} walls`, [], () => {
	const Ys = new Float32Array(all).fill(-1), Zs = new Float32Array(all);
	for (let i = 0; i < W; i++) {
		// Down this column, which height of the bottle does each row show? The lip hides a little of the neck under it.
		const ax = Math.abs((i + 0.5) / q - cx); let last = -1e9, prev = 0, zp = 0, Rl = -1, vl = -1, zl = 0;
		for (let m = 0; m <= N; m++) {
			const R = out[m]!; if (ax - R > 1.5) continue; const v = sq ? sq[m]! : 0, y = m / STEP; if (R !== Rl || v !== vl) { zl = front(R, v, ax); Rl = R; vl = v; } const ys = y + zl * TILT; if (ys <= last) continue;
			const from = Math.max(0, Math.ceil((Math.max(last, ys - 3) + y0) * q - 0.5)), to = Math.min(H - 1, Math.floor((ys + y0) * q - 0.5));
			for (let j = from; j <= to; j++) { const u = last < -1e8 ? 1 : Math.max(0, ((j + 0.5) / q - y0 - last) / (ys - last)), n = j * W + i; Ys[n] = prev + (y - prev) * u; Zs[n] = zp + (zl - zp) * u; } last = ys; prev = y; zp = zl;
		}
	}
	return { Ys, Zs };
	}, () => all * 2);
	// The label lies on the glass and goes round with it. `cover` says how much of the glass it hides, `dusk` where its shadow falls.
	const top = Math.max(0, Math.floor((y0 + tag.top - 5) * q)), end = Math.min(H, Math.ceil((y0 + tag.top + tag.h + B.R * TILT + 10) * q)), first = top * W, cover = new Float32Array((end - top) * W), dusk = new Float32Array(cover.length), l = newCanvas(W, H), cl = l.getContext('2d')!, il = cl.createImageData(W, end - top), dl = il.data;
	for (let j = top; j < end; j++) for (let i = 0; i < W; i++) {
		const m = j * W + i, z = m - first, Y = Ys[m]!, lt = Y - tag.top; if (Y < 0 || lt < -4 || lt > tag.h + 8) continue;
		const x = (i + 0.5) / q - cx, along = sq ? x : Math.asin(Math.max(-1, Math.min(1, x / at(out, Y)))) * B.R, lu = along + tag.w / 2 - lt * tag.lean, lv = lt + along * tag.lean, u = lu * tag.q - 0.5, v = lv * tag.q - 0.5, u0 = Math.floor(u), v0 = Math.floor(v), o = z * 4;
		if (u0 >= 0 && v0 >= 0 && u0 < tag.W - 1 && v0 < tag.H - 1) {
			const o0 = (v0 * tag.W + u0) * 4, o1 = o0 + 4, o2 = o0 + tag.W * 4, o3 = o2 + 4, fx = u - u0, fy = v - v0, w0 = ((1 - fx) * (1 - fy) * lab[o0 + 3]!) / 255, w1 = (fx * (1 - fy) * lab[o1 + 3]!) / 255, w2 = ((1 - fx) * fy * lab[o2 + 3]!) / 255, w3 = (fx * fy * lab[o3 + 3]!) / 255, la = w0 + w1 + w2 + w3;
			if (la > 0) { start(x, (j + 0.5) / q - y0, Y, Zs[m]!); const s = lit(n.x, n.y, n.z, 0.36) / la; dl[o] = (lab[o0]! * w0 + lab[o1]! * w1 + lab[o2]! * w2 + lab[o3]! * w3) * s; dl[o + 1] = (lab[o0 + 1]! * w0 + lab[o1 + 1]! * w1 + lab[o2 + 1]! * w2 + lab[o3 + 1]! * w3) * s; dl[o + 2] = (lab[o0 + 2]! * w0 + lab[o1 + 2]! * w1 + lab[o2 + 2]! * w2 + lab[o3 + 2]! * w3) * s; dl[o + 3] = 255 * (la > 0.995 ? 1 : la); cover[z] = la; }
			if (la > 0.995) continue;
		}
		// Its shadow on the glass.
		const su = Math.round((lu + 6.5) * soft.q), sv = Math.round((lv + 5.5) * soft.q); if (su >= 0 && sv >= 0 && su < soft.W && sv < soft.H) dusk[z] = 0.55 * soft.a[sv * soft.W + su]!;
	}
	cl.putImageData(il, 0, top);
	const [see, shine] = keep(key, [], () => {
	const D = new Float32Array(all * 5), got = new Uint8Array(all); for (let i = 0; i < cover.length; i++) if (cover[i]! > 0.995) got[first + i] = 2;
	const a = newCanvas(W, H), b = newCanvas(W, H), ca = a.getContext('2d')!, cb = b.getContext('2d')!, ia = ca.createImageData(W, H), ib = cb.createImageData(W, H), da = ia.data, db = ib.data;
	const note = (m: number) => { const o = m * 5; D[o] = dot.r; D[o + 1] = dot.g; D[o + 2] = dot.b; D[o + 3] = dot.a; D[o + 4] = dot.s; got[m] = 1; };
	const ray = (i: number, j: number) => { const m = j * W + i; if (got[m] || Ys[m]! < 0) return; shoot((i + 0.5) / q - cx, (j + 0.5) / q - y0, Ys[m]!, Zs[m]!); note(m); };
	const far = (m: number, n: number) => { const a = m * 5, b = n * 5; let u = 0; for (let e = 0; e < 5; e++) { const v = D[a + e]! - D[b + e]!; if (v > u) u = v; else if (-v > u) u = -v; } return u; };
	// Every fourth dot of every fourth row first. Between two that look alike the rest is filled in; between two that do not, it is followed too.
	const guess = (m: number, u: number, v: number) => { if (!(got[u]! & 1) || !(got[v]! & 1) || far(u, v) > 8) return false; for (let e = 0; e < 5; e++) D[m * 5 + e] = (D[u * 5 + e]! + D[v * 5 + e]!) / 2; got[m] = 3; return true; };
	for (let j = 0; j < H; j += 4) for (let i = 0; i < W; i += 4) ray(i, j);
	for (const s of [2, 1]) {
		for (let j = 0; j < H; j += s * 2) for (let i = s; i < W; i += s * 2) { const m = j * W + i; if (!got[m] && Ys[m]! >= 0 && !(i + s < W && guess(m, m - s, m + s))) ray(i, j); }
		for (let j = s; j < H; j += s * 2) for (let i = 0; i < W; i += s) { const m = j * W + i; if (!got[m] && Ys[m]! >= 0 && !(j + s < H && guess(m, m - s * W, m + s * W))) ray(i, j); }
	}
	// A thin line can slip through that net: where a ray does not agree with a guess beside it, the guess gives way, all along the line.
	const next: number[] = []; for (let m = W; m < all - W; m++) if (got[m] === 1) next.push(m);
	while (next.length) { const m = next.pop()!; for (const n of [m - 1, m + 1, m - W, m + W]) if (got[n] === 3 && far(m, n) > 12) { got[n] = 0; ray(n % W, (n / W) | 0); if (got[n]) next.push(n); } }
	// Where neighbours differ much there is an edge: three more rays for that dot, so that it is smooth.
	const rough: number[] = []; for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const m = j * W + i; if (got[m]! & 1 && ((got[m + 1]! & 1 && far(m, m + 1) > 30) || (got[m - 1]! & 1 && far(m, m - 1) > 30) || (got[m + W]! & 1 && far(m, m + W) > 30) || (got[m - W]! & 1 && far(m, m - W) > 30))) rough.push(m); }
	const fine = new Float32Array(rough.length * 5), add = (o: number, R: number, G: number, B1: number, A: number, S: number) => { fine[o] = fine[o]! + (R * A) / 4; fine[o + 1] = fine[o + 1]! + (G * A) / 4; fine[o + 2] = fine[o + 2]! + (B1 * A) / 4; fine[o + 3] = fine[o + 3]! + A / 4; fine[o + 4] = fine[o + 4]! + S / 4; };
	rough.forEach((m, e) => {
		const i = m % W, j = (m - i) / W, o = m * 5, z = e * 5, slope = (t: Float32Array, u: number, v: number) => (Ys[u]! < 0 || Ys[v]! < 0 || Math.abs(Ys[u]! - Ys[v]!) > 4 ? 0 : (t[v]! - t[u]!) / 2), yx = slope(Ys, m - 1, m + 1), yy = slope(Ys, m - W, m + W), zx = slope(Zs, m - 1, m + 1), zy = slope(Zs, m - W, m + W);
		add(z, D[o]!, D[o + 1]!, D[o + 2]!, D[o + 3]!, D[o + 4]!);
		for (let v = 0; v < 3; v++) { const X = OFF[v * 2]!, Y = OFF[v * 2 + 1]!; shoot((i + 0.5 + X) / q - cx, (j + 0.5 + Y) / q - y0, Math.max(0, Ys[m]! + yx * X + yy * Y), Math.max(0, Zs[m]! + zx * X + zy * Y)); add(z, dot.r, dot.g, dot.b, dot.a, dot.s); }
		for (let v = 0; v < 3; v++) fine[z + v] = fine[z + v]! / (fine[z + 3] || 1);
	});
	rough.forEach((m, e) => { for (let u = 0; u < 5; u++) D[m * 5 + u] = fine[e * 5 + u]!; });
	for (let m = 0; m < all; m++) {
		if (!(got[m]! & 1)) continue; const o = m * 4, u = m * 5, z = m - first, dim = 1 - (dusk[z] ?? 0);
		da[o] = D[u]! * dim; da[o + 1] = D[u + 1]! * dim; da[o + 2] = D[u + 2]! * dim; da[o + 3] = Math.max(D[u + 3]!, (1 - dim) * 200);
		db[o] = 255; db[o + 1] = 252; db[o + 2] = 244; db[o + 3] = D[u + 4]! * (1 - (cover[z] ?? 0)) * dim;
	}
	ca.putImageData(ia, 0, 0); cb.putImageData(ib, 0, 0);
	return [a, b] as const;
	}, dots);
	return [see, l, shine];
}

/** The line round the bottle as the eye sees it. */
function outline(B: Bottle, cx: number, y0: number): Path2D {
	const p = new Path2D(), N = B.out.length - 1, side: Pt[] = [], R0 = B.out[0]!, RN = B.out[N]!;
	for (let i = 0; i <= N; i++) { const R = B.out[i]!, m = B.dOut[i]! * TILT; if (Math.abs(m) >= 1) continue; side.push([R * Math.sqrt(1 - m * m), i / STEP - R * m * TILT]); }
	p.moveTo(cx - side[0]![0], y0 + side[0]![1]); p.ellipse(cx, y0, R0, R0 * TILT, 0, Math.PI, Math.PI * 2);
	for (const [x, y] of side) p.lineTo(cx + x, y0 + y);
	if (B.sq) for (let i = 0; i <= 60; i++) { const u = 1 - i / 30, z = Math.pow(1 - Math.pow(Math.abs(u), 8), 0.125); p.lineTo(cx + u * RN, y0 + B.h + z * RN * TILT); } else p.ellipse(cx, y0 + B.h, RN, RN * TILT, 0, 0, Math.PI);
	for (const [x, y] of side.slice().reverse()) p.lineTo(cx - x, y0 + y);
	p.closePath(); return p;
}

/** Centred paragraphs with lines of about the same length: each as narrow as it can be without another line. */
function even(m: Ctx, bs: Block[], L: Look, w: number, seed: string, full: Flow): Flow {
	const lines: Flow['lines'] = []; let from = 0;
	for (const b of bs) {
		const one = flow(m, [b], L, w, seed), n = one.lines.length, was = full.lines.slice(from, from + n); from += n; if (b.k !== 'p' || n < 2) { lines.push(...was); continue; }
		let lo = w * 0.5, hi = w, best = one; for (let i = 0; i < 7; i++) { const mid = (lo + hi) / 2, t = flow(m, [b], L, mid, seed); if (t.lines.length <= n) { hi = mid; best = t; } else lo = mid; }
		best.lines.forEach((l, i) => { const y = was[i]!.y, dy = y - l.y; lines.push({ ...l, y, items: l.items.map((t) => ({ ...t, x: t.x + (w - best.w) / 2, y: t.y + dy })) }); });
	}
	return { ...full, lines };
}

const RED = '#8e2318', INKY = '#2a1a10';
/** What is printed on the label, set to a width: the writer's picture or an emblem, the name, the kind, the text, a warning and the maker. */
function print(H: Handout, m: Ctx, w: number, s: number) {
	const z = Math.pow(w / 238, 0.6), pad = 21 * z, iw = w - pad * 2, name = f(H, 'name', f(H, 'title', 'Potion')), kind = f(H, 'kind'), from = f(H, 'from'), warn = f(H, 'warning'), mark = f(H, 'emblem'), bs = body(H), words = bs.reduce((q, b) => q + plain(b.runs).split(/\s+/).length, 0);
	const T = rows(m, name, 'HM Fat', iw, 34 * z, { floor: 0.62, lead: 1 }), K = rows(m, kind, 'HM Fell SC', iw, 13.5 * z, { floor: 0.88, track: 0.05, lead: 1.15 }), X = rows(m, has(warn) ? warn.toUpperCase() : '', 'HM Gothic', iw - 16 * z, 17 * z, { floor: 0.7, track: 0.12, lead: 1.15 }), B = rows(m, from, 'HM Fell', iw, 13 * z, { floor: 0.9, italic: true, lead: 1.15 });
	const L0 = look(H, { family: 'HM Fell', size: 17, lead: 20.5, color: INKY, align: words > 46 ? 'justify' : 'center', para: 7, hFamily: 'HM Fell SC', hSize: 18, hWeight: 400, hAlign: 'center', sigFamily: 'HM Fell', sigSize: 17 }), L = { ...L0, size: L0.size * s, lead: L0.lead! * s, para: L0.para! * s, hSize: L0.hSize! * s, sigSize: L0.sigSize! * s };
	const two = iw > 330 && iw / L.size > 21 && words > 90, gap = 22 * z, cw = two ? (iw - gap) / 2 : iw, full = flow(m, bs, L, cw, H.seed), fl = L.align === 'center' ? even(m, bs, L, cw, H.seed, full) : full, cols = two ? columns(fl, 2) : [fl], fh = bs.length ? Math.max(...cols.map((q) => q.h)) : 0;
	const ph = H.pic ? Math.min(iw * 0.6, 118 * z) : has(mark) ? 38 * z : 0, y1 = pad + (H.pic ? 2 : -1) + (ph ? ph + 6 * z : 0), y2 = y1 + T.size * 0.95 + T.extra, y3 = y2 + (kind ? 17 * z + K.extra : 3), y4 = y3 + 15 * z, y5 = y4 + (fh ? fh + 7 * z : 0), y6 = y5 + (X.rows[0] ? 27 * z + X.extra : 0), y7 = y6 + (from ? 17 * z + B.extra : 0), h = Math.max(96 * z, y7 + pad - 7 * z);
	const paint = (c: Ctx) => {
		const x = w / 2, e = 7 * z, nick = 11 * z, line = (d: number, lw: number) => { c.lineWidth = lw; const a = e + d, n = nick - d * 0.4; c.beginPath(); c.moveTo(a + n, a); c.lineTo(w - a - n, a); c.arc(w - a, a, n, Math.PI, Math.PI / 2, true); c.lineTo(w - a, h - a - n); c.arc(w - a, h - a, n, -Math.PI / 2, Math.PI, true); c.lineTo(a + n, h - a); c.arc(a, h - a, n, 0, -Math.PI / 2, true); c.lineTo(a, a + n); c.arc(a, a, n, Math.PI / 2, 0, true); c.closePath(); c.stroke(); };
		c.strokeStyle = RED; line(0, 1.7 * z); c.strokeStyle = INKY; line(3.6 * z, 0.7 * z); c.fillStyle = RED; for (const [u, v] of [[e, e], [w - e, e], [e, h - e], [w - e, h - e]] as const) { c.beginPath(); c.arc(u + (u < x ? 2.6 : -2.6) * z, v + (v < h / 2 ? 2.6 : -2.6) * z, 2.3 * z, 0, 6.29); c.fill(); }
		if (H.pic) { const pw = Math.min(iw * 0.86, ph * Math.max(0.72, Math.min(1.7, H.pic.width / H.pic.height))), T0 = c.getTransform(), k = Math.hypot(T0.a, T0.b); c.drawImage(engraved(H.pic, pw, ph, k, INKY, '#efe2c4'), x - pw / 2, pad, pw, ph); c.strokeStyle = INKY; c.lineWidth = 1.1 * z; c.strokeRect(x - pw / 2 - 2, pad - 2, pw + 4, ph + 4); }
		else if (ph) { emblem(c, mark, x, pad + ph * 0.46, ph * (EMBLEMS[mark.toLowerCase().trim()] ? 0.48 : 0.42), INKY, 'HM Fat'); c.fillStyle = INKY; for (const q of [-1, 1]) { const a = x + q * ph * 0.72, b = x + q * iw * 0.48; c.fillRect(Math.min(a, b), pad + ph * 0.43, Math.abs(b - a), 1.5 * z); c.fillRect(Math.min(a, b), pad + ph * 0.43 + 3.4 * z, Math.abs(b - a), 0.7 * z); } }
		put(c, T, x, y1 + T.size * 0.8, INKY, { align: 'center' }); if (kind) put(c, K, x, y2 + 11.5 * z, RED, { align: 'center' });
		flourish(c, pad + iw * 0.12, y3 + 6 * z, iw * 0.76, INKY, 0.9 * z);
		cols.forEach((q, i) => paintFlow(c, q, pad + i * (cw + gap), y4, L)); if (two) { c.fillStyle = rgba(INKY, 0.5); c.fillRect(x - 0.4, y4 + 3, 0.8, fh - 6); }
		if (X.rows[0]) { c.font = font(X.family, X.size); const bw = Math.min(iw, Math.max(...X.rows.map((t) => c.measureText(t).width + (letters(t).length - 1) * X.track * X.size)) + 22 * z); c.fillStyle = RED; c.fillRect(x - bw / 2, y5, bw, 21 * z + X.extra); c.globalCompositeOperation = 'source-over'; put(c, X, x, y5 + 10.5 * z + X.size * 0.36, '#f3e6c8', { align: 'center' }); c.globalCompositeOperation = 'multiply'; }
		if (from) put(c, B, x, y6 + 11 * z, INKY, { align: 'center' });
	};
	return { w, h, cols, top: y4, paint };
}

/** Twine along a line of points: strands wound round each other, with a few loose hairs. */
function twine(c: Ctx, pts: Pt[], T: number, r: Rng, dark = '#4a331a', light = '#cfae78') {
	const run = new Path2D(); pts.forEach(([x, y], i) => (i ? run.lineTo(x, y) : run.moveTo(x, y))); const M0 = c.getTransform(), k = Math.hypot(M0.a, M0.b); c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
	c.save(); c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = T * 0.8 * k; c.shadowOffsetX = T * 0.18 * k; c.shadowOffsetY = T * 0.42 * k; c.lineCap = 'butt'; c.strokeStyle = dark; c.lineWidth = T; c.stroke(run); c.restore();
	let left = -T * 0.1; const gap = T * 0.5;
	for (let i = 1; i < pts.length; i++) {
		const [x0, y0] = pts[i - 1]!, [x1, y1] = pts[i]!, l = Math.hypot(x1 - x0, y1 - y0) || 1e-6, ux = (x1 - x0) / l, uy = (y1 - y0) / l;
		for (; left < l; left += gap) {
			const x = x0 + ux * left, y = y0 + uy * left, vx = -uy, vy = ux, s = -vx * 0.46 - vy * 0.6 > 0 ? 1 : -1, a = T * 0.44, ax = x + vx * a * s + ux * a * 0.62, ay = y + vy * a * s + uy * a * 0.62, bx = x - vx * a * s - ux * a * 0.62, by = y - vy * a * s - uy * a * 0.62, g = c.createLinearGradient(ax, ay, bx, by), up = 0.72 + 0.28 * Math.abs(vx * 0.46 + vy * 0.6), j = between(r, 0.86, 1.08), tone = (m: number) => mix(dark, light, Math.max(0, Math.min(1, m * up * j)));
			g.addColorStop(0, tone(0.72)); g.addColorStop(0.28, tone(1)); g.addColorStop(0.7, tone(0.5)); g.addColorStop(1, tone(0.08)); c.strokeStyle = g; c.lineWidth = T * 0.36; c.beginPath(); c.moveTo(ax, ay); c.bezierCurveTo(ax - ux * a * 0.5, ay - uy * a * 0.5, bx + ux * a * 0.5, by + uy * a * 0.5, bx, by); c.stroke();
			if (r() < 0.16) { const q = r() < 0.5 ? 1 : -1, z = between(r, 0.5, 1.15) * T; c.strokeStyle = rgba(light, between(r, 0.25, 0.6)); c.lineWidth = 0.35; c.beginPath(); c.moveTo(x + vx * a * q, y + vy * a * q); c.quadraticCurveTo(x + vx * (a + z * 0.6) * q, y + vy * (a + z * 0.6) * q, x + vx * (a + z * 0.8) * q + ux * between(r, -1, 1) * z, y + vy * (a + z * 0.8) * q + uy * between(r, -1, 1) * z); c.stroke(); }
		}
		left -= l;
	}
	c.restore();
}
const curve = (p: readonly Pt[], n = 26): Pt[] => { const out: Pt[] = []; for (let i = 0; i + 3 < p.length; i += 3) for (let j = i ? 1 : 0; j <= n; j++) { const t = j / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t, [A, B, C, D] = [p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!]; out.push([A[0] * a + B[0] * b + C[0] * c + D[0] * d, A[1] * a + B[1] * b + C[1] * c + D[1] * d]); } return out; };

/** The part of the cork that stands out of the bottle. */
function plugTop(c: Ctx, B: Bottle, K: Cork, cx: number, y0: number, up: number, k: number, seed: string) {
	const R = B.bore + 2.6, w = R * 2 + 6, h = up + 16, q = Math.min(4, Math.max(2, k * 1.2)), ex = R * TILT, m = w / 2, pic = keep(`plug ${R} ${up} ${q} ${seed}`, [], () => {
	const F = field(w, h, q), base = up + ex + 2, shape = (g: Ctx) => { g.beginPath(); g.moveTo(m - R, ex + 1); g.ellipse(m, ex + 1, R, ex, 0, Math.PI, Math.PI * 2); g.lineTo(m + R - 1.8, base + 8); g.lineTo(m - R + 1.8, base + 8); g.closePath(); g.fill(); }, see = mask(w, h, q, shape), tint = new Float32Array(F.a.length * 2);
	for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) {
		const n = j * F.W + i, x = i / q - m, y = j / q, u = Math.max(-1, Math.min(1, x / R)), top = y < ex + 1 + ex * root(1 - u * u), s = top ? x : Math.asin(u) * R, v = top ? (y - ex) * 6 : y, T = K.tone, a = Math.min(T.W - 1, Math.max(0, ((s + K.w / 2) * T.q) | 0)), b = Math.min(T.H - 1, Math.max(0, (v * T.q) | 0)), z = b * T.W + a, pit = step(0.3, 0.6, K.pit.a[z]!);
		// The top faces the lamp; the side is round, and its upper edge has been rubbed soft.
		F.a[n] = top ? y * 0.75 - x * 0.1 - pit * 0.4 : root(R * R - x * x) * 0.96 - pit * 0.85 + T.a[z]! * 0.22; tint[n * 2] = Math.max(0, Math.min(1, 0.45 + T.a[z]! * 0.8)) + (top ? 0.18 : 0); tint[n * 2 + 1] = pit * 0.8;
	}
	const L: V3 = [203, 160, 110], D: V3 = [166, 118, 70], P: V3 = [66, 40, 22];
	return solid(F, see, (n) => { const t = tint[n * 2]!, e = tint[n * 2 + 1]!; return [(D[0] + (L[0] - D[0]) * t) * (1 - e) + P[0] * e, (D[1] + (L[1] - D[1]) * t) * (1 - e) + P[1] * e, (D[2] + (L[2] - D[2]) * t) * (1 - e) + P[2] * e]; }, { shine: 0.05, gloss: 8, fill: 0.3, hollow: 0.2, hollowR: 1.4 });
	});
	c.save(); c.imageSmoothingQuality = 'high'; c.drawImage(pic, cx - m, y0 - up - ex - 1, w, h); c.restore();
}

/** Wax over cork and lip, run down the neck in drips. */
function dip(c: Ctx, B: Bottle, cx: number, y0: number, up: number, color: string, seed: string, k: number) {
	settle(); const r = rng(seed + ':dip'), t = 2.6 * (B.neck / 36), Rc = B.bore + 2.6 + t, Rl = B.neck + B.lip + t, Rn = B.neck + t * 0.8, w = Rl * 2 + 8, top = up + Rc * TILT + 3, h = top + B.neckH, q = Math.min(4, Math.max(2, k * 1.2)), m = w / 2, pic = keep(`dip ${color} ${Rl} ${h} ${q} ${seed}`, [r], () => {
	const F = field(w, h, q);
	// How far down the wax has run, all round the front.
	const runs = Array.from({ length: 7 }, (_, i) => ({ at: ((i + between(r, 0.15, 0.85)) / 7) * 2.6 - 1.3, w: between(r, 0.12, 0.2), l: (i % 2 ? between(r, 0.42, 0.86) : between(r, 0.05, 0.4)) * (B.neckH - B.lipH - 8) })), end = (a: number) => { let e = B.lipH + 3.5; for (const d of runs) { const u = Math.abs(a - d.at) / d.w; if (u < 1.6) e = melt(e, B.lipH + 2 + d.l * (u < 1 ? 0.62 + 0.38 * root(1 - u * u) : Math.max(0, 1 - (u - 1) / 0.6) * 0.62), 3); } return e; };
	const width = (y: number) => (y < -1.5 ? Rc : y < B.lipH + 3 ? melt(Rc, Rl * cap(Math.abs(y - B.lipH / 2) / (B.lipH / 2 + 3.4), 2.6), 3) : Rn), see = field(w, h, q);
	for (let i = 0; i < F.W; i++) {
		const x = i / q - m, ax = Math.abs(x), a = Math.asin(Math.max(-1, Math.min(1, x / Rl))), low = end(a);
		for (let j = 0; j < F.H; j++) {
			const y = j / q - top, n = j * F.W + i, zc = root(Rc * Rc - ax * ax), brim = -up + zc * TILT, tail = low + (y > B.lipH ? root(Rn * Rn - ax * ax) : root(Rl * Rl - ax * ax)) * TILT;
			if (y < brim) { const s = root(1 - (ax / Rc) ** 2) * Rc * TILT, e = Math.min(1, (y + up + s) * q * 0.5 + 0.5); if (ax < Rc && e > 0) { see.a[n] = e; F.a[n] = Rc * 0.55 + (y + up) * 0.7; } continue; }
			const wy = y - root(Rl * Rl - ax * ax) * TILT * 0.6, Rr = width(wy), e = (Rr - ax) * q + 0.5, b = (tail - y) * q + 0.5; if (e <= 0 || b <= 0) continue;
			const lip = Math.min(1, Math.max(0, tail - y) / (t * 1.5)); see.a[n] = Math.min(1, e, b); F.a[n] = root(Rr * Rr - ax * ax) + (wy > B.lipH + 1 ? t * 1.5 * root(1 - (1 - lip) ** 2) - t * 1.5 : 0);
		}
	}
	hills(F, r, 15, 0.9); hills(F, r, 5, 0.16); soften(F, 0.55);
	const A = rgb(mix(color, '#000000', 0.12)), Z = rgb(mix(color, '#ff9a70', 0.1)), tone = field(w, h, q); hills(tone, r, 12, 0.7);
	return solid(F, see, (n) => { const v = Math.max(0, Math.min(1, 0.5 + tone.a[n]!)); return [A[0] + (Z[0] - A[0]) * v, A[1] + (Z[1] - A[1]) * v, A[2] + (Z[2] - A[2]) * v]; }, { shine: 0.72, gloss: 34, fill: 0.26, hollow: 0.22, hollowR: 2.4 });
	});
	c.save(); c.imageSmoothingQuality = 'high'; const x = cx - m, y = y0 - top; c.save(); c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 5 * k; c.shadowOffsetX = 0.8 * k; c.shadowOffsetY = 2 * k; const nk = new Path2D(); nk.rect(cx - B.neck, y0 + B.lipH, B.neck * 2, B.neckH); c.clip(nk); c.drawImage(pic, x, y, w, h); c.restore(); c.drawImage(pic, x, y, w, h); c.restore();
}

export const potion: Style = {
	id: 'potion', name: 'Potion bottle', free: false, about: 'A corked glass bottle with a potion in it and an old paper label round it.',
	fields: [['name', 'the big line on the label'], ['kind', 'the line under it: a dose, a type, a price'], ['colour', 'of the potion: red, blue, green, gold, violet, black or clear', ['red', 'blue', 'green', 'gold', 'violet', 'black', 'clear']], ['shape', 'round, tall or square', ['round', 'tall', 'square']], ['emblem', 'on the label: an emblem, or one or two letters; no for none', 'emblem'], ['warning', 'a red band at the foot of the label'], ['from', 'who made it'], ['wax', 'dips the cork in wax: red, blue, green, black, gold, purple or white; no for bare cork and twine', ['no', ...WAXES]], ['image', 'a picture in your vault, engraved on the label', 'picture']],
	sample: { fields: { name: 'Borrowed Time', kind: 'One spoonful, once', colour: 'red', shape: 'round', emblem: 'skull', from: 'Sister Quill, Lantern Row' }, body: 'Gives back **one hour** you have already spent.\n\nDo not ask whose hour it was.' },
	make(H, m) {
		const shape = f(H, 'shape', 'round').toLowerCase(), r0 = rng(H.seed + ':set'), lean = between(r0, 0.004, 0.012) * (r0() < 0.5 ? 1 : -1), up = 23;
		// Long text: a little smaller first, then a bigger bottle, then smaller still, and then as high as it takes.
		let s = 1, R = shape === 'tall' ? 100 : shape === 'square' ? 118 : 142, F = form(shape, R), S = print(H, m, F.wide, s); const high = () => F.neckH + F.over + S.h + F.under + 17 * (F.neck / 36), fits = () => high() <= Math.min(960, Math.max(F.tall * 2 * R, F.neckH + F.over + F.under + 130));
		while (!fits() && s > 0.87) S = print(H, m, F.wide, (s -= 0.045)); while (!fits() && R < 340) { R = Math.min(340, R * 1.05); F = form(shape, R); S = print(H, m, F.wide, s); } while (high() > 960 && s > 0.74) S = print(H, m, F.wide, (s -= 0.03));
		const B = blow(shape, F, S.h), z = F.neck / 36, plugUp = up * z, head = plugUp + 12 * z, side = 8, W = R * 2 + side * 2, h = head + B.h + B.out[B.out.length - 1]! * TILT + 3, brew = tint(H, BREW, 'red');
		return { w: W + M * 2, h: h + M * 2, cuts: gaps(...S.cols.map((q) => ({ top: M + head + B.labelTop + S.top + R * TILT, f: q }))), paint: (c, k) => {
			settle(); const cx = M + R + side, y0 = M + head, p = outline(B, cx, y0), pw = W + M * 2, ph = h + M * 2, r = rng(H.seed), q = Math.min(3, k, Math.max(1, Math.sqrt(900000 / (pw * ph))));
			const ql = Math.min(3.2, q * 1.25), qp = Math.min(1.6, Math.sqrt(150000 / (S.w * S.h)) * 1.4), paper = newCanvas(S.w * qp, S.h * qp), g = paper.getContext('2d')!, cut = edge(S.w, S.h, r, { amp: 1, fine: 0.5, bites: 3, bite: 3.4 }); g.scale(qp, qp);
			sheet(g, path(cut), 0, 0, S.w, S.h, H.seed + ':label', { base: '#ead9b2', dark: '#8d6431', light: '#fff5da', mottle: 1.05, shadow: 0, edgeDark: 0.45, stains: 1, wave: 0.35, tooth: 0.8, thick: 1.1, crumple: 0.06 }); settle();
			const lc = newCanvas(S.w * ql, S.h * ql), l = lc.getContext('2d', { willReadFrequently: true })!; l.scale(ql, ql); l.imageSmoothingQuality = 'high'; l.drawImage(paper, 0, 0, S.w, S.h); l.globalCompositeOperation = 'multiply'; S.paint(l);
			const tag: Label = { w: S.w, h: S.h, q: ql, W: lc.width, H: lc.height, d: l.getImageData(0, 0, lc.width, lc.height).data, soft: soften(mask(S.w + 16, S.h + 16, 1, (t) => t.fill(path(cut, 8, 8))), 1.8), top: B.labelTop, lean }, plug = corkOf(B, plugUp, H.seed);
			if (!isFlat()) {
				// Its shadow on the wall behind and on the table, with the light in it that has come through the potion.
				const all = new Path2D(), foot = B.out[B.out.length - 1]!, yf = y0 + B.h + foot * TILT * 0.4, [r1, g1, b1] = brew.glow.map((v) => Math.round(255 * Math.pow(Math.min(1, v * 0.9 + 0.02), 1 / 2.2))), glow = (x: number, y: number, rx: number, ry: number, col: (a: number) => string, a: number) => { c.save(); c.translate(x, y); c.scale(rx, ry); const u = c.createRadialGradient(0, 0, 0, 0, 0, 1); u.addColorStop(0, col(a)); u.addColorStop(0.55, col(a * 0.55)); u.addColorStop(1, col(0)); c.fillStyle = u; c.fillRect(-1, -1, 2, 2); c.restore(); }, dark = (a: number) => `rgba(12,6,2,${a})`, tint = (a: number) => `rgba(${r1},${g1},${b1},${a})`;
				all.rect(0, 0, pw, ph); all.addPath(p); c.save(); c.clip(all, 'evenodd'); shade(c, p, 13, '#1a0f08');
				glow(cx + R * 0.1, yf + 3, R * 1.12, 17, dark, 0.85); glow(cx + 2, yf + 1, foot * 1.12, foot * TILT + 5, dark, 0.95);
				glow(cx + R * 0.6, yf + 7, R * 0.5, 9, tint, 0.6); glow(cx + R + 4, y0 + B.h - R * 0.55, 20, R * 0.55, tint, 0.2); c.restore();
			}
			plugTop(c, B, plug, cx, y0, plugUp, k, H.seed);
			const seen = trace(`glass ${shape} ${R} ${S.w} ${S.h} ${brew.a.join()} ${q} ${H.seed}`, B, brew, pw, ph, cx, y0, q, H.seed, tag, plug, plugUp);
			c.save(); c.clip(p); c.imageSmoothingQuality = 'high'; for (const t of seen) c.drawImage(t, 0, 0, pw, ph); c.restore();
			const col = f(H, 'wax', 'no').toLowerCase();
			if (has(col)) dip(c, B, cx, y0, plugUp, own(WAX, col, 'red'), H.seed, k);
			else {
				const T = 4.4 * z, Rn = B.neck * 1.02 + T * 0.4, yc = y0 + B.neckH * 0.46, coil = (i: number): Pt[] => Array.from({ length: 41 }, (_, j) => { const a = (j / 40 - 0.5) * Math.PI; return [cx + Math.sin(a) * Rn, yc + i * T * 0.94 + Math.cos(a) * Rn * TILT + Math.sin(a) * T * 0.42]; });
				for (const i of [0, 1, 2]) twine(c, coil(i), T, r);
				const kx = cx + B.neck * 0.16, ky = yc + T * 1.1 + Rn * TILT, S1 = z;
				twine(c, curve([[kx, ky], [kx - 9 * S1, ky + 12 * S1], [kx - 15 * S1, ky + 22 * S1], [kx - 11 * S1, ky + 40 * S1]]), T * 0.92, r); twine(c, curve([[kx, ky], [kx + 8 * S1, ky + 10 * S1], [kx + 13 * S1, ky + 20 * S1], [kx + 17 * S1, ky + 33 * S1]]), T * 0.92, r);
				twine(c, curve([[kx, ky], [kx - 14 * S1, ky - 13 * S1], [kx - 34 * S1, ky + 2 * S1], [kx, ky + 1]]), T * 0.92, r); twine(c, curve([[kx, ky], [kx + 14 * S1, ky - 14 * S1], [kx + 33 * S1, ky + 1 * S1], [kx, ky + 1]]), T * 0.92, r);
				twine(c, curve([[kx - 3.4 * S1, ky - 2.6 * S1], [kx - 1 * S1, ky + 3 * S1], [kx + 2 * S1, ky + 3 * S1], [kx + 3.6 * S1, ky - 1.6 * S1]]), T * 1.1, r);
			}
		} };
	},
};
