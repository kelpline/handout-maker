/** A staff pass in a clear plastic holder, hanging from a lanyard by a steel hook. */
import { body, f, gaps, has, look, M, tint, up, type Style } from '../kit';
import { dots, keep } from '../keep';
import { emblem, isFlat, mix, newCanvas, rgb, rgba, settle, shade, stamp } from '../paper';
import { copyOf, field, hills, mask, ridge, soften, solid, type Field } from '../relief';
import { between, hash, rng } from '../rng';
import { flow, font, line, paintFlow, put, rows, type Ctx } from '../text';

type RGB = [number, number, number];
const scaleOf = (c: Ctx) => { const T = c.getTransform(); return Math.hypot(T.a, T.b); };
const lay = (c: Ctx, pic: HTMLCanvasElement, x: number, y: number, w: number, h: number) => { c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(pic, x, y, w, h); c.restore(); };
const root = (v: number) => Math.sqrt(Math.max(0, v)), step = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const blend = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** How far a point is inside a box with round corners; less than nothing outside it. */
const inside = (u: number, v: number, w: number, h: number, R: number) => { const a = R - Math.min(u, w - u), b = R - Math.min(v, h - v); return a > 0 && b > 0 ? R - Math.hypot(a, b) : R - Math.max(a, b); };
const round = (x: number, y: number, w: number, h: number, R: number) => { const p = new Path2D(); p.moveTo(x + R, y); p.arcTo(x + w, y, x + w, y + h, R); p.arcTo(x + w, y + h, x, y + h, R); p.arcTo(x, y + h, x, y, R); p.arcTo(x, y, x + w, y, R); p.closePath(); return p; };

/** The strip and the header of each colour. */
const TONES: Record<string, [strip: string, head: string]> = { red: ['#c42b2b', '#232833'], blue: ['#2166c4', '#132a4e'], green: ['#1b8650', '#10392b'], orange: ['#d9661a', '#262c36'], violet: ['#6a43bd', '#271d47'], yellow: ['#e4b01c', '#2a2c30'], black: ['#31363e', '#17191d'] };

// Room above the holder for the lanyard; the clear flap over the card, the clear rim round it, and the corners of holder and card.
const TOP = 140, FLAP = 44, RIM = 10, R1 = 15, R2 = 11, SLOT = { y: 16, w: 58, h: 12.5 };

/* ---------- steel ---------- */

/** What steel mirrors: a window up on the left, pale walls, a dark line where they end, and the table. */
function room(x: number, y: number, z: number): RGB {
	const top = -y * 0.8 - x * 0.45, key = Math.pow(Math.max(0, x * -0.5 - y * 0.62 + z * 0.6), 15) * 3.4, side = Math.pow(Math.max(0, x * 0.76 + y * 0.28 + z * 0.58), 20) * 0.8, low = step(-0.3, -0.72, top) * 0.16;
	const v = 0.025 + step(-0.24, 0.16, top) * (0.2 + 0.42 * Math.max(0, top)) + key + side; return [v + low * 1.25, v * 1.01 + low, v * 1.03 + low * 0.72];
}
const film = (L: number) => 255 * Math.pow(L < 0.6 ? L : 1 - 0.4 * Math.exp(-(L - 0.6) / 0.4), 0.4545);
/** Polished steel in the shape of `F`; `see` is how much of each point is there. */
function steel(F: Field, see: Field, tight = 2): HTMLCanvasElement {
	const { W, H, a, q } = F, t = newCanvas(W, H), g = t.getContext('2d')!, im = g.createImageData(W, H), D = im.data, soft = soften(copyOf(F), tight);
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const i = y * W + x, al = see.a[i]!; if (al <= 0) continue;
		const gx = (a[x < W - 1 ? i + 1 : i]! - a[x ? i - 1 : i]!) * q * 0.5, gy = (a[y < H - 1 ? i + W : i]! - a[y ? i - W : i]!) * q * 0.5, n = 1 / Math.sqrt(1 + gx * gx + gy * gy), L = room(-2 * n * n * gx, -2 * n * n * gy, 2 * n * n - 1), dim = Math.max(0.2, 1 - Math.max(0, soft.a[i]! - a[i]!) * 0.5);
		for (let e = 0; e < 3; e++) D[i * 4 + e] = film(L[e]! * dim); D[i * 4 + 3] = 255 * al;
	}
	g.putImageData(im, 0, 0); return t;
}

type Bead = readonly [x: number, y: number, r: number];
/** Runs a ball along a smooth line of beads, so that a rod can swell and taper. */
function sweep(F: Field, see: Field, beads: readonly Bead[], lift = 0, high = 1) {
	const { W, H, q } = F, at = (i: number) => beads[Math.max(0, Math.min(beads.length - 1, i))]!;
	for (let n = 0; n + 1 < beads.length; n++) {
		const A = at(n - 1), B = at(n), C = at(n + 1), E = at(n + 2), steps = Math.max(2, Math.ceil(Math.hypot(C[0] - B[0], C[1] - B[1]) * q * 0.4));
		for (let s = 0; s <= steps; s++) {
			const t = s / steps, on = (e: 0 | 1 | 2) => 0.5 * (2 * B[e] + (C[e] - A[e]) * t + (2 * A[e] - 5 * B[e] + 4 * C[e] - E[e]) * t * t + (3 * B[e] - A[e] - 3 * C[e] + E[e]) * t * t * t), x = on(0), y = on(1), r = on(2);
			for (let j = Math.max(0, Math.floor((y - r) * q)); j <= Math.min(H - 1, (y + r) * q + 1); j++) for (let i = Math.max(0, Math.floor((x - r) * q)); i <= Math.min(W - 1, (x + r) * q + 1); i++) {
				const d = Math.hypot((i + 0.5) / q - x, (j + 0.5) / q - y), al = Math.min(1, (r - d) * q + 0.5); if (al <= 0) continue; const o = j * W + i, z = lift + high * root(r * r - d * d); see.a[o] = Math.max(see.a[o]!, al); if (z > F.a[o]!) F.a[o] = z;
			}
		}
	}
}
/** Turned parts on an upright axis at `x`: from, to, and how thick. */
function turned(F: Field, see: Field, x: number, parts: readonly (readonly [number, number, number])[]) {
	const { W, H, q } = F; for (const [a, b, r] of parts) for (let j = Math.max(0, Math.floor(a * q)); j < Math.min(H, b * q); j++) { const v = (j + 0.5) / q, e = Math.min(v - a, b - v), R = r - 0.9 * (1 - root(1 - Math.pow(Math.max(0, 1 - e / 1.1), 2))); for (let i = Math.max(0, Math.floor((x - R) * q) - 1); i < Math.min(W, (x + R) * q + 1); i++) { const d = Math.abs((i + 0.5) / q - x), al = Math.min(1, (R - d) * q + 0.5); if (al <= 0) continue; const o = j * W + i; see.a[o] = Math.max(see.a[o]!, al); F.a[o] = Math.max(F.a[o]!, root(R * R - d * d)); } }
}

const HW = 66, HH = 90, HANG = 56; // the hook, and how much of it is above the holder
/** A snap hook: an eye for the strap, a swivel, and a claw with a gate and a tab for the thumb. */
function hook(k: number): HTMLCanvasElement {
	const q = Math.min(7, Math.max(4, k * 2.2)), F = field(HW, HH, q), see = field(HW, HH, q), m = HW / 2 - 2, at = (list: Bead[]): Bead[] => list.map(([x, y, r]) => [m + x, y, r]);
	sweep(F, see, at([[-19, 3, 2.1], [-20, 8, 2.1], [-18, 14, 2.1], [-10, 16, 2.1], [0, 16.4, 2.1], [10, 16, 2.1], [18, 14, 2.1], [20, 8, 2.1], [19, 3, 2.1]]));
	turned(F, see, m, [[14, 19, 6.6], [19, 22.5, 4.2], [22.5, 28, 7.6]]);
	// The gate first: it lies a little lower than the claw that it closes.
	sweep(F, see, at([[5, 34, 4], [11.5, 42, 3.5], [14.6, 53, 3.1], [14.6, 65, 2.9]]), -0.9); sweep(F, see, at([[12.5, 43, 2.6], [19, 38.5, 2.3], [24.5, 36, 2.9]]), 0.4, 0.8);
	sweep(F, see, at([[2, 31, 5.6], [-5, 34, 6.2], [-13.5, 43, 5.2], [-16.6, 55, 4.6], [-14.4, 69, 4.4], [-5, 78.4, 4.4], [5.5, 78, 4.2], [12.4, 71, 3.6], [14.4, 65.5, 2.7]]));
	for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) { const o = j * F.W + i, d = Math.hypot((i + 0.5) / q - m - 4.6, (j + 0.5) / q - 34.4); if (d < 3.4) F.a[o] = d < 2.5 ? 6.2 + root(6.25 - d * d) * 0.5 : F.a[o]! - 0.9; } // the pin that the gate turns on
	soften(F, 0.18); hills(F, rng('hook'), 7, 0.1); hills(F, rng('hook2'), 1.3, 0.012); return steel(F, see, 1.6);
}
/** The folded clamp that holds both ends of the strap. */
function clamp(k: number, w: number, h: number, seed: string): HTMLCanvasElement {
	const q = Math.min(6, Math.max(3, k * 2)), F = field(w, h, q), see = field(w, h, q), r = rng(seed + ':clamp');
	for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) { const u = (i + 0.5) / q, v = (j + 0.5) / q, d = inside(u - 0.5, v - 0.5, w - 1, h - 1, 2.6), o = j * F.W + i; see.a[o] = Math.max(0, Math.min(1, d * q + 0.5)); F.a[o] = root(1 - Math.pow(Math.max(0, 1 - d / 2.6), 2)) * 2.5; for (const e of [0.17, 0.39, 0.61, 0.83]) { const s = Math.hypot(u - w * e, (v - h / 2) * 0.62) / 2.5; if (s < 1) F.a[o] = F.a[o] - (1 - s * s) * 1.3; } }
	hills(F, r, 19, 0.8); hills(F, r, 6, 0.09); hills(F, r, 1.4, 0.015, 5); ridge(F, 2, 3.4, w - 2, 3.4, -0.4, 0.4, 0.1); ridge(F, 2, h - 3.4, w - 2, h - 3.4, -0.4, 0.4, 0.1); return steel(F, see);
}

/** Woven ribbon with words along it, going up from `x`, `y`. With `roll` its end bends away over a bar. */
function strap(c: Ctx, x: number, y: number, rot: number, w: number, len: number, color: string, words: string, seed: string, roll = 0) {
	const q = Math.min(4, Math.max(2, scaleOf(c) * 1.3)), pic = keep(`strap|${[q, w, len, color, words, seed, roll].join('|')}`, [], () => {
		const r = rng(seed), F = field(w, len, q), T = field(w, len, q), size = w * 0.31, A = rgb(color), B = rgb(mix(color, '#ffffff', 0.16)), K = rgb(mix(color, '#000000', 0.3)), I = rgb('#dde3e8');
		const ink = soften(mask(w, len, q, (g) => { if (!words) return; g.translate(w / 2 + size * 0.36, len + 14 + r() * 30); g.rotate(-Math.PI / 2); let at = 0; for (let i = 0; i < 9 && at < len + 60; i++) at += line(g, words, at, 0, 'HM Sans', size, '#000', { weight: 700, track: 0.09 }) + size * 1.6; }), 0.16);
		hills(F, r, 46, 2.6, 0.8); hills(F, r, 17, 0.35); hills(T, r, 3, 1, 0.3); hills(T, r, 22, 0.8);
		for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) { const n = j * F.W + i, u = i / q, v = j / q, e = Math.min(u, w - u), end = len - v; F.a[n] = F.a[n]! + root(1 - Math.pow(Math.max(0, 1 - e / 2.2), 2)) * 1.5 + 0.085 * Math.sin((u + v * 0.9) * 4.4) + 0.05 * Math.sin((u - v) * 4.4) - (e > 3 && e < 4 ? 0.16 : 0) + Math.sin(u * 0.62 + 1) * 1.1 * Math.exp((v - len) / 9) * (roll ? 0.4 : 1) + ink.a[n]! * 0.12 + (roll ? root(1 - Math.pow(Math.max(0, 1 - end / roll), 2)) * roll : 0); }
		return solid(F, null, (i) => { const t = T.a[i]! * 0.5, a = t > 0 ? blend(A, B, Math.min(1, t)) : blend(A, K, Math.min(1, -t)), v = ink.a[i]!; return v > 0.02 ? blend(a, I, v * 0.93) : a; }, { shine: 0.16, gloss: 9, fill: 0.36, glint: mix(color, '#ffffff', 0.7) });
	});
	c.save(); c.translate(x, y); c.rotate(rot); shade(c, round(-w / 2, -len, w, len, 1), 7); lay(c, pic, -w / 2, -len, w, len); c.restore();
}

/* ---------- the holder ---------- */

/** A shadow with nothing on top of it, for a thing one can see through. */
function under(c: Ctx, p: Path2D, a: number, blur: number, dx: number, dy: number) {
	if (isFlat()) return; const k = scaleOf(c), far = 4000; c.save(); c.shadowColor = `rgba(0,0,0,${a})`; c.shadowBlur = blur * k; c.shadowOffsetX = (far + dx) * k; c.shadowOffsetY = dy * k; c.translate(-far, 0); c.fillStyle = '#000'; c.fill(p, 'evenodd'); c.restore();
}

/** The window that the plastic mirrors, bent by its waves. */
function sheen(w: number, h: number, seed: string): Field {
	const F = field(w, h, 0.9), G = field(w, h, 0.9), r = rng(seed + ':sheen'), at = between(r, -0.03, 0.03); hills(F, r, 210, 11); hills(F, r, 82, 1.9); hills(F, r, 27, 0.16);
	for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) {
		const n = j * F.W + i, l = i ? n - 1 : n, e = i < F.W - 1 ? n + 1 : n, o = j ? n - F.W : n, b = j < F.H - 1 ? n + F.W : n, X = i / F.q / w + at + (F.a[e]! - F.a[l]!) * 0.42, Y = j / F.q / w + (F.a[b]! - F.a[o]!) * 0.42, s = X + Y * 0.5, t = Y - X * 0.5;
		const across = step(0.68, 0.7, s) * (1 - step(0.885, 0.905, s)) + step(0.935, 0.955, s) * (1 - step(1.15, 1.18, s)), bars = 1 - 0.8 * step(0.024, 0.012, Math.abs(t - 0.13));
		G.a[n] = across * bars * (1 - step(0.2, 0.86, t)) + 0.5 * step(0.4, 0.05, s) * step(0.7, 0, t) + 0.42 * step(1.42, 1.5, s) * (1 - step(1.78, 1.95, s));
	}
	return G;
}
/** One grey or white layer, as see-through as `a` says. */
function veil(F: Field, a: (n: number) => number): HTMLCanvasElement {
	const t = newCanvas(F.W, F.H), g = t.getContext('2d')!, im = g.createImageData(F.W, F.H), D = im.data; for (let n = 0; n < F.a.length; n++) { const v = a(n), o = n * 4; if (v > 0) D[o] = D[o + 1] = D[o + 2] = 255; D[o + 3] = 255 * Math.min(1, Math.abs(v)); } g.putImageData(im, 0, 0); return t;
}
/** What the plastic mirrors, how much of it lies under the type, and how much over everything. */
const coat = (w: number, h: number, seed: string) => keep(`coat|${w}|${h}|${seed}`, [], (): [Field, HTMLCanvasElement, HTMLCanvasElement] => {
	const G = sheen(w, h, seed), far = (n: number) => step(0.1, 1.5, ((n % G.W) / G.W) * 0.45 + (n / G.a.length) * 0.95);
	return [G, veil(G, (n) => G.a[n]! * 0.3), veil(G, (n) => { const d = far(n) * 0.13; return G.a[n]! * 0.13 + 0.05 - d; })];
}, ([G, a, b]) => G.a.length + dots([a, b]));
/** The edges of the holder: rolled at the rim and the slot, welded in a knurled seam, raised where the card is. */
function seams(w: number, h: number, q: number): HTMLCanvasElement {
	const F = field(w, h, q), sx = (w - SLOT.w) / 2; for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) {
		const u = i / q, v = j / q, e = inside(u - RIM, v - FLAP, w - RIM * 2, h - FLAP - RIM, R2), n = j * F.W + i; if (e > 4) { F.a[n] = 3.2; continue; }
		const d = inside(u, v, w, h, R1); if (d < 0) continue; const s = v < FLAP ? Math.max(0, -inside(u - sx, v - SLOT.y, SLOT.w, SLOT.h, SLOT.h / 2)) : 9, seam = v > FLAP - 9 ? Math.min(step(2.6, 3.4, d), step(1.6, 2.6, -e)) : 0;
		F.a[n] = root(1 - Math.pow(Math.max(0, 1 - d / 2.4), 2)) * 1.7 + step(-2.2, 1.6, e) * 1.5 + (s < 2 ? root(1 - (1 - s / 2) ** 2) - 1 : 0) * 1.3 - (seam ? seam * (0.55 + 0.16 * Math.sin((u + v) * 2.6) * Math.sin((u - v) * 2.6)) : 0);
	}
	return veil(F, (n) => { const i = n % F.W, l = i ? n - 1 : n, e = i < F.W - 1 ? n + 1 : n, o = n >= F.W ? n - F.W : n, b = n + F.W < F.a.length ? n + F.W : n, lit = ((F.a[e]! - F.a[l]!) * 0.5 + (F.a[b]! - F.a[o]!) * 0.62) * q * 0.5; return lit > 0 ? Math.min(0.85, lit * 0.7) : lit < -0.6 ? Math.min(0.5, (-lit - 0.6) * 0.5) : Math.max(-0.5, lit * 0.42); });
}
/** Scratches of a year on a coat, plain to see only where the window shines on them, and dust. */
function scratches(c: Ctx, x: number, y: number, w: number, h: number, G: Field, seed: string) {
	const r = rng(seed + ':worn'); c.save(); c.lineCap = 'round';
	for (let i = 0; i < 80; i++) { const u = r() * w, v = r() * h, A = between(r, -0.9, 0.5) + (r() < 0.3 ? 1.6 : 0), l = Math.pow(r(), 2.2) * 90 + 5, X = u + Math.cos(A) * l, Y = v + Math.sin(A) * l, bend = between(r, -4, 4), lit = G.a[Math.max(0, Math.min(G.H - 1, Math.round((v + Y) / 2 * G.q))) * G.W + Math.max(0, Math.min(G.W - 1, Math.round((u + X) / 2 * G.q)))]!; c.strokeStyle = `rgba(255,255,255,${0.07 + lit * between(r, 0.2, 0.7)})`; c.lineWidth = between(r, 0.22, 0.6); c.beginPath(); c.moveTo(x + u, y + v); c.quadraticCurveTo(x + (u + X) / 2 + bend, y + (v + Y) / 2 - bend, x + X, y + Y); c.stroke(); }
	for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,255,255,${between(r, 0.08, 0.4)})`; c.beginPath(); c.arc(x + r() * w, y + r() * h, between(r, 0.2, 0.6), 0, 6.29); c.fill(); } c.restore();
}

/* ---------- the card ---------- */

/** Code 39, so that it can really be read: nine bars and gaps to a letter, three of them wide. */
const SET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%*', WIDE = '52,289,97,352,49,304,112,37,292,100,265,73,328,25,280,88,13,268,76,28,259,67,322,19,274,82,7,262,70,22,385,193,448,145,400,208,133,388,196,168,162,138,42,148'.split(',').map(Number);
function bars(text: string): number[] {
	const out: number[] = []; for (const ch of `*${text}*`) { const v = WIDE[SET.indexOf(ch)]!; for (let i = 8; i >= 0; i--) out.push((v >> i) & 1 ? 2.5 : 1); out.push(1); } out.pop(); return out;
}

/** A contact chip: gold leaf, thin as a hair, cut into eight fields. */
function chip(c: Ctx, x: number, y: number, w: number, h: number, seed: string) {
	const q = Math.min(6, Math.max(3, scaleOf(c) * 1.8)), leaf = keep(`chip|${[q, w, h, seed].join('|')}`, [], () => {
		const r = rng(seed + ':chip'), a = w * 0.32, b = w * 0.68, see = mask(w, h, q, (g) => g.fill(round(0.5, 0.5, w - 1, h - 1, 5.5))), F = field(w, h, q), T = field(w, h, q), cut = mask(w, h, q, (g) => { g.lineWidth = 0.75; g.beginPath(); for (const t of [0.27, 0.5, 0.73]) { g.moveTo(0, h * t); g.lineTo(a, h * t); g.moveTo(b, h * t); g.lineTo(w, h * t); } g.moveTo(a, 0); g.lineTo(a, h * 0.2); g.moveTo(b, 0); g.lineTo(b, h * 0.2); g.moveTo(a, h); g.lineTo(a, h * 0.8); g.moveTo(b, h); g.lineTo(b, h * 0.8); g.stroke(); g.stroke(round(a, h * 0.2, b - a, h * 0.6, 4)); });
		hills(F, r, 26, 1.1); hills(F, r, 1.1, 0.022, 7); hills(T, r, 15, 0.7); hills(T, r, 5, 0.3); for (let i = 0; i < 7; i++) { const u = r() * w, v = r() * h, t = between(r, -0.4, 0.4), l = between(r, 5, 20); ridge(F, u, v, u + Math.cos(t) * l, v + Math.sin(t) * l, -0.05, 0.15); }
		const A = rgb('#cfa552'), B = rgb('#edd08d'), K = rgb('#4e3510'); for (let i = 0; i < F.a.length; i++) F.a[i] = F.a[i]! - cut.a[i]! * 0.16;
		return solid(F, see, (i, u, v) => blend(blend(A, B, Math.max(0, Math.min(1, 0.72 - (u + v) / (w + h) + T.a[i]! * 0.5))), K, cut.a[i]! * 0.8), { shine: 0.34, gloss: 20, fill: 0.5, mirror: 0.24, glint: '#fff3cf' });
	});
	c.save(); c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = 1.2 * scaleOf(c); c.shadowOffsetY = 0.35 * scaleOf(c); lay(c, leaf, x, y, w, h); c.restore();
}

/** The colours of the rainbow from violet at 0 to red at 1, and nothing beyond. */
const prism = (t: number): RGB => { const b = (m: number, s: number) => Math.exp(-(((t - m) / s) ** 2)); return [b(0.84, 0.2) + 0.45 * b(0.06, 0.13), b(0.54, 0.19), b(0.2, 0.17)]; };
/** A round of silver foil, pressed with lines so fine that they split the light. Like a disc held to a window it stays silver, but for the two wedges where its lines face the light. */
function seal(c: Ctx, x: number, y: number, R: number, mark: string, seed: string) {
	const S = R * 2.1, q = Math.min(6, Math.max(3, scaleOf(c) * 1.7)), N = Math.ceil(S * q), foil = keep(`seal|${[q, R, mark, seed].join('|')}`, [], () => {
		const t = newCanvas(N, N), g = t.getContext('2d')!, im = g.createImageData(N, N), D = im.data, r = rng(seed + ':seal'), F = field(S, S, q), turn = between(r, -0.35, 0.35), paint = (e: Ctx) => emblem(e, mark, S / 2, S / 2, R * 0.44, '#000', 'HM Sans'), pic = mask(S, S, q, paint), near = soften(mask(S, S, q, paint), R * 0.035); hills(F, r, R * 0.9, 0.7); hills(F, r, R * 0.3, 0.16); hills(F, r, R * 0.07, 0.05);
		for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
			const n = Math.min(F.H - 1, j) * F.W + Math.min(F.W - 1, i), X = (i / q - S / 2) / R, Y = (j / q - S / 2) / R, d = Math.hypot(X, Y), al = Math.max(0, Math.min(1, (1 - d) * R * q + 0.5)); if (al <= 0) continue;
			const e = pic.a[n]!, a = Math.atan2(Y, X), dent = F.a[n]!, rim = d > 0.83 ? 1 : 0, wave = rim ? 0 : 0.62 * Math.sin(a * 10 + d * 5.4) + 0.3 * Math.sin(a * 10 - d * 9);
			// Which way the lines run here, and how squarely they face the window and the lamp.
			const way = e > 0.5 ? 2.5 : a + wave, face = (to: number, w: number) => Math.exp(-((Math.sin(way - to - dent * 0.5) / w) ** 2)), order = e > 0.5 ? 0.5 + X * 0.55 - Y * 0.5 : d * 1.05 - 0.08 + 0.2 * Math.cos(way - 0.8), key = face(-2.25 + turn, 0.42), lamp = face(-0.55 + turn, 0.3) * 0.55, P = prism(order + dent * 0.25), P2 = prism(order * 0.9 + 0.28);
			const line = Math.min(Math.abs(d - 0.83), Math.abs(d - 0.965)) < 0.011 ? 1 : 0, edge = Math.max(0, near.a[n]! - 0.12) * Math.max(0, 0.88 - near.a[n]!) * 4 * (1 - e * 0.6), tick = rim && !line ? (Math.sin(a * 64) > 0.1 ? 0.07 : -0.05) : 0, grey = 0.6 + 0.15 * step(1, -1, X * 0.7 + Y * 0.8) + dent * 0.16 + (e > 0.5 ? 0.12 : 0) + tick - line * 0.16 - edge * 0.2 + 0.03 * Math.sin((e > 0.5 ? X * 0.8 + Y * 0.6 : d + wave * 0.1) * R * 5.5), o = (j * N + i) * 4, much = rim ? 0.45 : 0.52;
			for (let z = 0; z < 3; z++) D[o + z] = 255 * Math.max(0, Math.min(1, grey * (z === 2 ? 1.03 : 0.98) * (1 - 0.34 * key) + (P[z]! * key + P2[z]! * lamp) * much)); D[o + 3] = 255 * al;
		}
		g.putImageData(im, 0, 0); return t;
	});
	c.save(); c.shadowColor = 'rgba(0,0,0,0.38)'; c.shadowBlur = 1.3 * scaleOf(c); c.shadowOffsetY = 0.4 * scaleOf(c); lay(c, foil, x - S / 2, y - S / 2, N / q, N / q); c.restore();
}

/** Stands in for the photo: somebody who would not keep still while it was taken. */
function sitter(seed: string): HTMLCanvasElement {
	const w = 200, h = 248, q = 1.2, r = rng(seed + ':sitter'), W = w * q, H = Math.round(h * q), X = 100, Y = 109, t = newCanvas(W, H), c = t.getContext('2d')!, long = r() < 0.6, La = Y + (long ? between(r, 44, 70) : between(r, 10, 18)), Lb = La + between(r, -6, 6), wa = long ? 38 : 35.5, lid = long ? 61 : 56, part = r() < 0.5 ? -1 : 1, hair = rgb(['#2b221e', '#3a2a20', '#221f22', '#4a3626', '#6b6259'][Math.floor(r() * 5)]!), cloth = rgb(['#3a4450', '#45484a', '#3f4a40', '#4a3f45'][Math.floor(r() * 4)]!), skin = rgb(['#d3ab92', '#c99c80', '#a97a5d', '#ddbba6'][Math.floor(r() * 4)]!);
	const wall = c.createRadialGradient(W * 0.36, H * 0.26, 10, W * 0.5, H * 0.45, H * 0.8); wall.addColorStop(0, '#dfe7ec'); wall.addColorStop(0.55, '#b9c6cf'); wall.addColorStop(1, '#8796a3'); c.fillStyle = wall; c.fillRect(0, 0, W, H);
	const put2 = (pic: HTMLCanvasElement) => c.drawImage(pic, 0, 0, W, H), bump = (F: Field, x: number, y: number, rx: number, ry: number, z: number) => { for (let j = Math.max(0, Math.floor((y - ry * 3) * q)); j < Math.min(F.H, (y + ry * 3) * q); j++) for (let i = Math.max(0, Math.floor((x - rx * 3) * q)); i < Math.min(F.W, (x + rx * 3) * q); i++) { const u = (i / q - x) / rx, v = (j / q - y) / ry; F.a[j * F.W + i] = F.a[j * F.W + i]! + z * Math.exp(-(u * u + v * v)); } };
	const shoulders = new Path2D(`M-6 252C-4 212 10 198 42 189C64 183 74 175 78 160L122 160C126 175 136 183 158 189C190 198 204 212 206 252Z`), mane = new Path2D(), brow = new Path2D();
	// Hair: round the skull, then down both sides, with a parting.
	mane.moveTo(X - wa, La - 6); mane.bezierCurveTo(X - wa * 1.29, Y + (long ? 10 : -14), X - wa * 1.2, Y - lid + 3, X + part * 4, Y - lid); mane.bezierCurveTo(X + wa * 1.2, Y - lid + 1, X + wa * 1.29, Y + (long ? 10 : -14), X + wa, Lb - 6); mane.bezierCurveTo(X + wa - 3, Lb + 3, X + 24, Lb + 1, X + 26, Lb - 10); mane.lineTo(X + 31.5, Y - 4); mane.bezierCurveTo(X + 31, Y - 24, X + 20 + part * 6, Y - 34, X + part * 12, Y - 40); mane.bezierCurveTo(X - 20 + part * 6, Y - 34, X - 31, Y - 24, X - 31.5, Y - 4); mane.lineTo(X - 26, La - 10); mane.bezierCurveTo(X - 24, La + 1, X - wa + 3, La + 3, X - wa, La - 6); mane.closePath();
	brow.addPath(new Path2D(`M${X - 23} ${Y - 9}Q${X - 14} ${Y - 14} ${X - 6} ${Y - 9.5}L${X - 7} ${Y - 7.5}Q${X - 14} ${Y - 11} ${X - 23} ${Y - 9}Z`)); brow.addPath(new Path2D(`M${X + 23} ${Y - 9}Q${X + 14} ${Y - 14} ${X + 6} ${Y - 9.5}L${X + 7} ${Y - 7.5}Q${X + 14} ${Y - 11} ${X + 23} ${Y - 9}Z`));
	const dark = (p: (g: Ctx) => void, R: number) => soften(mask(w, h, q, p), R), cast = dark((g) => { g.translate(15, 9); g.fill(mane); g.fill(shoulders); g.beginPath(); g.ellipse(X, Y, 36, 47, 0, 0, 6.29); g.fill(); }, 9), im = c.getImageData(0, 0, W, H); for (let i = 0; i < cast.a.length; i++) { const v = 1 - cast.a[i]! * 0.42; im.data[i * 4] = im.data[i * 4]! * v; im.data[i * 4 + 1] = im.data[i * 4 + 1]! * v; im.data[i * 4 + 2] = im.data[i * 4 + 2]! * v; } c.putImageData(im, 0, 0);
	// Shoulders and collar stay sharp.
	const B = dark((g) => g.fill(shoulders), 11), weave = field(w, h, q); hills(weave, r, 18, 0.8); hills(weave, r, 1.6, 0.13); for (let i = 0; i < B.a.length; i++) B.a[i] = root(B.a[i]!) * 26 + weave.a[i]!; for (const s of [-1, 1]) { ridge(B, X + s * 23, 170, X + s * 5, 208, 2.6, 2.4, s * -3); ridge(B, X + s * 58, 194, X + s * 40, 250, 2.2, 5, s * 6); } ridge(B, X, 200, X + 2, 252, -2, 1.3);
	const throat = new Path2D(`M77 138L76 170Q87 184 100 198Q113 184 124 170L123 138Z`), N = dark((g) => g.fill(throat), 7); for (let i = 0; i < N.a.length; i++) N.a[i] = root(N.a[i]!) * 20; put2(solid(B, mask(w, h, q, (g) => g.fill(shoulders)), () => cloth, { shine: 0.05, gloss: 6, fill: 0.34 }));
	put2(solid(N, mask(w, h, q, (g) => g.fill(throat)), (_, __, v) => blend(skin, [58, 38, 32], 0.46 - 0.34 * step(150, 186, v)), { shine: 0.04, fill: 0.3 }));
	// The face, with the features that a smear leaves behind.
	const A = field(w, h, q), oval = field(w, h, q), tint = newCanvas(W, H), g = tint.getContext('2d')!;
	for (let j = 0; j < A.H; j++) for (let i = 0; i < A.W; i++) { const u = i / q - X, v = j / q - Y, rx = 34 * (1 - 0.24 * Math.pow(Math.max(0, v / 46), 1.7)), e = (u / rx) ** 2 + (v / 46) ** 2, o = j * A.W + i; oval.a[o] = Math.max(0, Math.min(1, (1 - Math.sqrt(e)) * 34 * q + 0.5)); A.a[o] = root(1 - e) * 31; }
	for (const s of [-1, 1]) { bump(A, X + s * 14, Y - 9, 11, 4, 2.4); bump(A, X + s * 14, Y - 1, 8, 5, -3.8); bump(A, X + s * 14, Y, 5.4, 3.2, 2); bump(A, X + s * 20, Y + 10, 9, 7, 2.6); bump(A, X + s * 5.6, Y + 17, 2.8, 2.8, 2); bump(A, X + s * 15, Y + 28, 5, 9, -1.6); }
	bump(A, X, Y + 5, 3.6, 13, 6.4); bump(A, X, Y + 16, 5, 4, 4.6); bump(A, X, Y + 23, 4.6, 2.4, -1.4); bump(A, X, Y + 26.8, 9, 2, 2.2); bump(A, X, Y + 29.4, 10, 0.9, -2.6); bump(A, X, Y + 32.4, 7.6, 2.4, 2.8); bump(A, X, Y + 41, 8, 5, 3.4);
	g.scale(q, q); g.fillStyle = `rgb(${skin.join()})`; g.fillRect(0, 0, w, h); for (const s of [-1, 1]) { const e = g.createRadialGradient(X + s * 14, Y, 2, X + s * 14, Y, 13); e.addColorStop(0, 'rgba(70,38,34,0.62)'); e.addColorStop(1, 'rgba(70,38,34,0)'); g.fillStyle = e; g.fillRect(X + s * 14 - 14, Y - 14, 28, 28); g.fillStyle = 'rgba(226,220,214,0.85)'; g.beginPath(); g.ellipse(X + s * 14, Y + 0.6, 5.8, 2.5, 0, 0, 6.29); g.fill(); g.fillStyle = '#1b1412'; g.beginPath(); g.arc(X + s * 14, Y + 0.3, 2.7, 0, 6.29); g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#241814'; g.beginPath(); g.moveTo(X + s * 14 - 6.6, Y + 1); g.quadraticCurveTo(X + s * 14, Y - 4.4, X + s * 14 + 6.6, Y + 1); g.stroke(); g.fillStyle = 'rgba(40,18,14,0.7)'; g.beginPath(); g.ellipse(X + s * 3, Y + 20, 1.9, 1.1, 0, 0, 6.29); g.fill(); }
	g.fillStyle = `rgba(${hair.join()},0.85)`; g.fill(brow); g.fillStyle = 'rgba(142,62,58,0.6)'; g.beginPath(); g.ellipse(X, Y + 29.4, 11, 4.4, 0, 0, 6.29); g.fill(); g.strokeStyle = 'rgba(52,18,18,0.85)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(X - 10.5, Y + 29); g.quadraticCurveTo(X, Y + 30.6, X + 10.5, Y + 29); g.stroke();
	const col = g.getImageData(0, 0, W, H).data, head = newCanvas(W, H), e2 = head.getContext('2d')!, Hf = dark((z) => z.fill(mane), 6), strand = field(w, h, q); hills(strand, r, 2.2, 1, 1); hills(strand, r, 7, 1.2); for (let j = 0; j < Hf.H; j++) for (let i = 0; i < Hf.W; i++) { const o = j * Hf.W + i; Hf.a[o] = root(Hf.a[o]!) * 17 + strand.a[Math.floor(j * 0.16) * Hf.W + i]! * 1.1; }
	e2.drawImage(solid(A, oval, (i) => [col[i * 4]!, col[i * 4 + 1]!, col[i * 4 + 2]!], { shine: 0.1, gloss: 9, fill: 0.36, hollow: 0.06, hollowR: 5 }), 0, 0); e2.drawImage(solid(Hf, mask(w, h, q, (z) => z.fill(mane)), () => hair, { shine: 0.2, gloss: 7, fill: 0.3, glint: '#b9a48f' }), 0, 0);
	// The head turned from one side to the other: it rests at both ends, and smears in between.
	const src = e2.getImageData(0, 0, W, H), S = src.data, all = c.getImageData(0, 0, W, H), D = all.data, wide = between(r, 10, 14), kern: [number, number, number][] = []; let sum = 0; for (let i = -10; i <= 10; i++) { const u = i / 10, v = 0.5 + 1.15 * Math.exp(-(((u + 0.76) / 0.2) ** 2)) + 0.75 * Math.exp(-(((u - 0.72) / 0.24) ** 2)); kern.push([Math.round(u * wide * q), Math.round(-u * u * 1.6 * q), v]); sum += v; }
	for (let j = Math.floor(36 * q); j < 184 * q; j++) for (let i = Math.floor(30 * q); i < 170 * q; i++) { let R = 0, G = 0, Bl = 0, al = 0; for (const [dx, dy, v] of kern) { const u = i - dx, z = j - dy; if (u < 0 || u >= W || z < 0 || z >= H) continue; const n = (z * W + u) * 4, m = S[n + 3]! * v; if (!m) continue; R += S[n]! * m; G += S[n + 1]! * m; Bl += S[n + 2]! * m; al += m; } if (!al) continue; const o = (j * W + i) * 4, m = Math.min(1, al / sum / 255); D[o] = D[o]! * (1 - m) + (R / al) * m; D[o + 1] = D[o + 1]! * (1 - m) + (G / al) * m; D[o + 2] = D[o + 2]! * (1 - m) + (Bl / al) * m; }
	for (let i = 0; i < D.length; i += 4) { const y = D[i]! * 0.3 + D[i + 1]! * 0.59 + D[i + 2]! * 0.11, n = (r() - 0.5) * 13; for (let e = 0; e < 3; e++) { const v = (y + (D[i + e]! - y) * 0.62) / 255; D[i + e] = 255 * (v + (v - 0.5) * v * (1 - v) * 1.5) + n + (e === 2 ? 4 : e ? 1 : -2); } }
	c.putImageData(all, 0, 0); return t;
}

export const badge: Style = {
	id: 'badge', name: 'ID badge', free: false, about: 'A staff pass in clear plastic on a lanyard, with a photo, a chip and a seal that shimmers.',
	fields: [['name', 'who it belongs to'], ['title', 'what they do'], ['from', 'the organisation, across the top'], ['department', 'the small line above the name'], ['id', 'the number under the bar code'], ['access', 'what the coloured strip says, or no'], ['date', 'when it runs out'], ['colour', 'red, blue, green, orange, violet, yellow or black', Object.keys(TONES)], ['emblem', 'the sign beside the organisation: an emblem, or one or two letters', 'emblem'], ['image', 'the photo', 'picture'], ['stamp', 'a word stamped across it, such as REVOKED']],
	sample: { fields: { name: 'Nora Vasek', title: 'Night Custodian', from: 'Marrow Lane Institute', department: 'Lower Stacks', id: 'MLI-0417', access: 'Level 4', date: '31 Oct 2026', colour: 'red', emblem: 'eye' }, body: 'Valid from 22:00 to 05:00 only. Wear it below ground at all times.\n\nDo not hold doors for colleagues, **even if they know your name**.\n\nIf found, do not return.' },
	make(H, m) {
		const [hot, deep] = tint(H, TONES, 'red'), pale = hot === TONES.yellow![0], name = f(H, 'name', 'Visitor'), role = f(H, 'title', f(H, 'role')), from = f(H, 'from', 'Staff pass'), dept = f(H, 'department'), access = f(H, 'access', 'Escort required'), date = f(H, 'date'), em = f(H, 'emblem', 'no'), st = up(f(H, 'stamp', 'no'));
		const code = f(H, 'id') || String(10000000 + (hash(H.seed + ':id') % 89999999)), clean = code.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^0-9A-Z. $/+%-]/g, '-'), mark = clean.length <= 18 ? clean : String(10000000 + (hash(clean) % 89999999)), scan = bars(mark), owned = has(f(H, 'from'));
		const PW = 130, PH = 161, plan = (W: number, s: number) => {
			const pad = RIM + 15, iw = W - pad * 2, side = iw - PW - 18, ew = has(em) ? 34 : 0, O = rows(m, up(from), 'HM Sans', iw - ew - 6, 16.5, { floor: 0.72, weight: 700, track: 0.07, lead: 1.22 }), N = rows(m, name, 'HM Sans', iw, 36, { floor: 0.6, weight: 700, lead: 1.06, track: -0.015 }), J = rows(m, role, 'HM Sans', iw, 17.5, { floor: 0.8, lead: 1.2 }), P = rows(m, up(dept), 'HM Sans', iw, 11.5, { floor: 0.9, weight: 700, track: 0.09, lead: 1.25 });
			const I = rows(m, code, 'HM Mono', side, 16, { floor: 0.72, lead: 1.2 }), E = rows(m, date, 'HM Sans', side, 16.5, { floor: 0.72, weight: 700, lead: 1.2 }), X = rows(m, access, 'HM Sans', iw - 74, 22, { floor: 0.62, weight: 700, lead: 1.12 }), L = look(H, { family: 'HM Sans', size: 15 * s, lead: 20 * s, color: '#23272d', para: 8 * s, hSize: 17 * s, hWeight: 700, sigFamily: 'HM Sign', sigSize: 32 * s, sigAlign: 'left', hi: '#ffe04d' }), fl = flow(m, body(H), L, iw, H.seed);
			const head = 54 + O.extra, py = FLAP + head + 17, info = 15 + I.size + I.extra + (date ? 37 + E.extra : 0) + 54, y1 = py + Math.max(PH, info), y2 = y1 + 17 + (dept ? 14 + P.extra : 0), y3 = y2 + N.size * 0.86 + N.extra, y4 = y3 + (role ? 25 + J.extra : 6), sy = y4 + 14, sh = has(access) ? 38 + X.extra : 0, by = sy + sh + (sh ? 15 : 0), foot = by + fl.h + (fl.h ? 14 : 0);
			return { W, pad, iw, ew, O, N, J, P, I, E, X, L, fl, head, py, y1, y3, sy, sh, by, foot, h: foot + 52 + RIM + 14 };
		};
		// Smaller type first, then a larger pass; no longer than twice its width while that can be done. Long names go straight to a large one.
		const sizes = ([[344, 1], [344, 0.95], [362, 0.92], [390, 0.88], [420, 0.84], [455, 0.8]] as [number, number][]).slice([name, role, from, dept, code, access, date].join('').length > 220 ? 4 : 0); let A = plan(...sizes[0]!); for (const at of sizes.slice(1)) { if (A.h <= A.W * 2) break; A = plan(...at); } if (A.h > 940) A = plan(500, 0.8);
		const { W, pad, iw, ew, O, N, J, P, I, E, X, L, fl, head, py, sy, sh, by, foot, h } = A, y0 = M + TOP, long = TOP + h > 1086;
		return { w: W + M * 2, h: TOP + h + M * 2, cuts: gaps({ top: y0 + by, f: fl }), ...(long ? { note: 'This is a lot of small print for one pass, so it is drawn longer than a real one.' } : {}), paint: (c, k) => {
			const r = rng(H.seed + ':badge'), x = M, y = y0, mid = M + W / 2, cw = W - RIM * 2, whole = round(x, y, W, h, R1), hole = round(mid - SLOT.w / 2, y + SLOT.y, SLOT.w, SLOT.h, SLOT.h / 2), film2 = new Path2D(), card = round(x + RIM, y + FLAP, cw, h - FLAP - RIM, R2); film2.addPath(whole); film2.addPath(hole);
			settle();
			// The lanyard and the hook. The hook goes down through the slot, so most of it is under the plastic.
			const dark = mix(deep, '#000000', 0.12), words = up(from).slice(0, 60), hx = mid - HW / 2 + 2, hy = y - HANG, cy = hy - 15; strap(c, mid + 3, cy + 8, 0.15, 52, cy + 26, dark, words, H.seed + 'b', 4); strap(c, mid - 3, cy + 8, -0.15, 52, cy + 26, mix(dark, '#ffffff', 0.05), words, H.seed + 'a', 4);
			const bar = keep(`clamp|${k}|${H.seed}`, [], () => clamp(k, 60, 18, H.seed)), steelPic = keep(`hook|${k}`, [], () => hook(k)), thrown = (a: number, blur: number, dx: number, dy: number, go: () => void) => { c.save(); if (!isFlat()) { const s = scaleOf(c); c.shadowColor = `rgba(0,0,0,${a})`; c.shadowBlur = blur * s; c.shadowOffsetX = dx * s; c.shadowOffsetY = dy * s; } go(); c.restore(); };
			thrown(0.5, 5, 2, 4.2, () => lay(c, steelPic, hx, hy, HW, HH)); thrown(0.55, 4, 1.4, 3, () => lay(c, bar, mid - 30, cy, 60, 18));
			const wall = new Path2D(); wall.addPath(whole); wall.addPath(round(x + 2.6, y + 2.6, W - 5.2, h - 5.2, R1 - 2.6)); under(c, film2, 0.21, 12, 2.6, 7.5); under(c, wall, 0.5, 3, 0.9, 2.2); under(c, card, 0.42, 9, 2, 5.5);
			c.save(); c.clip(film2, 'evenodd'); c.fillStyle = 'rgba(224,232,236,0.13)'; c.fillRect(x, y, W, h); const [G, shine, gloss] = coat(W, h, H.seed); c.save(); c.clip(card);
			const top = y + FLAP; c.fillStyle = '#e6e8e5'; c.fillRect(x, y, W, h);
			// Fine lines that a copier would lose.
			c.lineWidth = 0.45; for (let i = 0; i < 46; i++) { c.strokeStyle = rgba(i % 3 ? hot : deep, i % 2 ? 0.15 : 0.09); c.beginPath(); for (let u = 0; u <= W; u += 5) { const v = top + head + 6 + i * ((h - head - FLAP) / 45) + Math.sin(u * 0.021 + i * 0.42) * 15 + Math.sin(u * 0.057 - i * 0.3) * 6; if (u) c.lineTo(x + u, v); else c.moveTo(x, v); } c.stroke(); }
			const hg = c.createLinearGradient(x, top, x + W, top + head); hg.addColorStop(0, mix(deep, '#ffffff', 0.08)); hg.addColorStop(1, mix(deep, '#000000', 0.2)); c.save(); c.beginPath(); c.rect(x, top, W, head); c.clip(); c.fillStyle = hg; c.fillRect(x, top, W, head); c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 0.7; for (let i = 0; i < 15; i++) { c.beginPath(); c.arc(x + W * 0.86, top - 22, 16 + i * 13, 0, 6.29); c.stroke(); } c.fillStyle = hot; c.fillRect(x, top + head - 4, W, 4); c.restore();
			const px = x + pad, pyy = y + py; if (ew) emblem(c, em, px + 13, top + (head - 4) / 2, 13, '#ffffff', 'HM Sans'); put(c, O, px + ew, top + (head - 4 - O.extra) / 2 + O.size * 0.36, '#ffffff');
			// The photo, and the figures beside it.
			c.save(); c.beginPath(); c.rect(px, pyy, PW, PH); c.clip(); c.imageSmoothingQuality = 'high'; const pic = H.pic ?? keep(`sitter|${H.seed}`, [], () => sitter(H.seed)), z = Math.max(PW / pic.width, PH / pic.height); c.drawImage(pic, px + (PW - pic.width * z) / 2, pyy + (PH - pic.height * z) * 0.28, pic.width * z, pic.height * z); c.restore(); c.strokeStyle = 'rgba(20,24,30,0.35)'; c.lineWidth = 0.6; c.strokeRect(px, pyy, PW, PH);
			// Most of the glare goes under the type, so that the words stay dark.
			lay(c, shine, x, y, W, h);
			const sx = px + PW + 18, tag = (t: string, v: number) => line(c, t, sx, v, 'HM Sans', 10, '#525962', { weight: 700, track: 0.1 }); let at = pyy + 8; tag('ID', at); put(c, I, sx, at + 6 + I.size, '#1c2026'); at += 15 + I.size + I.extra; if (date) { at += 11; tag('VALID UNTIL', at); put(c, E, sx, at + 6 + E.size, '#1c2026'); }
			chip(c, px + iw - 50, y + A.y1 - 39, 50, 39, H.seed); seal(c, px + PW - 3, pyy + PH - 10, 25, has(em) ? em : from.trim()[0] ?? 'S', H.seed);
			// Who, and what they may open.
			if (dept) put(c, P, px, y + A.y1 + 25, mix(hot, '#000000', pale ? 0.45 : 0.12)); put(c, N, px - 1, y + A.y3, '#15181d', { up: true }); if (role) put(c, J, px, y + A.y3 + 24, '#3c434c');
			if (sh) { const g = c.createLinearGradient(x, 0, x + W, 0); g.addColorStop(0, hot); g.addColorStop(1, mix(hot, '#000000', 0.12)); c.fillStyle = g; c.fillRect(x, y + sy, W, sh); const on = pale ? '#1d1d1b' : '#ffffff'; line(c, 'ACCESS', px, y + sy + 23, 'HM Sans', 11.5, rgba(on, 0.88), { weight: 700, track: 0.12 }); put(c, X, px + 74, y + sy + 19 + X.size * 0.36, on); }
			paintFlow(c, fl, px, y + by, L);
			// The bar code and the line that nobody reads.
			const n = scan.reduce((a, b) => a + b, 0), u = Math.max(1, Math.floor(Math.min(owned ? 1.05 : 1.5, iw / n) * k)) / k, bw = Math.min(iw, n * Math.min(owned ? 1.05 : 1.5, iw / n)); let bx = Math.round(px * k) / k; c.fillStyle = '#14171b'; scan.forEach((v, i) => { if (i % 2 === 0) c.fillRect(bx, y + foot, v * u, 34); bx += v * u; }); { const T = up(code); c.font = font('HM Mono', 11); const tw = c.measureText(T).width + 11 * 0.12 * T.length; line(c, T, px, y + foot + 47, 'HM Mono', 11 * Math.min(1, iw / tw), '#2a2f36', { track: 0.12 }); }
			if (owned && iw - bw > 60) { const t = rows(m, `Property of ${from}`, 'HM Sans', iw - bw - 16, 10.5, { floor: 0.98, lead: 1.3 }); if (t.rows.length < 4) put(c, t, px + bw + 16, y + foot + 8, '#525962'); }
			if (has(st)) { const S = rows(m, st, 'HM Gothic', iw - PW + 6, 42, { floor: 0.4, track: 0.06 }), gap = S.size * 1.36, half = (S.rows.length - 1) / 2; S.rows.forEach((t, i) => stamp(c, t, px + PW + (iw - PW) / 2 + 2 + (i - half) * gap * 0.2, pyy + 96 + (i - half) * gap, S.size, -0.2, '#c0211c', r)); }
			c.restore();
			lay(c, gloss, x, y, W, h); const fine = Math.min(2.4, Math.max(1.2, k)); lay(c, keep(`seams|${W}|${h}|${fine}`, [], () => seams(W, h, fine)), x, y, W, h); scratches(c, x, y, W, h, G, H.seed); c.restore();
			// The cut edges, and the wall of the slot.
			const edge = c.createLinearGradient(x, y, x + W * 0.8, y + h); edge.addColorStop(0, 'rgba(255,255,255,0.9)'); edge.addColorStop(0.35, 'rgba(255,255,255,0.45)'); edge.addColorStop(0.7, 'rgba(255,255,255,0.16)'); edge.addColorStop(1, 'rgba(255,255,255,0.45)'); c.strokeStyle = edge; c.lineWidth = 0.8; c.stroke(round(x + 0.5, y + 0.5, W - 1, h - 1, R1 - 0.5)); c.strokeStyle = 'rgba(20,26,30,0.35)'; c.lineWidth = 0.5; c.stroke(whole);
			c.save(); c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 0.8; c.stroke(hole); c.clip(hole); c.translate(-0.7, -0.9); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.1; c.stroke(hole); c.restore();
			// The claw passes in front of the bar above the slot; the gate stays behind it.
			c.save(); c.beginPath(); c.rect(hx, y - 0.4, HW / 2 - 6, SLOT.y + 0.8); c.clip(); thrown(0.5, 4, 1.8, 2.6, () => lay(c, steelPic, hx, hy, HW, HH)); c.restore();
		} };
	},
};
