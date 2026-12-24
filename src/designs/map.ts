/** A treasure map: a coast, hills, woods and names drawn with a pen, on a folded sheet with burnt edges. */
import { body, f, gaps, hand, has, ink, look, M, zoom, type Handout, type Style } from '../kit';
import { newCanvas, path, rgb, sheet, type Pt } from '../paper';
import type { Block, Run } from '../parse';
import type { Cut } from '../pdf';
import { keep as kept } from '../keep';
import { field, hills, mask, soften, type Field } from '../relief';
import { between, rng, type Rng } from '../rng';
import { flow, letters, line, paintFlow, rows, font, type Ctx, type Flow, type Look } from '../text';

/* ---------- the pen ---------- */

/** A quill in someone's hand: `n` is how it shakes. */
interface Pen { c: Ctx; r: Rng; n: Float32Array }
const quill = (c: Ctx, seed: string): Pen => { const r = rng(seed); return { c, r, n: Float32Array.from({ length: 512 }, () => r() * 2 - 1) }; };
const drift = (n: Float32Array, t: number) => { const i = Math.floor(t), u = t - i, a = n[i & 511]!, b = n[(i + 1) & 511]!; return a + (b - a) * u * u * (3 - 2 * u); };
const lengths = (p: readonly Pt[]) => { const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1]! + Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1])); return at; };

/** Points close together along a smooth curve through `p`. */
function curve(p: readonly Pt[], step = 2.2, shut = false): Pt[] {
	const out: Pt[] = [], n = p.length, at = (i: number) => (shut ? p[((i % n) + n) % n]! : p[Math.max(0, Math.min(n - 1, i))]!);
	for (let i = 0; i < (shut ? n : n - 1); i++) {
		const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), m = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
		for (let j = 0; j < m; j++) { const t = j / m, q = (z: 0 | 1) => 0.5 * (2 * b[z] + (c[z] - a[z]) * t + (2 * a[z] - 5 * b[z] + 4 * c[z] - d[z]) * t * t + (3 * b[z] - a[z] - 3 * c[z] + d[z]) * t * t * t); out.push([q(0), q(1)]); }
	}
	out.push(shut ? out[0]! : p[n - 1]!);
	return out;
}
interface Nib { wob?: number; start?: number; end?: number; shade?: number }
/** Adds a stroke along close points to the path being drawn. It swells and thins with the slant of the nib, the hand, and at its ends. */
function stroke(P: Pen, p: readonly Pt[], w: number, o: Nib = {}) {
	const n = p.length, { c, r } = P; if (n < 2) return;
	const at = lengths(p), L = at[n - 1]!, s = r() * 512, q = r() * 512, wob = o.wob ?? 0.4, a = Math.min(9, L * 0.22), b = Math.min(15, L * 0.4), t0 = o.start ?? 0.5, t1 = o.end ?? 0.25, back: Pt[] = [];
	for (let i = 0; i < n; i++) {
		const A = p[Math.max(0, i - 1)]!, B = p[Math.min(n - 1, i + 1)]!, l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ux = (B[0] - A[0]) / l, uy = (B[1] - A[1]) / l, d = at[i]!, off = (drift(P.n, s + d / 21) + drift(P.n, q + d / 6.5) * 0.35) * wob;
		let h = (w / 2) * (0.72 + 0.46 * Math.abs(0.64 * ux + 0.77 * uy)) * (1 + drift(P.n, q + 99 + d / 24) * 0.3);
		if (o.shade) h *= 1 + o.shade * (uy * 0.6 - ux * 0.8);
		if (a > 0) h *= t0 + (1 - t0) * Math.min(1, d / a); if (b > 0) h *= t1 + (1 - t1) * Math.min(1, (L - d) / b);
		const x = p[i]![0] - uy * off, y = p[i]![1] + ux * off; back.push([x - uy * h, y + ux * h]);
		if (i) c.lineTo(x + uy * h, y - ux * h); else c.moveTo(x + uy * h, y - ux * h);
	}
	for (let i = n - 1; i >= 0; i--) c.lineTo(back[i]![0], back[i]![1]);
	c.closePath();
}
/** Adds one quick stroke that runs out of ink, as in shading. */
function tick({ c }: Pen, x0: number, y0: number, x1: number, y1: number, w: number, bend = 0) {
	const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l, h = w / 2, mx = x0 + (x1 - x0) * 0.42 + nx * bend, my = y0 + (y1 - y0) * 0.42 + ny * bend;
	c.moveTo(x0 - nx * h * 0.7, y0 - ny * h * 0.7); c.lineTo(mx - nx * h, my - ny * h); c.lineTo(x1, y1); c.lineTo(mx + nx * h, my + ny * h); c.lineTo(x0 + nx * h * 0.7, y0 + ny * h * 0.7); c.closePath();
}
const loop = (c: Ctx, p: readonly Pt[]) => { p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath(); };
/** Clears what is drawn inside a shape, so that near things hide far ones. */
function rub({ c }: Pen, p: readonly Pt[]) { c.save(); c.globalAlpha = 1; c.globalCompositeOperation = 'destination-out'; c.beginPath(); loop(c, p); c.fill(); c.restore(); }

/** Reads "M0 0 L5 5 C..." into lines of close points. */
function trace(d: string, step = 2): Pt[][] {
	const out: Pt[][] = []; let p: Pt[] = [];
	for (const m of d.matchAll(/([MLCZ])([^MLCZ]*)/g)) {
		const v = m[2]!.trim().split(/[\s,]+/).map(Number);
		if (m[1] === 'M') { p = [[v[0]!, v[1]!]]; out.push(p); continue; }
		if (m[1] === 'Z') { p.push(p[0]!); continue; }
		const w = m[1] === 'L' ? 2 : 6;
		for (let i = 0; i + w <= v.length; i += w) {
			const [x, y] = p[p.length - 1]!, ex = v[i + w - 2]!, ey = v[i + w - 1]!, n = Math.max(1, Math.ceil((Math.hypot(ex - x, ey - y) * (w === 2 ? 1 : 1.25)) / step));
			for (let j = 1; j <= n; j++) { const t = j / n, u = 1 - t; if (w === 2) p.push([x + (ex - x) * t, y + (ey - y) * t]); else p.push([u * u * u * x + 3 * u * u * t * v[i]! + 3 * u * t * t * v[i + 2]! + t * t * t * ex, u * u * u * y + 3 * u * u * t * v[i + 1]! + 3 * u * t * t * v[i + 3]! + t * t * t * ey]); }
		}
	}
	return out;
}
/** One part of a drawing: `rub` clears what lies behind it, `black` is filled with ink, a number is a pen that wide. */
type Part = readonly ['rub' | 'black' | number, string];
function sketch(P: Pen, parts: readonly Part[], x: number, y: number, s = 1, flip = 1, o: Nib = {}) {
	const { c } = P, put = (p: Pt[]): Pt[] => p.map((q) => [x + q[0] * s * flip, y + q[1] * s]);
	for (const [k, d] of parts) {
		const ls = trace(d, 1.9 / s).map(put); if (k === 'rub') { ls.forEach((l) => rub(P, l)); continue; }
		c.beginPath(); if (k === 'black') ls.forEach((l) => loop(c, l)); else for (const l of ls) stroke(P, l, k * Math.sqrt(s), { wob: 0.3, ...o }); c.fill();
	}
}

/* ---------- things on the land ---------- */

function mountain(P: Pen, x: number, y: number, w: number, h: number, fire = false) {
	const { c, r } = P, px = x + between(r, -0.09, 0.07) * w, top = y - h, j = (a: number) => between(r, -a, a);
	const side = (s: number): Pt[] => { const n = 5, end = w / 2 + (s > 0 ? x - px : px - x) + between(r, -0.02, 0.05) * w; return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, mid = i > 0 && i < n; return [px + s * (Math.pow(t, 1.22) * end + (mid ? j(0.035 * w) : 0)), top + t * h + (mid ? j(0.05 * h) : i ? between(r, -1, 2) : 0)] as Pt; }); };
	const A = side(-1), B = side(1), spine: Pt[] = [[px, top], [px + w * between(r, 0.03, 0.08), top + h * 0.2], [px - w * between(r, 0, 0.05), top + h * 0.42], [px + w * between(r, 0.03, 0.09), top + h * 0.63], [px + w * between(r, -0.04, 0.02), top + h * 0.86]];
	if (fire) for (const s of [A, B]) s[0] = [px + (s === A ? -1 : 1) * w * 0.09, top + h * 0.05];
	rub(P, [...A.slice().reverse(), ...B]); c.beginPath();
	stroke(P, curve(A), 1.15, { start: 0.8, end: 0.35, wob: 0.55 }); stroke(P, curve(B), 1.7, { start: 0.9, end: 0.4, wob: 0.55 });
	const ridge = curve(spine); stroke(P, ridge, 0.95, { start: 1, end: 0.15, wob: 0.5 });
	// The side away from the light: strokes that fall with the slope, crowded at the top.
	let d = h * 0.05;
	for (const [a, b] of ridge) { const t = (b - top) / h; if (b - top < d) continue; d += between(r, 1.9, 2.9) * (0.75 + t * 0.7); const len = Math.min(1 - t, 0.62) * between(r, 0.5, 1.02); tick(P, a + between(r, 0.2, 1.6), b + between(r, -0.4, 0.8), a + len * w * 0.47, b + len * h * 0.92, 0.92, between(r, -1.4, 0.4)); }
	for (let i = 0; i < 4; i++) { const t = between(r, 0.16, 0.72), k = A[Math.round(t * 5)]!, q = between(r, 0.1, 0.2); tick(P, k[0] + 2 + r() * 2, k[1] + 1, k[0] + 2 + w * q * 0.5, k[1] + h * q, 0.6, -0.5); }
	c.fill();
	if (fire) sketch(P, [[1.1, 'M-4.6 2 C-2 0 2 0 4.6 2'], [1, 'M-1 -3 C-6 -7 -1 -11 -5 -15 C-9 -20 -3 -25 1 -22'], [1, 'M2 -3 C7 -8 2 -12 6 -16 C10 -20 6 -26 2 -24'], [0.7, 'M0 -8 C-2 -12 3 -14 1 -18']], px, top + h * 0.05, Math.max(0.8, w / 62));
}
function hill(P: Pen, x: number, y: number, w: number, h: number) {
	const { c, r } = P, p = curve([[x - w / 2, y], [x - w * 0.33, y - h * 0.62], [x - w * between(r, 0.02, 0.1), y - h], [x + w * 0.25, y - h * 0.68], [x + w * 0.43, y - h * 0.16], [x + w * 0.52, y + 1]]), m = Math.round(w / 3.2);
	rub(P, p); c.beginPath(); stroke(P, p, 1.15, { start: 0.3, end: 0.3, shade: -0.25 });
	for (let i = 0; i < m; i++) { const t = 0.5 + (i / m) * 0.44, q = p[Math.min(p.length - 1, Math.round(t * p.length))]!, l = h * between(r, 0.22, 0.52) * (1.15 - Math.abs(t - 0.72) * 1.6); tick(P, q[0] - 0.6, q[1] + 1.2, q[0] + l * 0.24 - 0.6, q[1] + l + 1, 0.75, -0.6); }
	c.fill();
}
function tree(P: Pen, x: number, y: number, s: number) {
	const { c, r } = P, R = 5.4 * s, cy = y - 8.2 * s, m = Math.round(between(r, 5, 7.4)), a0 = r() * 6.28, p: Pt[] = [];
	for (let i = 0; i <= m * 5; i++) { const t = i / (m * 5), a = a0 + t * 6.283, q = R * (0.86 + 0.22 * Math.abs(Math.sin(t * m * Math.PI))); p.push([x + Math.cos(a) * q * 1.06, cy + Math.sin(a) * q * 0.96]); }
	rub(P, p); c.beginPath(); stroke(P, p, 0.85 * Math.sqrt(s), { wob: 0.25, start: 0.7, end: 0.6 });
	tick(P, x - 0.9 * s, cy + R * 0.95, x - 1.1 * s, y, 0.95); tick(P, x + 0.9 * s, cy + R * 0.95, x + 1.4 * s, y, 1.1);
	for (let i = 0; i < 5; i++) { const a = -0.35 + i * 0.4, q = R * between(r, 0.62, 0.8); tick(P, x + Math.cos(a) * q, cy + Math.sin(a) * q, x + Math.cos(a + 0.55) * q * 0.82, cy + Math.sin(a + 0.55) * q * 0.94, 0.8, 0.4); }
	for (let i = 0; i < 3; i++) tick(P, x + (1.5 + i * 0.4) * s, y + 0.2 + i * 0.9, x + (6 + r() * 3.5 - i) * s, y + i * 0.9, 0.62);
	c.fill();
}
function pine(P: Pen, x: number, y: number, s: number) {
	const { c, r } = P, h = between(r, 14, 18) * s, w = h * 0.27; rub(P, [[x, y - h], [x + w, y - 1.4 * s], [x - w, y - 1.4 * s]]); c.beginPath(); tick(P, x, y - h, x + between(r, -0.3, 0.3), y + 0.6, 0.9);
	for (let i = 0; i < 6; i++) { const t = (i + 0.7) / 6, u = y - h + t * (h - 1.5 * s), z = w * (0.22 + t * 0.85); tick(P, x, u - 1.6 * s, x - z * between(r, 0.85, 1.1), u + 0.7 * s, 0.75, 0.5); tick(P, x, u - 1.6 * s, x + z * between(r, 0.9, 1.15), u + 0.9 * s, 1.35, -0.5); }
	tick(P, x + 1, y + 0.6, x + 6.5 * s, y + 0.9, 0.6); c.fill();
}
const palm = (P: Pen, x: number, y: number, s: number, flip = 1) => sketch(P, [[1.7, 'M0 0 C0.4 -6 3.4 -12 2.4 -19'], [1.35, 'M2.4 -19 C-1.6 -24 -8 -23 -11.6 -16.4'], [1.25, 'M2.4 -19 C0 -26 -6 -28.6 -11 -26'], [1.35, 'M2.4 -19 C5 -27 12 -28 16 -22.6'], [1.3, 'M2.4 -19 C7 -23.4 13 -20.6 14 -13.6'], [1.2, 'M2.4 -19 C-1.6 -20 -5.6 -16 -6.4 -11.4'], [1.2, 'M2.4 -19 C5.6 -19 8.4 -15.4 8.6 -11'],
	[0.55, 'M-3.4 -22.4 L-4.4 -18.4 M-6.4 -22 L-8 -18.2 M-9 -20 L-11 -17.4 M7.6 -25.2 L8.6 -21.4 M10.8 -25 L12.4 -21 M9 -21.4 L9.4 -17.6 M11.4 -19.4 L11.6 -15.4 M-4 -26.6 L-5.4 -23.4 M-7.4 -27.2 L-9.4 -24.4'], [0.6, 'M2 0.4 L10 0.8 M1 1.8 L7 2']], x, y, s, flip);
const reeds = (P: Pen, x: number, y: number, s: number) => sketch(P, [[0.95, 'M0 0 C0 -4 -3 -8 -6.4 -9.4 M0 0 C-0.2 -5 -1 -10 -2.6 -13.6 M0.4 0 C0.6 -5 1.4 -9 3.4 -12.4 M0.8 0 C1.6 -4 4.4 -7 7.6 -7.6'], [1.9, 'M-2.4 -12.4 L-3 -15.8'], [0.65, `M-9 1.2 L${between(P.r, 6, 10).toFixed(1)} 1.2 M-5 3.4 L${between(P.r, 9, 14).toFixed(1)} 3.4`]], x, y, s, P.r() < 0.5 ? 1 : -1);
const grass = (P: Pen, x: number, y: number, s = 1) => { P.c.beginPath(); tick(P, x, y, x - 2.6 * s, y - 3.8 * s, 0.7); tick(P, x + 0.6, y, x + 0.3 * s, y - 5 * s, 0.75); tick(P, x + 1.2, y, x + 3.4 * s, y - 3.6 * s, 0.7); P.c.fill(); };

const ART: Record<string, readonly Part[]> = {
	cave: [['rub', 'M-25 0 C-25 -9 -20 -15 -15 -20 C-11 -28 -3 -30 3 -28 C10 -27 14 -20 18 -15 C23 -10 26 -6 27 0 Z'], [1.2, 'M-25 0 C-25 -9 -20 -15 -15 -20 C-11 -28 -3 -30 3 -28'], [1.6, 'M1 -28.4 C10 -28 14 -20 18 -15 C23 -10 26 -6 27 0.6'], ['black', 'M-8.4 0 C-9.4 -9 -6 -15.6 0.6 -15.6 C7.6 -15.6 10.4 -8 9.2 0 Z'], [0.7, 'M-14 -1 C-14 -6 -12 -9 -11 -13 M-18 -2 C-18 -6 -17 -9 -15 -12 M-9 -21 C-6 -23 -3 -23 -1 -22'], [0.7, 'M12.6 -2 L10.6 -13 M15 -1 L12.6 -15.4 M17.4 -0.6 L14.4 -16 M19.6 -0.4 L16.6 -14 M22 0 L19 -11.6 M8 -18.4 L5.4 -25 M10.6 -18 L8 -24.6 M12.6 -18.4 L10.4 -23 M24.4 0 L21.8 -8'], [0.6, 'M8 1.6 L31 1.8 M-4 3 L20 3.4']],
	church: [['rub', 'M-15 0 L-15 -20 L-9 -34 L-3 -20 L-3 -17 L16 -17 L21 -8 L21 0 Z'], [1.1, 'M-14 0.4 L-14 -20 M-4 -20 L-4 0'], [1.2, 'M-15.4 -19.6 L-9 -34 L-2.6 -19.6 L-15.4 -20'], [1, 'M-9 -34 L-9 -41 M-11.8 -38.2 L-6.2 -38.2'], [1.1, 'M-3.4 -16.6 L15.6 -16.6 L21 -8 L-4 -8'], [1.1, 'M20.4 -8 L20.4 0.4 L-14.4 0.4'], ['black', 'M-11 0 L-11 -5.4 C-11 -8 -7 -8 -7 -5.4 L-7 0 Z M-9.8 -12 L-9.8 -15.4 L-8.2 -15.4 L-8.2 -12 Z M1 -1.8 L1 -5 L2.8 -5 L2.8 -1.8 Z M7 -1.8 L7 -5 L8.8 -5 L8.8 -1.8 Z M13 -1.8 L13 -5 L14.8 -5 L14.8 -1.8 Z'], [0.55, 'M0 -16 L3 -8.6 M3 -16 L6 -8.6 M6 -16 L9.4 -8.6 M9 -16 L12.8 -8.6 M12 -16 L16.2 -8.6 M14.6 -15.6 L19 -8.8'], [0.6, 'M-5.4 -19 L-5.4 -1 M-6.8 -30 L-4.6 -21 M-7.6 -30.6 L-6.4 -21'], [0.6, 'M20 1.8 L32 2 M8 2.8 L25 3.2']],
	house: [['rub', 'M-9 0 L-9 -7 L-5 -13 L7 -13 L11 -7 L11 0 Z'], [1, 'M-9 0 L-9 -7 M-1 -7 L-1 0'], [1.1, 'M-10 -6 L-5 -13 L0 -6'], [1.05, 'M-5 -13 L6.6 -13 L11 -6.6 L-0.6 -6.6'], [1, 'M10.4 -6.4 L10.4 0.3 L-9.2 0.3'], ['black', 'M-6.4 0 L-6.4 -4.4 L-3.8 -4.4 L-3.8 0 Z M3.4 -1.4 L3.4 -4 L5.6 -4 L5.6 -1.4 Z'], [0.55, 'M-2 -12.4 L1.8 -7.2 M0.4 -12.4 L4 -7.2 M2.8 -12.4 L6.4 -7.2 M5 -12.4 L8.6 -7.2'], [0.55, 'M10 1.4 L18 1.6']],
	tower: [['rub', 'M-7 0 L-6 -27 L-7.4 -33 L7.4 -33 L6 -27 L7 0 Z'], [1.1, 'M-7 0 L-5.6 -26.6'], [1.6, 'M5.8 -26.6 L7.2 0.4'], [1.1, 'M-7.6 -26.6 L-7.6 -33 L-4.4 -33 L-4.4 -30 L-1.8 -30 L-1.8 -33 L1.6 -33 L1.6 -30 L4.2 -30 L4.2 -33 L7.6 -33 L7.6 -26.6 L-7.8 -26.6'], ['black', 'M-2.8 0 L-2.8 -5.6 C-2.8 -8.4 1.8 -8.4 1.8 -5.6 L1.8 0 Z M-1.4 -15 L-1.4 -20 L0.2 -20 L0.2 -15 Z'], [0.6, 'M5.4 -25 L6.2 -1.4 M4.2 -25.4 L4.8 -2 M3 -25.4 L3.4 -9'], [0.6, 'M-5 -8 L-3.4 -8 M-4.6 -13 L-2.8 -13 M-4.6 -22 L-2.6 -22'], [0.6, 'M7 1 L20 1.4 M4 2.6 L15 3 M-9 0.8 L-3 0.8']],
	light: [['rub', 'M-7 0 L-3.8 -29 L-3.2 -36 L3.2 -36 L3.8 -29 L7 0 Z'], [1.1, 'M-6.8 0 L-3.8 -28.4'], [1.6, 'M3.8 -28.4 L6.8 0.3'], [1.3, 'M-5.8 -28.6 L5.8 -28.6'], [1, 'M-3.2 -28.6 L-3.2 -34.6 M3.2 -28.6 L3.2 -34.6 M0 -29 L0 -34.4'], ['black', 'M-4.6 -34.4 C-3.6 -39.6 3.6 -39.6 4.6 -34.4 Z M-5.7 -10 L-4.9 -17.4 L4.9 -17.4 L5.7 -10 Z'], [0.8, 'M-8.4 -32.6 L-19 -36.8 M-8.6 -30.6 L-21 -30 M8.4 -32.6 L19 -36.8 M8.6 -30.6 L21 -30 M-7 -35.4 L-14 -43 M7 -35.4 L14 -43'], [0.55, 'M4 -27 L4.8 -18.6 M2.8 -27 L3.2 -18.6 M5.4 -9 L6 -1 M4 -9 L4.4 -1'], [1, 'M-12 1 C-10 -2 -8 -2 -6 0 M6 0 C9 -3 12 -2 14 1'], [0.6, 'M-14 2.6 L18 2.8']],
	castle: [['rub', 'M-24 0 L-24 -26 L-10 -26 L-9 -37 L9 -37 L10 -26 L24 -26 L24 0 Z'], [1.1, 'M-8 -17 L-8 -33 M8 -33 L8 -17'], [1.1, 'M-9.4 -32.6 L-9.4 -37.6 L-6 -37.6 L-6 -35 L-3 -35 L-3 -37.6 L3 -37.6 L3 -35 L6 -35 L6 -37.6 L9.4 -37.6 L9.4 -32.6 Z'], [1.1, 'M-23 0 L-23 -22 M-12 -22 L-12 0 M12 0 L12 -22 M23 -22 L23 0.4'], [1.1, 'M-24.6 -21.6 L-24.6 -26.4 L-21 -26.4 L-21 -24 L-19 -24 L-19 -26.4 L-16 -26.4 L-16 -24 L-14 -24 L-14 -26.4 L-10.6 -26.4 L-10.6 -21.6 Z M10.6 -21.6 L10.6 -26.4 L14 -26.4 L14 -24 L16 -24 L16 -26.4 L19 -26.4 L19 -24 L21 -24 L21 -26.4 L24.6 -26.4 L24.6 -21.6 Z'], [1, 'M-12 -15 L-8 -15 L-8 -17 L-4 -17 L-4 -15 L4 -15 L4 -17 L8 -17 L8 -15 L12 -15 M-23 0.3 L23 0.3'], ['black', 'M-4 0 L-4 -6.6 C-4 -11 4 -11 4 -6.6 L4 0 Z M-0.9 -22 L-0.9 -27 L0.9 -27 L0.9 -22 Z M-18.4 -11 L-18.4 -15.6 L-16.8 -15.6 L-16.8 -11 Z M16.8 -11 L16.8 -15.6 L18.4 -15.6 L18.4 -11 Z M0 -47 L8 -45 L0 -42.6 Z'], [0.9, 'M0 -37.6 L0 -47'], [0.6, 'M7 -32 L7 -18 M5.6 -32 L5.6 -18 M22 -21 L22 -1 M20.6 -21 L20.6 -1 M-13.2 -21 L-13.2 -1 M-14.6 -21 L-14.6 -8'], [0.6, 'M23 1.4 L38 1.8 M10 2.8 L30 3.2']],
	ruins: [['rub', 'M-20 0 L-20 -24 L-6 -26 L6 -14 L14 -15 L18 -8 L18 0 Z'], [1.1, 'M-18 0 L-17.6 -24 M-12.4 -25 L-12 0 M-3.6 0 L-3.4 -22 M1.6 -20 L2 0 M10.4 0 L10.6 -11 M15.8 -13 L16 0'], [1.1, 'M-20 -24 L-17 -26 L-14.8 -24.6 L-12.6 -27 L-10.6 -24.4 M-4.4 -21.4 L-2.6 -24 L-0.6 -21.4 L1.2 -22.8 L2.6 -19.6 M9.8 -10.4 L12 -13 L13.8 -11.6 L16.4 -14.4'], [1.1, 'M-20 0.3 L-10 0.3 M-5.6 0.3 L4 0.3 M8.4 0.3 L18.4 0.3'], [0.6, 'M-13.6 -23 L-13.4 -1 M-14.8 -23 L-14.8 -5 M0.6 -20 L0.8 -1 M-0.6 -20 L-0.4 -6 M14.6 -11 L14.8 -1 M13.4 -10 L13.4 -4'], [1, 'M-9.4 3 L-3.6 1.6 L-2.6 4.4 L-8.6 5.8 Z M5 4 L9 2.6 L10.4 5 L6.4 6.6 Z'], [0.6, 'M-11 1.6 L-7 1.8 M3 1.4 L8 1.6 M17 1.4 L27 1.8']],
	graves: [['rub', 'M-17 0 L-17 -11 L-9 -12 L-8 0 Z M-4 -3 L-4 -16 L6 -16 L6 -3 Z M9 1 L9 -9 L18 -9 L18 1 Z'], [1.1, 'M-16.4 0 L-16.4 -7 C-16.4 -12 -8.6 -12 -8.6 -7 L-8.6 0 Z'], [1.5, 'M1 -3 L1 -18 M-4 -13.4 L6 -13.4'], [1.1, 'M9.4 1 L9.8 -5.4 C10.4 -10 17.6 -9.4 17.6 -4.6 L17.4 1 Z'], [0.6, 'M-9.8 -8 L-9.8 -1 M-11 -9 L-11 -2 M16.4 -6 L16.2 0 M15.2 -7 L15 -1'], [0.65, 'M-15 -5.4 L-11.6 -5.4 M-14.6 -3.4 L-12 -3.4'], [0.6, 'M-9 1.2 L0 1.4 M2 -1.8 L9 -1.6 M17 2 L26 2.4'], [0.75, 'M-20 1 L-21.6 -3 M-19.4 1 L-19.2 -3.6 M4 0.6 L2.8 -2.6 M5 0.6 L5.6 -3 M20 3 L19.4 0 M21 3 L22.4 0']],
	skull: [['rub', 'M-16 -16 C-17 -37 17 -38 16 -16 C16 -10 11 -9 10.4 -5 L9 2 L-9 2 L-10.4 -5 C-11 -9 -16 -10 -16 -16 Z'], [1.25, 'M-9 2 L-10.4 -5 C-11 -9 -16 -10 -16 -16 C-17 -30 -9 -34 0 -34'], [1.7, 'M-1 -34 C9 -34 17 -29 16 -16 C16 -10 11 -9 10.4 -5 L9 2'], ['black', 'M-11 -15 C-11 -21.6 -3 -22 -2.8 -15.6 C-2.8 -10.6 -10.4 -9.6 -11 -15 Z M3 -15.6 C3 -22 11 -21.6 11 -15 C10.6 -9.6 3 -10.6 3 -15.6 Z M0 -11.6 L-2.4 -6.2 L0 -7.2 L2.4 -6.2 Z'], [0.8, 'M-8 -2.4 C-3 -1 3 -1 8.4 -2.4 M-5.4 -4 L-5 2 M-2.2 -3.4 L-2 2.4 M1 -3.4 L1.2 2.4 M4.4 -4 L4.4 2'], [0.65, 'M14.4 -22 L12.6 -10.4 M12.6 -25.6 L11.8 -20.6 M10 -29 L9.4 -23 M7.4 -31 L7 -24 M15 -17 L13.4 -10.6 M-13.4 -24 L-12.6 -18'], [0.6, 'M9 3 L27 3.4 M-12 3.6 L-4 3.6 M2 5 L20 5.2'], [1, 'M-20 3 C-17 -1 -13 -1 -10 2 M10 2.6 C13 -2 17 -1 20 3']],
	camp: [['rub', 'M-20 0 L-10 -17 L-2 0 Z M-4 3 L7 -15 L20 3 Z'], [1.2, 'M-19 0 L-9.4 -18 M-10.8 -18 L-1.6 0 M-19 0 L-2 0'], [1.3, 'M-4 3 L7.6 -16 M6.2 -16 L19 3 L-4 3'], ['black', 'M4 3 L7 -11 L10.6 3 Z M-12 0 L-10 -11 L-7.4 0 Z'], [0.6, 'M8.6 -11.6 L16.4 2 M9.2 -8.6 L14 2 M-8.8 -13 L-3.6 -1 M-8.8 -9 L-5.6 -1'], [0.6, 'M18 4 L29 4.4 M8 5.4 L24 5.8']],
	well: [['rub', 'M-9 0 L-9 -8 L-11 -18 L0 -25 L11 -18 L9 -8 L9 0 Z'], [1.1, 'M-9 -7 C-9 -11 9 -11 9 -7 C9 -3 -9 -3 -9 -7 Z'], [1.2, 'M-9 -7 L-8.4 0 C-6 3 6 3 8.4 0 L9 -7'], ['black', 'M-6.8 -7.2 C-6 -9.4 6 -9.4 6.8 -7.2 C6 -5 -6 -5 -6.8 -7.2 Z'], [1.1, 'M-8 -9 L-8 -18 M8 -9 L8 -18'], [1.2, 'M-12 -17 L0 -25 L12 -17 L-12 -17'], [0.8, 'M0 -17 L0 -8'], [0.6, 'M2 -23 L6 -17.6 M-1 -23.4 L2.6 -17.6 M4.6 -21.4 L9 -17.6 M7.4 -5 L7 -0.4 M5.8 -4.4 L5.4 0.6 M4 -4 L3.8 1'], [0.6, 'M8 2 L20 2.4 M-2 4 L13 4.2']],
	gallows: [[1.8, 'M-9 0 L-9 -31'], [1.6, 'M-11 -30 L10 -30'], [1.1, 'M-9 -21 L-1 -29.6'], [0.8, 'M7 -29.6 L7 -21.4 C3.6 -18 3.6 -13.6 7 -13.4 C10.4 -13.6 10.4 -18 7 -21.4'], [1.2, 'M-15 0.6 L14 0.6'], [0.6, 'M-7.6 -28 L-7.6 -1'], [0.6, 'M-8 2 L4 2.2 M-13 2.4 L-10 2.4']],
	post: [[1.8, 'M0 0 L0.4 -27'], ['rub', 'M-14 -25 L10 -26 L13 -23 L10 -20 L-14 -19 Z'], [1.1, 'M-13 -25 L10 -26 L13.4 -22.8 L10 -19.8 L-13 -19 Z'], [1, 'M12 -16.6 L-9 -17 L-12 -14.6 L-9 -12 L12 -11.8 Z'], [0.6, 'M-10 -22 L8 -22.8 M-7 -14.6 L9 -14.4'], [0.6, 'M2 0.8 L13 1.2 M-6 0.6 L-2 0.6']],
	bridge: [['rub', 'M-24 0 C-14 -20 14 -20 24 0 L12 2 C8 -6 -8 -6 -12 2 Z'], [1.3, 'M-24 0 C-14 -15 14 -15 24 0'], [1, 'M-25 -4 C-14 -20 14 -20 25 -4'], [1.2, 'M-12 2 C-8 -7.6 8 -7.6 12 2'], [0.6, 'M-18 -5 L-14 -1 M-10 -9.6 L-7.6 -5.4 M-3.4 -11 L-2.4 -6.6 M3.4 -11 L2.4 -6.6 M10 -9.6 L7.6 -5.4 M18 -5 L14 -1'], [0.7, 'M-20 5 C-10 3.4 10 6.4 22 4.6 M-12 8 C-4 6.8 6 9 15 7.8 M-8 4 L6 4']],
	stone: [['rub', 'M-4 0 L-4.4 -14 C-4 -18 1.6 -19 4 -16 L4.4 0 Z'], [1, 'M-3.8 0 L-4.2 -13 C-4 -17.4 0 -18.4 2 -17.2'], [1.4, 'M0.6 -18 C3.4 -17.6 4.2 -15 4.2 -12 L4.4 0.4'], [0.6, 'M3 -14 L3.2 -1 M1.8 -12 L2 -2'], [0.6, 'M4 0.6 L12 1 M1 1.8 L8 2 M-4 0.4 L4 0.4']],
	reef: [['rub', 'M-20 2 L-14 -10 L-7 2 Z M-3 4 L4 -14 L13 4 Z M15 0 L20 -7 L25 0 Z'], [1.2, 'M-20 2 C-18 -4 -16 -9 -13.6 -10 C-10 -9 -9 -3 -6.6 2'], [1.4, 'M-3 4 C-1 -5 1 -12 4 -14.4 C8 -13 10 -3 13 4'], [1, 'M15 0 C17 -5 18 -7 20 -7 C22 -7 23.6 -3 25 0'], [0.6, 'M-12.6 -8 L-9.4 1 M-13.6 -7 L-11.6 1 M5.4 -12 L10.6 3 M4.6 -9 L8.4 3 M4.4 -5 L6 3 M20.6 -5.6 L23 -0.6'], [0.75, 'M-24 4 C-19 2.6 -15 5 -10 3.6 M-6 6.4 C0 4.8 6 7.4 13 5.8 M12 2.4 C17 1 22 3.4 28 2 M-16 7.4 C-13 6.6 -10 8 -7 7.2'], [1, 'M-26 -8 L-22 -4 M-22 -8 L-26 -4 M17 -16 L21 -12 M21 -16 L17 -12']],
	cove: [[1.2, 'M0 -20 C-3 -20 -3 -15.4 0 -15.4 C3 -15.4 3 -20 0 -20'], [1.7, 'M0 -15.4 L0 2'], [1.4, 'M-6 -11.6 L6 -11.6'], [1.7, 'M-9.4 -5.4 C-9 0.6 -4 2.4 0 2.6 C4 2.4 9 0.6 9.4 -5.4'], ['black', 'M-9.8 -8.6 L-12.4 -3.4 L-6.8 -4.2 Z M9.8 -8.6 L12.4 -3.4 L6.8 -4.2 Z']],
	whirl: [[1.1, 'M22 2 C18 12 -16 14 -22 3 C-26 -8 8 -14 17 -4 C22 4 -8 10 -13 2 C-15 -5 6 -8 9 -2 C10 3 -5 4 -6 1 C-6 -2 1 -3 3 -1'], [0.8, 'M-28 0 C-26 -8 -14 -13 -2 -13 M28 4 C25 11 14 15 2 15'], [0.6, 'M-31 5 C-30 9 -25 13 -19 15 M31 -1 C29 -7 24 -10 18 -12']],
	tree: [['rub', 'M-20 -22 C-26 -40 -8 -46 2 -44 C18 -46 24 -34 18 -22 C16 -14 6 -15 4 -14 L6 0 L-6 0 L-4 -14 C-10 -13 -17 -15 -20 -22 Z'], [1.15, 'M-4 -15 C-9 -12 -16 -14 -17 -19 C-24 -21 -24 -30 -18 -32 C-19 -40 -10 -44 -5 -41 C-2 -48 10 -47 11 -41 C19 -42 23 -34 19 -30 C24 -26 21 -18 15 -18 C13 -13 7 -13 4.6 -15'], [1.4, 'M-3.6 -15 C-2.6 -8 -3.6 -3 -8 1 M4 -15 C3 -8 4.4 -3 9 1'], [0.8, 'M-1 -14 C-1 -8 -1 -4 -2 0 M1.8 -14 C1.6 -9 2 -5 3 0'], [0.7, 'M14 -34 C17 -32 17 -29 15 -26 M9 -38 C13 -36 14 -33 13 -30 M16 -24 C14 -21 11 -20 8 -20 M8 -31 C11 -28 11 -25 8 -23 M2 -36 C6 -34 7 -31 6 -28 M-3 -22 C0 -20 4 -20 7 -22 M-12 -24 C-9 -21 -6 -21 -3 -23 M12 -21 L16 -26 M10 -19.6 L17.6 -23'], [0.6, 'M9 1.6 L26 2 M3 3.2 L20 3.6 M-9 1.8 L-4 1.8']],
	wreck: [['rub', 'M-30 2 L-32 -9 L-20 -6 L6 -4 L24 -16 L30 -18 L26 2 Z'], [1.4, 'M-32 -9 C-30 -4 -27 0 -24 3'], [1.2, 'M-32 -9 C-22 -6 -8 -4 2 -5 L6 -9 L9 -5 L13 -12 L16 -9 L22 -17 L31 -19'], [1.5, 'M31 -19 C31 -10 28 -2 24 4'], [0.8, 'M-29 -4.6 C-18 -1.6 -4 0 8 -1.4 M14 -4 C20 -5 26 -7 30 -9 M-26 0 C-18 2 -8 2.6 0 2'], [1.6, 'M-8 -4.4 L0 -31'], [1.2, 'M-9.6 -24.6 L9 -19.4'], [0.9, 'M-8 -24 C-10 -18 -12 -14 -11.4 -10 C-8 -13 -6 -11 -4 -14 M0 -21.6 C1 -17 0 -14 1.6 -11 C4 -13 6 -12 7.6 -19.6'], [1.3, 'M14 -11 L20 -30 L23 -28'], [0.6, 'M0 -30 L30 -19 M0 -30 L-31 -9'], [0.6, 'M20 -3 L26 -13 M22.6 0 L29 -12 M16 -1 L20 -8 M10 1 L13 -4'], [0.95, 'M-38 4 C-33 1.6 -30 6 -25 4 C-20 2.2 -16 6.6 -11 4.6 C-6 2.8 -2 7 3 5 C8 3 12 7 17 4.8 C22 3 26 6.4 31 4 C34 2.6 36 4.8 39 3.8'], [0.7, 'M-30 8 C-24 6 -18 10 -12 8 M0 9 C6 7.2 12 10.6 18 8.8 M-16 11.6 C-11 10.4 -6 12.8 -1 11.6']],
	gate: [['rub', 'M-14 0 L-13 -26 L14 -27 L14 0 Z'], [1.2, 'M-13 0 L-12.4 -21 M-6.6 -20 L-6.8 0 M7 0 L6.8 -20 M12.8 -21 L13.4 0.4'], [1.3, 'M-16 -21 L16.4 -21.6 L15.4 -27 L-15 -26.4 Z'], [0.6, 'M-8 -19 L-8.2 -1 M-9.4 -19 L-9.4 -6 M11.6 -20 L11.8 -1 M10.4 -20 L10.4 -7 M8 -26 L9 -22.4 M10.6 -26 L11.6 -22.4 M13 -26 L14 -22.4'], [0.6, 'M13 1.6 L25 2 M-4 1 L5 1']],
	falls: [['rub', 'M-20 0 L-18 -26 L18 -28 L20 0 Z'], [1.3, 'M-18 -26 C-14 -28 -10 -25 -6 -27 M6 -27.4 C10 -25 14 -29 19 -27'], [1.1, 'M-6 -27 C-7 -18 -6 -8 -8 0 M6 -27.4 C7 -18 6 -9 8 0'], [0.7, 'M-3.6 -26 L-4.6 -3 M-1 -27 L-1.4 -5 M1.6 -26 L1.6 -2 M4 -27 L4.8 -5'], [0.7, 'M-9 -23 L-11 -4 M-12 -24 L-14.4 -9 M-15 -24 L-17 -14 M9 -24 L10.6 -2 M11.4 -24 L13.4 -6 M14 -25 L16 -10 M16.4 -25 L18 -14'], [0.9, 'M-13 2 C-10 -2 -7 -1 -5 1 C-3 -2 2 -2 4 1 C7 -2 11 -1 13 2'], [0.7, 'M-14 5 C-8 3.4 -2 6.4 4 4.8 M-5 8 C1 6.6 8 9.4 15 7.6']],
};

const SHIP: readonly Part[] = [
	['rub', 'M-37 -13 C-34 -6 -30 -1 -26 2 C-10 4.4 12 4.4 25 2 C30 -4 33 -12 34 -23 L35 -24 L23 -21 L22 -16 L11 -15 L9 -10 Z'],
	[1.5, 'M-37 -13 C-34 -6 -30 -1 -26 2 C-10 4.4 12 4.4 25 2 C30 -4 33 -12 34 -23'], [1.2, 'M-37 -13 C-28 -10.6 -14 -9 2 -9.6 L10 -10 L11 -15 L22 -16.6 L23 -21.6 L35.6 -24'],
	[0.9, 'M-35 -9.4 C-20 -5.4 8 -5 31.6 -9.6 M-32.6 -5.4 C-16 -2 10 -1.8 29 -4.6'], [1.1, 'M-37 -13 L-52 -20.6'], [0.7, 'M-52 -20.4 L-22 -44 M-46 -17.4 L-22 -34'],
	['black', 'M-20 -5.6 L-20 -7.6 L-17.4 -7.4 L-17.4 -5.4 Z M-10 -5 L-10 -7 L-7.4 -7 L-7.4 -5 Z M0 -5 L0 -7 L2.6 -7 L2.6 -5 Z M10 -5.6 L10 -7.6 L12.6 -7.8 L12.6 -5.8 Z M25 -14 L25 -17.4 L27 -17.8 L27 -14.4 Z M29 -15 L29 -18.4 L31 -18.8 L31 -15.4 Z'],
	[0.6, 'M20 -1 L30 -8 M23.6 0 L32 -7 M14 0.6 L22 -3 M-26 -1.4 L-20 1.6 M-20 -0.4 L-14 2.4 M27 -9.6 L33 -14 M24 -10 L32.6 -17.6 M12 -13 L21 -14.4'],
	[1.2, 'M-20 -11.6 L-21 -52 M3 -10.6 L3.6 -66 M24 -17.6 L25.6 -50'], [0.6, 'M3.6 -64 L22 -17 M3.6 -64 L-20 -12 M-21 -50 L-34 -12'],
	['rub', 'M-31 -44 C-26 -42 -16 -42 -11 -44 C-7 -36 -6 -28 -9 -22 C-15 -25 -27 -25 -33 -21 C-29 -28 -28 -36 -31 -44 Z M-9 -40 C-3 -38 10 -38 15 -40 C19.6 -32 20 -24 17 -17 C10 -20 -4 -20 -11 -16 C-6.6 -24 -6 -32 -9 -40 Z M-6 -60 C-2 -58.4 8 -58.4 12 -60 C15 -54 15.4 -48 13.6 -43 C8 -45 -2 -45 -8 -42.4 C-4.6 -48 -4 -54 -6 -60 Z M18 -45 C22 -44 29 -44 32.6 -45 C36 -39 36 -33 33.6 -27 C29 -29 21 -29 17 -26.4 C19.4 -33 20 -39 18 -45 Z'],
	[1.1, 'M-31 -44 C-26 -42 -16 -42 -11 -44 C-7 -36 -6 -28 -9 -22 C-15 -25 -27 -25 -33 -21 C-29 -28 -28 -36 -31 -44 Z M-9 -40 C-3 -38 10 -38 15 -40 C19.6 -32 20 -24 17 -17 C10 -20 -4 -20 -11 -16 C-6.6 -24 -6 -32 -9 -40 Z M-6 -60 C-2 -58.4 8 -58.4 12 -60 C15 -54 15.4 -48 13.6 -43 C8 -45 -2 -45 -8 -42.4 C-4.6 -48 -4 -54 -6 -60 Z M18 -45 C22 -44 29 -44 32.6 -45 C36 -39 36 -33 33.6 -27 C29 -29 21 -29 17 -26.4 C19.4 -33 20 -39 18 -45 Z'],
	[0.6, 'M-12.6 -42.6 C-9 -36 -8.4 -30 -10.4 -24 M-15 -42 C-11.6 -36 -11 -30 -12.6 -25 M-17.6 -41.8 C-14.6 -37 -14 -33 -14.8 -29 M13.4 -38.6 C17.4 -31 17.6 -25 15.6 -19.4 M10.8 -38 C14.6 -31 15 -26 13.2 -20.4 M8 -37.6 C11.4 -32 12 -28 11 -24 M10.4 -58.6 C13.2 -53 13.4 -49 12 -44.8 M8 -58 C10.8 -53 11 -49 9.8 -45.6 M31.2 -43.8 C34 -38 34 -33.6 32.4 -29 M29 -43.4 C31.6 -38 31.6 -34 30.2 -30'],
	['black', 'M3.6 -66 C9 -69 13 -64 19 -67 C15 -63 9 -62 3.6 -63 Z M-21 -52 C-17 -54.4 -13 -50.6 -9 -53 C-12 -49.6 -17 -49 -21 -50 Z M25.6 -50 C29 -52 33 -48.6 37 -50.6 C34 -47.4 29 -47 25.6 -48 Z'],
	[0.95, 'M-48 3 C-43 0.6 -40 5.6 -35 3 C-31 0.8 -28 5.6 -23 3.6 C-18 1.8 -14 6.4 -9 4.4 C-4 2.6 0 7 5 4.6 C10 2.6 13 6.8 18 4.2 C23 2 26 5.6 31 3 C35 1 39 5 44 2.6'], [0.7, 'M-40 8 C-35 6 -31 10 -26 7.8 M-14 9.4 C-8 7.4 -3 11.4 3 9 M14 9 C20 7 25 10.6 31 8 M-28 12 C-23 10.6 -19 13.4 -14 11.8'],
];
const SERPENT: readonly Part[] = [
	// The tail, two loops of the back, then the neck and the head.
	['rub', 'M58 4 C58 -10 62 -18 70 -22 L85 -24 L77 -33 L70 -42 L64 -26 C55 -20 50 -12 50 4 Z'], [1.3, 'M50 4 C50 -9 55 -20 64 -26'], [1.1, 'M58 4 C58 -7 62 -15 69 -20'], [1.1, 'M64 -26 C62 -32 64 -38 70 -42 C70 -37 72 -34 77 -33 C81 -32 84 -29 85 -24 C80 -26 74 -24 69 -20'], [0.6, 'M66 -28 L70 -38 M68 -26 L76 -31 M69 -23 L80 -27 M57.4 -1 L54.6 -1.4 M57.6 -4 L54.4 -5 M58.6 -7.4 L55.4 -9 M60 -10.8 L56.8 -12.8 M62 -14 L59 -16.6'],
	['rub', 'M8 4 C8 -26 42 -26 42 4 L33 4 C33 -13 17 -13 17 4 Z'], [1.5, 'M8 4 C8 -26 42 -26 42 4'], [1.1, 'M17 4 C17 -13 33 -13 33 4'], [0.75, 'M9.4 -5 L16.8 -1 M12 -11 L18.4 -5.6 M16.6 -15 L21 -8 M22.6 -17.8 L24.4 -9.2 M28.4 -17.6 L27.4 -8.8 M33.8 -15 L30.4 -6.6 M38 -10.6 L32.4 -3.6 M40.8 -5 L33.2 -0.6'], [0.6, 'M31.4 -16.2 L29.4 -10 M36 -12.8 L32.6 -8 M39.6 -7.8 L35 -4.4 M41.4 -2 L35.6 0 M41.6 1 L36 2.4'], [1, 'M12.6 -13 L10 -18.6 L17.6 -16.6 M19.6 -18 L19 -24 L25 -18.8 M27.4 -18.6 L30.4 -24 L33 -16.6 M35.4 -14 L40.4 -17 L39.6 -9'],
	['rub', 'M-36 4 C-36 -36 2 -36 2 4 L-8 4 C-8 -20 -26 -20 -26 4 Z'], [1.6, 'M-36 4 C-36 -36 2 -36 2 4'], [1.1, 'M-26 4 C-26 -20 -8 -20 -8 4'], [0.75, 'M-34.8 -7 L-26 -2 M-32.4 -14.6 L-24.6 -7.6 M-27.8 -20.4 L-22 -11.4 M-21.8 -24.6 L-18.6 -13.4 M-14.6 -25.6 L-15.4 -13.8 M-8 -23 L-12 -12 M-2.6 -17.6 L-9.6 -8.4 M0.6 -10 L-8.4 -3.6 M1.8 -3 L-8 0.6'], [0.6, 'M-11 -24.4 L-13 -17 M-5.2 -20.4 L-9 -14.4 M-1 -14 L-6.4 -9.4 M1.2 -6.6 L-5 -3 M1.6 0 L-4.4 2 M-0.2 -11 L-5 -7.4'], [1, 'M-31.4 -16.6 L-35.4 -22 L-27 -20.8 M-24.6 -23 L-26.6 -29.4 L-18.6 -25.4 M-15.6 -25.8 L-14 -32.4 L-8.6 -23.6 M-5.8 -21.4 L-0.4 -25.4 L-1.2 -16.4'],
	['rub', 'M-57 4 C-56 -12 -51 -22 -53 -32 C-55 -40 -62 -41 -66 -37 L-86 -33 L-88 -43 L-74 -50 L-62 -52 L-52 -61 L-36 -53 L-32 -41 L-42 -35 C-42 -26 -46 -14 -46 4 Z'],
	[1.6, 'M-46 4 C-46 -14 -41 -26 -43 -38 C-45.6 -49 -57 -55 -68 -51'], [1.2, 'M-57 4 C-56 -12 -51 -21 -53 -31 C-54.4 -37 -59 -39 -64 -37.6'],
	[1.3, 'M-68 -51 C-73 -50.6 -78 -46.6 -88.6 -45 C-91.6 -44 -91 -39.6 -88 -40 C-82 -40.4 -76 -41 -70 -42.6'], [1.2, 'M-70 -42.6 C-75 -38.6 -80 -36.4 -86.6 -34.4 C-88 -33 -86 -31 -83.6 -31.4 C-76 -32 -69 -34.4 -64 -37.6'],
	[0.7, 'M-84 -40.6 L-83 -37.6 M-80.6 -40.8 L-79.4 -38 M-77 -41.2 L-75.8 -38.8 M-83 -35 L-83.6 -37.4 M-78.6 -36.4 L-79.4 -39'], [0.9, 'M-79 -37.6 C-86 -36.6 -92 -39.4 -97 -35.6 M-93 -37.6 L-97.6 -39.4'],
	['black', 'M-73.6 -46.4 C-72 -49 -68.4 -48.4 -68 -46 C-70 -44.6 -72.6 -44.8 -73.6 -46.4 Z M-87 -43 L-85.4 -43.4 L-85.8 -42.2 Z'], [1.1, 'M-62 -52 C-60 -60 -52 -64 -45 -63 C-50 -59.6 -51 -56 -50.6 -51 C-46 -55.6 -40 -56 -35.6 -53 C-41 -51.4 -43 -47.6 -43.6 -43 C-39.6 -45.6 -35 -45 -32 -41.6 C-37 -41.4 -40 -39 -41.6 -35'], [0.7, 'M-58 -53 C-55 -58 -52 -60.6 -48 -62 M-50 -50 C-46 -53 -42 -54 -38 -53.2 M-43.6 -42 C-40 -43.6 -37 -43.4 -34 -42'],
	[0.75, 'M-55.6 -4 L-47 -3 M-54 -10.6 L-46 -9.6 M-52.4 -16.6 L-44.6 -16 M-51.6 -22.6 L-43.2 -22.6 M-52 -28.6 L-42.8 -29.4 M-54 -34 L-43.6 -36.4'], [0.6, 'M-46.8 -6.4 L-51 -7 M-46.2 -13 L-50 -13.4 M-44.4 -19.4 L-48.4 -19.6 M-43 -26 L-47.4 -26 M-43 -33 L-48 -32 M-45 -40 L-50 -37.4 M-49 -45.6 L-53 -42 M-46.6 -1 L-51.4 -1.4'],
	[1, 'M-70 4 C-65 1.6 -61 6 -56 4 M-47 4 C-43 2.4 -40 6 -35 4.4 M-27 4 C-22 2.2 -16 6 -9 4 M1 4 C4 2.4 6 5.6 9 4 M16 4 C22 2 28 6 34 4 M41 4 C44 2.6 48 5.4 51 4 M57 4 C62 2 66 6 72 3.6'], [0.7, 'M-64 8.6 C-56 6 -48 11 -40 8.4 M-30 8.6 C-22 6.4 -12 11 -3 8.6 M12 8.4 C20 6.2 30 10.6 38 8.2 M48 8.4 C54 6.6 60 10 66 8 M-50 12.6 C-44 11 -38 14 -32 12.4 M0 12.8 C7 11 14 14 21 12.4'],
];

/* ---------- the land ---------- */

const Q = 1 / 3; // points of the land's grid to a unit
type Box = readonly [x0: number, y0: number, x1: number, y1: number];
const hit = (a: Box, b: Box, pad = 0) => a[0] < b[2] + pad && a[2] > b[0] - pad && a[1] < b[3] + pad && a[3] > b[1] - pad;
interface Shape { p: Pt[]; shut: boolean }

/** The lines where `a` crosses `level`, with the higher side on the left. */
function contour(F: Field, a: Float32Array, level: number): Shape[] {
	const { W, H, q } = F, next = new Map<number, number>(), into = new Set<number>(), pt = new Map<number, Pt>(), out: Shape[] = [];
	const cut = (i: number, j: number, down: boolean) => { const n = j * W + i, id = n * 2 + (down ? 1 : 0); if (!pt.has(id)) { const v = a[n]! - level, t = v / (v - (a[down ? n + W : n + 1]! - level)); pt.set(id, down ? [i / q, (j + t) / q] : [(i + t) / q, j / q]); } return id; };
	// For each way the corners of a square can lie, the sides (top, right, bottom, left) where a line enters and leaves.
	const WAYS = ['', 'tl', 'rt', 'rl', 'br', 'trbl', 'bt', 'bl', 'lb', 'tb', 'rblt', 'rb', 'lr', 'tr', 'lt', ''];
	for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
		const n = j * W + i, way = WAYS[(a[n]! > level ? 1 : 0) | (a[n + 1]! > level ? 2 : 0) | (a[n + W + 1]! > level ? 4 : 0) | (a[n + W]! > level ? 8 : 0)]!, at = (s: string) => (s === 't' ? cut(i, j, false) : s === 'r' ? cut(i + 1, j, true) : s === 'b' ? cut(i, j + 1, false) : cut(i, j, true));
		for (let k = 0; k < way.length; k += 2) { const e = at(way[k + 1]!); next.set(at(way[k]!), e); into.add(e); }
	}
	const walk = (s: number, shut: boolean) => { const p: Pt[] = []; let e: number | undefined = s; while (e !== undefined) { p.push(pt.get(e)!); const z: number | undefined = next.get(e); next.delete(e); e = z === s ? undefined : z; } out.push({ p, shut }); };
	for (const s of [...next.keys()]) if (!into.has(s) && next.has(s)) walk(s, false);
	for (const s of [...next.keys()]) if (next.has(s)) walk(s, true);
	return out;
}
/** How far each point is from the shore, in units: more than zero on land. */
function shore(F: Field): Float32Array {
	const { W, H, q, a } = F, d = new Float32Array(W * H).fill(1e6), near: [number, number, number][] = [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.4142], [1, -1, 1.4142], [-2, -1, 2.2361], [2, -1, 2.2361], [-1, -2, 2.2361], [1, -2, 2.2361]];
	for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
		const n = j * W + i, v = a[n]!, to = (m: number, ok: boolean) => (ok && a[m]! > 0 !== v > 0 ? Math.max(1e-3, v / (v - a[m]!)) : 9), x = Math.min(to(n - 1, i > 0), to(n + 1, i < W - 1)), y = Math.min(to(n - W, j > 0), to(n + W, j < H - 1));
		if (x < 9 || y < 9) d[n] = 1 / Math.hypot(1 / x, 1 / y);
	}
	for (const s of [1, -1]) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const i = s > 0 ? x : W - 1 - x, j = s > 0 ? y : H - 1 - y, n = j * W + i; let m = d[n]!;
		for (const [u, v, z] of near) { const X = i + u * s, Y = j + v * s; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const e = d[Y * W + X]! + z; if (e < m) m = e; }
		d[n] = m;
	}
	for (let n = 0; n < d.length; n++) d[n] = (d[n]! / q) * (a[n]! > 0 ? 1 : -1);
	return d;
}
const calm = (p: Pt[], shut: boolean, times = 2): Pt[] => { let s = p; for (let k = 0; k < times; k++) { const n = s.length, o = s; s = o.map((b, i) => { if (!shut && (i === 0 || i === n - 1)) return b; const a = o[(i + n - 1) % n]!, c = o[(i + 1) % n]!; return [(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4]; }); } return s; };

interface Land { F: Field; D: Float32Array; B: Float32Array; w: number; h: number }
const near = (L: Land, a: Float32Array, x: number, y: number) => a[Math.max(0, Math.min(L.F.H - 1, Math.round(y * Q))) * L.F.W + Math.max(0, Math.min(L.F.W - 1, Math.round(x * Q)))]!;
/** Raises land out of noise in a box `w` by `h`, as far from the corners in `shun` as it can. `side` is where a coast lies: 1 to the right, -1 to the left. */
const raise = (w: number, h: number, kind: string, side: number, shun: readonly Box[], seed: string) => kept(`land ${w} ${h} ${kind} ${side} ${shun.join()} ${seed}`, [], () => rise(w, h, kind, side, shun, seed), (L) => L.D.length * 3);
function rise(w: number, h: number, kind: string, side: number, shun: readonly Box[], seed: string): Land {
	const F = field(w, h, Q), r = rng(seed + ':land'), { W, H, a } = F, main = kind === 'coast', many = kind === 'islands', open = field(w, h, Q), U = field(w, h, Q), V = field(w, h, Q), away = (b: Box, x: number, y: number) => Math.hypot(Math.max(0, b[0] - x, x - b[2]), Math.max(0, b[1] - y, y - b[3]));
	hills(F, r, 150, main ? 0.7 : 0.85); hills(F, r, 66, 0.62); hills(F, r, 30, 0.36); hills(F, r, 13, 0.14); for (const Z of [U, V]) { hills(Z, r, 170, 74); hills(Z, r, 58, 30); }
	// Room for land, with soft bounds. Where nothing is in the way the land may come close to the frame.
	let cx = 0, cy = 0, sum = 0; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = i / Q, y = j / Q; if (!shun.some((b) => away(b, x, y) < 6)) { open.a[j * W + i] = 1; cx += x; cy += y; sum++; } }
	cx /= sum || 1; cy /= sum || 1; soften(open, 40);
	const turn = between(r, -0.35, 0.35), slant = between(r, 0.3, 0.66), n4 = [[-0.29, -0.2], [0.29, -0.2], [-0.25, 0.27], [0.27, 0.25]].map(([u, v]) => [w / 2 + (u! + between(r, -0.05, 0.05)) * w, h / 2 + (v! + between(r, -0.05, 0.05)) * h, between(r, 0.2, 0.27) * w, between(r, 0.2, 0.28) * h] as const);
	for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
		// The noise pushes every point about before the shape is measured, so no side stays straight.
		const n = j * W + i, X = i / Q, Y = j / Q, x = X + U.a[n]!, y = Y + V.a[n]!; let v: number;
		if (main) v = ((side > 0 ? x / w : 1 - x / w) - 0.5 + slant * (y / h - 0.5)) * 5;
		else if (many) { let one = 9, two = 9; for (const [u, z, rx, ry] of n4) { const d = Math.hypot((x - u) / rx, (y - z) / ry); if (d < one) { two = one; one = d; } else if (d < two) two = d; } v = Math.min((1 - one) * 1.7, (two - one) * 2.6 - 1.05); }
		else { const u = (x - cx) / (w * 0.5), z = (y - cy) / (h * 0.5); v = (1 - Math.hypot(u + z * turn, z - u * turn * 0.4)) * 1.9; }
		const e = main ? 99 : Math.min(X, Y, w - X, h - Y); v += a[n]! * (many ? 0.7 : 1) + (Math.min(1, open.a[n]! * 1.25) - 1) * 2 - (e < 40 ? ((40 - e) / 40) ** 2 * 3 : 0);
		for (const b of shun) { const d = away(b, X + U.a[n]! * 0.4, Y + V.a[n]! * 0.4); if (d < 26) v -= ((26 - d) / 26) ** 2 * 3; }
		a[n] = v;
	}
	// The sea rises until the right share of the sheet is land.
	const all = Float32Array.from(a).sort(), sea = all[Math.floor(all.length * (main ? 0.5 : many ? 0.66 : 0.6))]!; for (let n = 0; n < a.length; n++) a[n] = a[n]! - sea;
	// Lakes are filled, and specks of land sink.
	const seen = new Int32Array(W * H), size: number[] = [0]; let id = 0;
	for (let s = 0; s < a.length; s++) {
		if (seen[s]) continue; const dry = a[s]! > 0, st = [s]; let count = 0, open = false; seen[s] = ++id;
		while (st.length) { const n = st.pop()!, i = n % W, j = (n - i) / W; count++; if (i === 0 || j === 0 || i === W - 1 || j === H - 1) open = true; for (const m of [i ? n - 1 : -1, i < W - 1 ? n + 1 : -1, j ? n - W : -1, j < H - 1 ? n + W : -1]) if (m >= 0 && !seen[m] && a[m]! > 0 === dry) { seen[m] = id; st.push(m); } }
		size[id] = dry ? (count < 40 ? -1 : 0) : open ? 0 : 1;
	}
	for (let n = 0; n < a.length; n++) { const z = size[seen[n]!]!; if (z > 0) a[n] = 0.15; else if (z < 0) a[n] = -0.15; }
	const blur: Field = { ...F, a: Float32Array.from(a, (v) => (v > 0 ? 1 : 0)) }; soften(blur, 20);
	return { F, D: shore(F), B: blur.a, w, h };
}

/* ---------- the places ---------- */

type Where = 'bay' | 'cape' | 'shore' | 'high' | 'land' | 'near' | 'sea';
/** What a place can be: the words for it, where it belongs, and the room its drawing takes left, up, right and down of its foot. */
const KINDS: [name: string, words: string, at: Where, box: readonly [number, number, number, number]][] = [
	['x', 'x|treasure|hoard', 'land', [13, 12, 13, 12]],
	['cove', 'cove|bay|harbou?r|port|haven|landing|anchorage|quay|docks?|inlet|jetty|pier|firth|bight', 'bay', [13, 21, 13, 4]],
	['head', 'point|cape|head|headland|ness|cliffs?|bluffs?', 'cape', [7, 7, 7, 7]],
	['beach', 'beach|sands?|strand|shore|dunes?|spit|shingle', 'shore', [20, 28, 22, 6]],
	['volcano', 'volcano|crater|caldera', 'high', [32, 74, 32, 3]],
	['mountain', 'mountains?|mount|mt|peaks?|tooth|teeth|summit|crags?|fang|horn|ridge|range|spire|needle|pinnacle', 'high', [50, 54, 50, 3]],
	['hill', 'hills?|tor|downs?|mound|knoll|rise|fells?|barrows?|heights', 'land', [36, 24, 36, 3]],
	['forest', 'forest|woods?|grove|trees|jungle|thicket|copse|weald|orchard', 'land', [44, 36, 46, 4]],
	['tree', 'tree|oak|elm|ash|yew|willow|pine|palm', 'land', [22, 46, 25, 4]],
	['swamp', 'swamps?|marsh|marshes|bogs?|fens?|mire|moor|morass|slough', 'land', [38, 26, 40, 7]],
	['river', 'river|stream|brook|creek|beck|ford|rapids', 'land', [5, 5, 5, 5]],
	['lake', 'lake|pool|pond|mere|tarn|lagoon|loch|springs?', 'land', [30, 13, 30, 12]],
	['falls', 'falls|waterfalls?|cascade|cataract', 'land', [19, 29, 20, 9]],
	['cave', 'caves?|caverns?|grotto|den|lair|hollow|mines?|tunnel|pit|burrow', 'land', [26, 30, 31, 4]],
	['village', 'village|town|city|hamlet|settlement|farm|inn|tavern|huts?|cabin|houses?|mill|market', 'land', [26, 27, 30, 6]],
	['light', 'lighthouse|light|beacon|lamp', 'cape', [21, 44, 21, 3]],
	['tower', 'tower|watchtower|keep|turret', 'land', [10, 34, 20, 4]],
	['castle', 'castle|fort|fortress|stronghold|palace|citadel|stockade', 'land', [26, 48, 38, 4]],
	['church', 'church|chapel|abbey|monastery|temple|shrine|priory', 'land', [16, 42, 32, 4]],
	['ruins', 'ruins?|walls?|remains', 'land', [21, 28, 27, 7]],
	['stones', 'stones?|circle|henge|pillars?|monolith|statue|idol|altar|obelisk|cairn|sisters', 'land', [32, 28, 40, 9]],
	['graves', 'graves?|graveyard|cemetery|tombs?|crypt|burial', 'land', [22, 19, 27, 4]],
	['skull', 'skull|bones', 'land', [21, 35, 27, 6]],
	['camp', 'camp|tents?|encampment|outpost', 'land', [20, 19, 29, 6]],
	['well', 'well|fountain', 'land', [12, 26, 20, 5]],
	['gallows', 'gallows|gibbet|noose', 'land', [15, 32, 14, 3]],
	['post', 'cross|crossroads?|signpost|fork|junction|milestone', 'land', [14, 27, 14, 2]],
	['bridge', 'bridge|crossing|causeway', 'land', [26, 18, 26, 9]],
	['gate', 'gate|door|arch|portal', 'land', [17, 28, 25, 3]],
	['wreck', 'wrecks?|shipwreck|hulk', 'near', [38, 32, 39, 12]],
	['reef', 'reefs?|rocks?|shoals?|shallows|skerries|skerry', 'near', [27, 17, 29, 8]],
	['islet', 'isle|island|islet|key|cay|atoll|isles|islands', 'sea', [32, 34, 32, 16]],
	['whirl', 'whirlpool|maelstrom|vortex', 'sea', [32, 14, 32, 16]],
	['beast', 'monsters?|serpents?|kraken|beasts?|leviathan|dragons?', 'sea', [70, 45, 62, 10]],
	['ship', 'ship|boat|vessel|fleet', 'sea', [43, 56, 37, 11]],
	['sea', 'sea|ocean|strait|channel|deeps?|waters?|currents?|gulf|sound|passage|narrows', 'sea', [2, 2, 2, 2]],
	['field', 'fields?|meadows?|plains?|heath|steppe|desert|wastes?|valley|vale|dale|pass|gorge|canyon|glen', 'land', [22, 9, 22, 3]],
	['dot', 'place|spot|mark', 'land', [4, 4, 4, 4]],
];
const KIND = new Map(KINDS.map((k) => [k[0], k])), WORDS = KINDS.map(([n, w]) => [n, new RegExp(`^(?:${n}|${w})$`)] as const);
const bare = (s: string) => s.replace(/[*_~=|]/g, '').trim().toLowerCase();
const kindOf = (word: string) => WORDS.find(([, re]) => re.test(word))?.[0];
/** What a name says about its place: the last word that means something, before any "of" or "by". */
function guess(name: string): string | undefined {
	const s = bare(name); if (/\bskull\b/.test(s)) return 'skull';
	for (const part of s.split(/\s+(?:of|on|at|by|in|near|under|below|above|beneath|where|that|from|for|to)\s+/)) for (const w of part.split(/[^\p{L}]+/u).reverse()) { const k = w.length > 1 ? kindOf(w) : undefined; if (k) return k; }
	return undefined;
}

interface Place { kind: string; at: Where; box: readonly [number, number, number, number]; name: Run[]; more: Run[] }
const SPLIT = '\u2063';
const even = (s: string) => ['**', '~~', '==', '||', '__', '('].every((m) => (m === '(' ? s.split('(').length === s.split(')').length : (s.split(m).length - 1) % 2 === 0));
/** Reads the lines of a list as places; all other text is kept as the note. */
function read(H: Handout): { list: Place[]; rest: Block[] } {
	const kinds: string[] = [], LI = /^(\s*(?:[-*+]|\d+[.)])\s+)(.*\S)\s*$/, src = H.body.replace(/%%[\s\S]*?%%/g, '').split('\n'); let lines: string[] = [];
	const take = (t: string): string => {
		let name = t, kind: string | undefined, more = '', m: RegExpExecArray | null;
		if ((m = /^\[([ xX])\]\s+(.+)$/.exec(name))) { name = m[2]!; if (m[1] !== ' ') kind = 'x'; }
		if ((m = /^([^:]{1,30}):\s+(\S.*)$/.exec(name)) && even(m[1]!)) { const k = kindOf(bare(m[1]!)); if (k) { kind ??= k; name = m[2]!; } }
		if ((m = /^(.*\S)\s*\(([^()]{1,30})\)(\s*:\s+(\S.*))?$/.exec(name))) { const k = kindOf(bare(m[2]!)); if (k) { kind = kind === 'x' ? 'x' : k; name = m[1]!; more = m[4] ?? ''; } }
		if (!more && (m = /^(\S[^:]*?)\s*(?::|\s[\u2013\u2014-])\s+(\S.*)$/.exec(name)) && even(m[1]!)) { name = m[1]!; more = m[2]!; }
		if (more && !kind) { const k = kindOf(bare(more)); if (k) { kind = k; more = ''; } } // "Crookback: mountains" is the same as "Crookback (mountains)"
		kinds.push(kind ?? guess(name) ?? guess(more) ?? 'dot'); return more ? name + SPLIT + more : name;
	};
	// Short lines that name places count as a list even without dashes.
	let para: string[] = []; const flush = () => { const known = (s: string) => /^\s*x\s*:/i.test(s) || /\([^()]+\)\s*$/.test(s) || !!guess(s); if (para.length > 1 && para.every((s) => s.trim().length < 46 && !/[.,;!?]$/.test(s.trim())) && para.filter(known).length * 2 > para.length) lines = lines.concat(para.map((s) => '- ' + take(s.trim())), ''); else lines = lines.concat(para); para = []; };
	for (const l of src) { const m = LI.exec(l); if (m) { flush(); lines.push(m[1]! + take(m[2]!)); } else if (!l.trim() || /^\s*(#|--|\u2014|\u2013|>|\*{3})/.test(l)) { flush(); lines.push(l); } else para.push(l); }
	flush();
	const all = body({ ...H, body: lines.join('\n') }), list: Place[] = [], rest: Block[] = [];
	for (const b of all) {
		if (b.k !== 'li') { rest.push(b); continue; }
		const kind = kinds[list.length] ?? 'dot', K = KIND.get(kind)!, name: Run[] = [], more: Run[] = []; let after = false;
		for (const q of b.runs) { const [x, y] = q.t.split(SPLIT); if (x) (after ? more : name).push({ ...q, t: x }); if (y !== undefined) { after = true; if (y) more.push({ ...q, t: y }); } }
		if (b.mark && b.mark !== '\u2022') name.unshift({ t: b.mark + '\u00a0' });
		list.push({ kind, at: K[2], box: K[3], name, more });
	}
	// The last place is the treasure, unless another one is marked.
	const last = list[list.length - 1], X = KIND.get('x')!; if (last && !list.some((p) => p.kind === 'x')) { last.kind = 'x'; last.at = X[2]; last.box = X[3]; }
	return { list, rest };
}

/** A name as it is written: its lines, and how wide they really are. */
interface Tag { f: Flow; g: Flow | null; w: number; h: number; x: number }
interface Spot { x: number; y: number; side: number; icon: Box; text: Box; tag: Tag }
interface Named extends Place { tags: Tag[] }

const extent = (q: Flow) => { let a = Infinity, b = -Infinity; for (const l of q.lines) for (const i of l.items) { a = Math.min(a, i.x); b = Math.max(b, i.x + i.w); } return a < b ? [a, b] as const : [0, 0] as const; };
/** Writes a name in as few lines as it takes, in the middle, to the left and to the right. */
function tag(m: Ctx, p: Place, L: Look, seed: string): Named {
	const n = p.name.reduce((a, q) => a + q.t.length, 0), wide = L.size * (n > 70 ? 13 : n > 34 ? 9.5 : 7.4), A: Block[] = [{ k: 'p', runs: p.name }], small: Look = { ...L, size: L.size * 0.84, lead: L.lead! * 0.86 };
	let w = wide; const full = flow(m, A, L, w, seed).lines.length; m.font = font(L.family, L.size); const word = Math.max(...p.name.flatMap((q) => q.t.split(/\s+/)).map((t) => m.measureText(t).width)) + 5;
	if (full > 1 && word < wide) for (let lo = Math.max(word, wide * 0.4), hi = wide, i = 0; i < 7; i++) { const mid = (lo + hi) / 2; if (flow(m, A, L, mid, seed).lines.length > full) lo = mid; else { hi = mid; w = mid; } }
	return { ...p, tags: (['center', 'left', 'right'] as const).map((align) => {
		const q = flow(m, A, { ...L, align }, w, seed), g = p.more.length ? flow(m, [{ k: 'p', runs: p.more }], { ...small, align }, Math.max(w, L.size * 9), seed + 'm') : null, [a, b] = extent(q), [c, d] = g ? extent(g) : [a, b], dx = g ? (align === 'center' ? (g.w - q.w) / 2 : align === 'right' ? g.w - q.w : 0) : 0;
		if (dx) for (const l of q.lines) for (const i of l.items) i.x += dx;
		const x0 = Math.min(a + dx, c), x1 = Math.max(b + dx, d); return { f: q, g, w: x1 - x0, h: q.h + (g ? g.h : 0), x: x0 };
	}) };
}

/** Finds a spot for every place and its name, so that nothing touches. `ok` is false when there was not enough room. */
function arrange(L: Land, list: Named[], keep: Box[], seed: string, tries: number): { spots: Spot[]; clash: number } {
	const { D, B, F } = L, r = rng(seed + ':spots'), zone = new Map<Where, number[]>(), spots: (Spot | null)[] = list.map(() => null), area: Box = [6, 6, L.w - 6, L.h - 6];
	for (const at of new Set(list.map((p) => p.at))) {
		const z: number[] = []; for (let n = 0; n < D.length; n++) { const d = D[n]!; if (at === 'bay' ? d < -13 && d > -24 : at === 'cape' ? d > 3 && d < 9 : at === 'shore' ? d > 6 && d < 14 : at === 'near' ? d < -24 && d > -70 : at === 'sea' ? d < -34 : at === 'high' ? d > 34 : d > 14) z.push(n); }
		zone.set(at, z.length ? z : Array.from({ length: D.length }, (_, n) => n));
	}
	const order = list.map((_, i) => i).sort((a, b) => rank(list[a]!) - rank(list[b]!) || a - b);
	const cost = (i: number, s: Spot): number => {
		const p = list[i]!; if (s.icon[0] < area[0] || s.icon[1] < area[1] || s.icon[2] > area[2] || s.icon[3] > area[3] || s.text[0] < area[0] || s.text[1] < area[1] || s.text[2] > area[2] || s.text[3] > area[3]) return Infinity;
		let e = [0, 0.16, 0.16, 0.3][s.side]!; for (const b of keep) if (hit(s.icon, b, 5) || hit(s.text, b, 5)) return Infinity;
		const wet = p.at === 'sea' || p.at === 'near' || p.at === 'bay', [x0, y0, x1, y1] = s.icon, dry = (x: number, y: number) => near(L, D, x, y);
		for (const [x, y] of [[x0, y1], [x1, y1], [x0, (y0 + y1) / 2], [x1, (y0 + y1) / 2]] as Pt[]) { const d = dry(x, y); if (wet ? d > -3 : p.at !== 'cape' && p.at !== 'shore' && d < 4) e += wet ? 3 : 2.2; }
		// Names read best all on land or all at sea.
		let on = 0; for (let k = 0; k < 10; k++) if (dry(s.text[0] + ((k % 5) / 4) * (s.text[2] - s.text[0]), s.text[1] + (k > 4 ? 0.9 : 0.1) * (s.text[3] - s.text[1])) > 0) on++; e += Math.min(on, 10 - on) * 0.16;
		const c = near(L, B, s.x, s.y); if (p.at === 'bay') e -= (c - 0.3) * 5; else if (p.at === 'cape') e += (c - 0.6) * 4; else if (p.at === 'high') e -= Math.min(90, dry(s.x, s.y)) / 50;
		for (let j = 0; j < list.length; j++) {
			const o = spots[j]; if (!o || j === i) continue; const d = Math.hypot(o.x - s.x, o.y - s.y);
			if (hit(s.icon, o.icon, 5) || hit(s.icon, o.text, 5) || hit(s.text, o.icon, 5) || hit(s.text, o.text, 7)) e += 100;
			e += 1.5 * Math.exp(-((d / 96) ** 2)); if (Math.abs(i - j) === 1) e += Math.max(0, d - 210) / 90; if (p.kind === 'x' && j === 0) e -= Math.min(d, 380) / 260;
		}
		return e;
	};
	const best = (i: number, n: number) => {
		const p = list[i]!, z = zone.get(p.at)!; let e = spots[i] ? cost(i, spots[i]) : Infinity, top = spots[i] ?? null;
		for (let t = 0; t < n; t++) {
			const c = z[Math.floor(r() * z.length)]!, x = ((c % F.W) + r() - 0.5) / Q, y = (Math.floor(c / F.W) + r() - 0.5) / Q, icon: Box = [x - p.box[0], y - p.box[1], x + p.box[2], y + p.box[3]], cx = (icon[0] + icon[2]) / 2;
			for (let side = 0; side < 4; side++) {
				const T = p.tags[side === 1 ? 1 : side === 2 ? 2 : 0]!, tx = side === 1 ? icon[2] + 3 : side === 2 ? icon[0] - 3 - T.w : cx - T.w / 2, ty = side === 0 ? icon[3] + 1 : side === 3 ? icon[1] - 1 - T.h : Math.min(y + 5, (icon[1] + icon[3]) / 2 + T.h / 2) - T.h, s: Spot = { x, y, side, icon, text: [tx, ty, tx + T.w, ty + T.h], tag: T }, v = cost(i, s);
				if (v < e || !top) { e = v; top = s; }
			}
		}
		spots[i] = top; return e;
	};
	for (const i of order) best(i, tries);
	let clash = 0; for (let k = 0; k < 4; k++) { clash = 0; for (const i of order) if (best(i, Math.round(tries * 0.6)) > 50) clash++; if (!clash && k > 0) break; }
	return { spots: spots as Spot[], clash };
}
const rank = (p: Place) => ({ bay: 0, cape: 1, near: 2, sea: 3, shore: 4, high: 5, land: 6 })[p.at] - (p.box[0] + p.box[2]) / 200;


/* ---------- the way ---------- */

const G = 6; // units to a step of the way
interface Ground { W: number; H: number; cost: Float32Array; at: (n: number) => Pt }
/** What each step costs: a little more over rough ground, so that no way is quite straight. */
function ground(L: Land, seed: string, extra: (x: number, y: number, d: number) => number): Ground {
	const N = field(L.w, L.h, 1 / G), r = rng(seed), { W, H, a } = N, at = (n: number): Pt => [((n % W) + 0.5) * G, (Math.floor(n / W) + 0.5) * G]; hills(N, r, 62, 2.6); hills(N, r, 27, 1.7);
	for (let n = 0; n < a.length; n++) { const [x, y] = at(n); a[n] = 1 + Math.max(0, a[n]! + 0.35) + (Math.min(x, y, L.w - x, L.h - y) < 9 ? 40 : 0) + extra(x, y, near(L, L.D, x, y)); }
	return { W, H, cost: a, at };
}
/** The easiest way over the ground from a point to the nearest step that `goal` accepts. */
function trail(g: Ground, from: Pt, goal: (n: number) => boolean): Pt[] {
	const { W, H, cost, at } = g, T = new Float32Array(W * H).fill(1e9), round = [[-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1], [-1, -1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [1, 1, 1.4142]] as const;
	const out: Pt[] = [from]; let n = Math.max(0, Math.min(H - 1, Math.floor(from[1] / G))) * W + Math.max(0, Math.min(W - 1, Math.floor(from[0] / G)));
	// From the goal outwards, always on from the step that is nearest so far. `heap` holds the steps still to be looked at, the nearest first.
	const heap: number[] = [], far: number[] = [], add = (m: number, t: number) => { T[m] = t; let i = heap.push(m) - 1; while (i) { const up = (i - 1) >> 1; if (far[up]! <= t) break; heap[i] = heap[up]!; far[i] = far[up]!; i = up; } heap[i] = m; far[i] = t; };
	const take = () => { const first = heap[0]!, last = heap.pop()!, t = far.pop()!, size = heap.length; if (size) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= size) break; if (c + 1 < size && far[c + 1]! < far[c]!) c++; if (far[c]! >= t) break; heap[i] = heap[c]!; far[i] = far[c]!; i = c; } heap[i] = last; far[i] = t; } return first; };
	const shut = new Uint8Array(T.length); for (let m = 0; m < T.length; m++) if (goal(m)) add(m, 0);
	while (heap.length) { const m = take(); if (m === n) break; if (shut[m]) continue; shut[m] = 1; const i = m % W, j = (m - i) / W; for (const [a, b, d] of round) { const X = i + a, Y = j + b; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const o = Y * W + X, e = T[m]! + cost[o]! * d; if (e < T[o]! - 1e-4) add(o, e); } }
	for (let k = 0; k < W + H + 200 && T[n]! > 0; k++) { const i = n % W, j = (n - i) / W; let best = n, low = T[n]!; for (const [a, b] of round) { const X = i + a, Y = j + b; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const e = T[Y * W + X]!; if (e < low) { low = e; best = Y * W + X; } } if (best === n) break; n = best; out.push(at(n)); }
	return out;
}
/** A line that was walked, not measured: only some of its steps, bent softly through. */
const bend = (p: Pt[], each = 4): Pt[] => curve(calm(p.filter((_, i) => i % each === 0 || i === p.length - 1), false, 1), 2);
const inside = (b: Box, x: number, y: number, pad = 0) => x > b[0] - pad && x < b[2] + pad && y > b[1] - pad && y < b[3] + pad;

/** The way from the first place to the treasure, past the others unless that is too far round. */
function journey(L: Land, list: Place[], spots: Spot[], keep: Box[], many: boolean, seed: string): Pt[] {
	const X = list.findIndex((p) => p.kind === 'x'), end = spots[X]; if (!end) return [];
	let stops = list.map((_, i) => i).filter((i) => i !== X && (i === 0 || many ? list[i]!.at !== 'sea' : list[i]!.at !== 'sea' && list[i]!.at !== 'near'));
	const gap = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
	for (;;) { let far = 0, at = -1; stops.forEach((i, j) => { if (!j) return; const a = spots[stops[j - 1]!]!, b = spots[i]!, c = j < stops.length - 1 ? spots[stops[j + 1]!]! : end, d = gap(a, b) + gap(b, c) - gap(a, c); if (d > far) { far = d; at = j; } }); if (at < 0 || (stops.length < 9 && far < 330)) break; stops = stops.filter((_, j) => j !== at); }
	const g = ground(L, seed + ':way', (x, y, d) => (d < 0 ? 3 : d < 9 ? 1.2 : 0) + (keep.some((b) => inside(b, x, y, 4)) ? 50 : 0) + (spots.some((q) => inside(q.text, x, y, 4)) ? 24 : 0) + (spots.some((q) => q !== end && inside(q.icon, x, y, 2)) ? 9 : 0));
	const by = (q: Spot, dry: boolean) => (n: number) => { const [x, y] = g.at(n); return inside(q.icon, x, y, 11) && !spots.some((o) => inside(o.icon, x, y, 1) || inside(o.text, x, y, 3)) && (!dry || near(L, L.D, x, y) > 2); };
	// Without a first place the way begins on a beach, far from the treasure.
	let from: Pt; const first = stops[0]; if (first === undefined) { let best = -1e9; from = [L.w / 2, L.h / 2]; for (let n = 0; n < L.D.length; n += 3) { const x = (n % L.F.W) / Q, y = Math.floor(n / L.F.W) / Q, d = L.D[n]!; if (d < 3 || d > 8 || keep.some((b) => inside(b, x, y, 14))) continue; const v = Math.min(300, Math.hypot(x - end.x, y - end.y)) / 60 + L.B[n]! * 4; if (v > best) { best = v; from = [x, y]; } } }
	else { const q = spots[first]!, wet = list[first]!.at === 'bay' || list[first]!.at === 'near', p = trail(g, [q.x, q.y], by(q, wet)); from = p[p.length - 1]!; }
	const way: Pt[] = [from], used = (p: Pt[]) => { for (const [x, y] of p) { const n = Math.floor(y / G) * g.W + Math.floor(x / G); g.cost[n] = g.cost[n]! + 5; } };
	for (const i of stops.slice(1)) { const p = trail(g, way[way.length - 1]!, by(spots[i]!, false)); used(p); way.push(...p.slice(1)); }
	const last = trail(g, way[way.length - 1]!, (n) => { const [x, y] = g.at(n), d = Math.hypot(x - end.x, y - end.y); return d > 13 && d < 23 && !inside(end.text, x, y, 3); }); way.push(...last.slice(1));
	return bend(way);
}

/** A river from high ground to a bay, through the place that is named after it if there is one. */
function stream(L: Land, list: Place[], spots: Spot[], keep: Box[], way: Pt[], seed: string): Pt[] {
	const r = rng(seed + ':river'), q = spots[list.findIndex((p) => p.kind === 'river')], { D, B, F } = L, xy = (n: number): Pt => [(n % F.W) / Q, Math.floor(n / F.W) / Q], clear = (x: number, y: number, pad: number) => !keep.some((b) => inside(b, x, y, pad)) && !spots.some((o) => o !== q && (inside(o.icon, x, y, pad) || inside(o.text, x, y, pad))), crag = spots[list.findIndex((p) => p.at === 'high' || p.kind === 'falls')];
	let top: Pt | null = null, mouth: Pt | null = null, best = -1e9;
	for (let t = 0; t < 500; t++) { const n = Math.floor(r() * D.length), [x, y] = xy(n), d = D[n]!; if (d < 26 || !clear(x, y, 5)) continue; const v = Math.min(d, 80) / 40 - (crag ? Math.hypot(x - crag.x, y - crag.y - 8) / 45 : 0) - (q ? Math.abs(Math.hypot(x - q.x, y - q.y) - 80) / 60 : 0); if (v > best) { best = v; top = [x, y]; } }
	if (!top) return []; best = -1e9;
	for (let n = 0; n < D.length; n++) { const d = D[n]!; if (d < 0 || d > 4) continue; const [x, y] = xy(n); if (Math.min(x, y, L.w - x, L.h - y) < 26 || !clear(x, y, 20)) continue; const far = Math.hypot(x - top[0], y - top[1]), v = B[n]! * 6 - Math.abs(far - 150) / 60 - (q ? Math.hypot(x - q.x, y - q.y) / 70 : 0) + r() * 0.4; if (far > 60 && v > best) { best = v; mouth = [x, y]; } }
	if (!mouth) return [];
	const road = new Set(way.flatMap(([x, y]) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => `${Math.floor(x / 7) + i} ${Math.floor(y / 7) + j}`)))); // it may cross the way there, but not run along it
	const g = ground(L, seed + ':bed', (x, y, d) => (d < 0 ? 60 : d < 12 ? 2 : 0) + (clear(x, y, 6) ? 0 : 40) + (road.has(`${Math.floor(x / 7)} ${Math.floor(y / 7)}`) ? 5 : 0)), reach = (p: Pt) => (n: number) => { const [x, y] = g.at(n); return Math.hypot(x - p[0], y - p[1]) < G; };
	// It springs at the foot of the mountain, on the side that it leaves by.
	const foot = reach(top), spring = (n: number) => { const [x, y] = g.at(n); return !!crag && Math.hypot(x - crag.x, y - crag.y + 16) < 60 && near(L, D, x, y) > 14 && clear(x, y, 3); };
	const half = q ? trail(g, mouth, reach([q.x, q.y])) : [mouth], up = trail(g, half[half.length - 1]!, (n) => foot(n) || spring(n)), all = [...half, ...up.slice(1)].reverse(), steep = all.reduce((a, p) => a + (clear(p[0], p[1], 1) && near(L, D, p[0], p[1]) > -1 ? 0 : 1), 0);
	if (steep > 1 && !q) return [];
	// A few steps out to sea, so that the shore opens where the river ends.
	const e = all[all.length - 1]!, c = all[Math.max(0, all.length - 4)]!, l = Math.hypot(e[0] - c[0], e[1] - c[1]) || 1, out = curve(calm(all.filter((_, i) => i % 2 === 0 || i === all.length - 1), false, 1), 2);
	for (let i = 1; i < 5; i++) out.push([e[0] + ((e[0] - c[0]) / l) * i * 2, e[1] + ((e[1] - c[1]) / l) * i * 2]);
	return out;
}
/** The two banks of a river that widens on its way. */
function banks(p: Pt[], wide: number): [Pt[], Pt[]] {
	const at = lengths(p), L = at[at.length - 1]!, a: Pt[] = [], b: Pt[] = [];
	p.forEach((q, i) => { const A = p[Math.max(0, i - 2)]!, B = p[Math.min(p.length - 1, i + 2)]!, l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, t = at[i]! / L, h = (wide / 2) * (0.1 + 0.9 * t ** 1.6 + (t > 0.93 ? ((t - 0.93) / 0.07) ** 2 * 0.7 : 0)); a.push([q[0] + ((B[1] - A[1]) / l) * h, q[1] - ((B[0] - A[0]) / l) * h]); b.push([q[0] - ((B[1] - A[1]) / l) * h, q[1] + ((B[0] - A[0]) / l) * h]); });
	return [a, b];
}

/* ---------- wild ground ---------- */

/** What is still empty, on the land's own grid. */
interface Room { mark(b: Box, pad?: number): void; free(b: Box, lo: number, hi?: number): boolean }
function room({ F, D, w, h }: Land): Room {
	const busy = new Uint8Array(D.length), span = (a: number, b: number, n: number) => [Math.max(0, Math.floor(a * Q)), Math.min(n - 1, Math.ceil(b * Q))] as const;
	return {
		mark(b, pad = 3) { const [i0, i1] = span(b[0] - pad, b[2] + pad, F.W), [j0, j1] = span(b[1] - pad, b[3] + pad, F.H); for (let j = j0; j <= j1; j++) busy.fill(1, j * F.W + i0, j * F.W + i1 + 1); },
		free(b, lo, hi = 1e9) {
			if (b[0] < 5 || b[1] < 5 || b[2] > w - 5 || b[3] > h - 5) return false;
			const [i0, i1] = span(b[0], b[2], F.W), [j0, j1] = span(b[1], b[3], F.H);
			for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const n = j * F.W + i, d = D[n]!; if (busy[n] || d < lo || d > hi) return false; }
			return true;
		},
	};
}
interface Thing { y: number; go(): void }
/** Fills free land with ranges, woods and hills. `much` is from 0 to 1, less when there are many places. */
function wild(P: Pen, L: Land, R: Room, much: number): Thing[] {
	const { r } = P, { D, F } = L, out: Thing[] = [], dry: number[] = [], any = (): Pt => { const n = dry[Math.floor(r() * dry.length)]!; return [((n % F.W) + r()) / Q, (Math.floor(n / F.W) + r()) / Q]; };
	for (let n = 0; n < D.length; n++) if (D[n]! > 9) dry.push(n); if (!dry.length) return out;
	const size = dry.length / Q / Q / 116000, put = (y: number, go: () => void) => out.push({ y, go });
	for (let z = 0, made = 0; z < 90 && made < 2.6 * much * size; z++) {
		const [x, y] = any(), m = 3 + Math.floor(r() * 4), dir = between(r, -0.6, 0.6), run: [number, number, number, number][] = [];
		for (let i = 0; i < m; i++) { const w = between(r, 30, 47) * (i && i < m - 1 ? 1.08 : 0.8), h = w * between(r, 0.74, 0.96), t = i - (m - 1) / 2, u = x + t * 27 * Math.cos(dir) + between(r, -3, 3), v = y + t * 27 * Math.sin(dir) + between(r, -5, 5); if (R.free([u - w / 2 - 1, v - h - 2, u + w / 2 + 1, v + 3], 8)) run.push([u, v, w, h]); }
		if (run.length < 3) continue; made++; for (const [u, v, w, h] of run) { R.mark([u - w / 2, v - h, u + w / 2, v + 2], 2); put(v, () => mountain(P, u, v, w, h)); }
	}
	for (let z = 0, made = 0; z < 90 && made < 5.4 * much * size; z++) {
		const [x, y] = any(), n = Math.round(between(r, 7, 24)), firs = r() < 0.42, got: Pt[] = [];
		for (let i = 0; i < n; i++) { const a = i * 2.39996 + r(), d = Math.sqrt((i + 0.4) / n) * Math.sqrt(n), u = x + Math.cos(a) * d * 7.6 + between(r, -2, 2), v = y + Math.sin(a) * d * 4 + between(r, -1.5, 1.5); if (R.free([u - 6, v - 15, u + 8, v + 2], 6)) got.push([u, v]); }
		if (got.length < 5) continue; made++; for (const [u, v] of got) R.mark([u - 6, v - 13, u + 8, v + 2], 3); for (const [u, v] of got) { const s = between(r, 0.84, 1.1), T = firs !== r() < 0.07 ? pine : tree; put(v, () => T(P, u, v, s)); }
	}
	for (let z = 0, made = 0; z < 90 && made < 6 * much * size; z++) { const [x, y] = any(), w = between(r, 28, 44), h = w * between(r, 0.32, 0.45); if (!R.free([x - w / 2 - 2, y - h - 3, x + w / 2 + 3, y + 4], 6)) continue; made++; R.mark([x - w / 2, y - h, x + w / 2, y + 3], 2); put(y, () => hill(P, x, y, w, h)); if (r() < 0.7 && R.free([x + w * 0.5, y - 9, x + w * 1.1, y + 5], 6)) { R.mark([x + w * 0.5, y - 9, x + w * 1.1, y + 5], 2); put(y + 2, () => hill(P, x + w * 0.62, y + 2, w * 0.72, h * 0.72)); } }
	for (let z = 0, made = 0; z < 160 && made < 9 * much * size; z++) { const [x, y] = any(), s = between(r, 0.72, 0.95), o = r() < 0.5 ? 1 : -1; if (near(L, D, x, y) > 19 || !R.free([x - 11, y - 25, x + 14, y + 3], 3)) continue; made++; R.mark([x - 9, y - 22, x + 12, y + 2], 2); put(y, () => palm(P, x, y, s, o)); }
	for (let z = 0, made = 0; z < 300 && made < (8 + 22 * much) * size; z++) { const [x, y] = any(); if (!R.free([x - 5, y - 7, x + 6, y + 3], 6)) continue; made++; R.mark([x - 4, y - 5, x + 5, y + 1], 9); put(y, () => grass(P, x, y, between(r, 0.8, 1.15))); }
	return out;
}

/* ---------- the furniture ---------- */

/** A ribbon with folded ends, a little arched, with the title along it. `w` is the width of its middle part. */
function banner(P: Pen, x: number, y: number, w: number, h: number, T: ReturnType<typeof rows>, col: string) {
	const { c, r } = P, sag = Math.min(6, w * 0.022), arch = (t: number) => -sag * (1 - (2 * t - 1) ** 2), edge = (dy: number, a = 0, b = 1): Pt[] => Array.from({ length: 25 }, (_, i) => { const t = a + ((b - a) * i) / 24; return [x + t * w, y + dy + arch(t)] as Pt; });
	for (const s of [-1, 1]) {
		const X = (d: number) => (s > 0 ? x + w + d : x - d), dn = 8, tail: Pt[] = [[X(-17), y + dn], [X(8), y + dn + 1.5], [X(30), y + dn - 1.5], [X(21), y + dn + h * 0.48], [X(31), y + dn + h - 1.5], [X(8), y + dn + h + 1.5], [X(-17), y + dn + h]];
		rub(P, tail); c.beginPath(); stroke(P, curve(tail.slice(0, 3)), 1.2, { start: 0.9, end: 0.8 }); stroke(P, trace(`M${tail[2]!.join(' ')} L${tail[3]!.join(' ')} L${tail[4]!.join(' ')}`)[0]!, 1.2, { start: 0.8, end: 0.8 }); stroke(P, curve(tail.slice(4)), 1.5, { start: 0.9, end: 0.9 });
		for (let i = 0; i < 9; i++) { const d = 0.8 + i * between(r, 1.3, 1.7); tick(P, X(d), y + dn + 1.5 + r() * 2, X(d + 0.4), y + dn + h * between(r, 0.5, 1) * (1 - i * 0.07), 0.75); }
		for (let i = 0; i < 4; i++) tick(P, X(27 - i * 1.6), y + dn + 1 + i, X(23.5 - i * 1.6), y + dn + h * 0.3, 0.6);
		c.fill(); c.beginPath(); loop(c, [[X(0), y + h - 1], [X(-17), y + h - 1], [X(-17), y + dn + h + 0.5]]); c.fill();
	}
	rub(P, [...edge(0), ...edge(h).reverse()]); c.beginPath(); stroke(P, edge(0), 1.5, { start: 0.9, end: 0.9 }); stroke(P, edge(h), 1.9, { start: 0.9, end: 0.9 }); for (const u of [x, x + w]) stroke(P, trace(`M${u} ${y} L${u} ${y + h}`)[0]!, 1.4, { start: 1, end: 0.9 });
	stroke(P, edge(3.6, 0.012, 0.988), 0.55, { start: 0.6, end: 0.6, wob: 0.3 }); stroke(P, edge(h - 3.6, 0.012, 0.988), 0.55, { start: 0.6, end: 0.6, wob: 0.3 });
	for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const d = 1.6 + i * between(r, 1.6, 2.1), t = s > 0 ? 1 - d / w : d / w; tick(P, x + t * w, y + arch(t) + (i % 2 ? h - 4 : 4), x + t * w, y + arch(t) + (i % 2 ? h * between(r, 0.6, 0.82) : h * between(r, 0.18, 0.4)), 0.6); }
	c.fill();
	c.font = font(T.family, T.size, T.weight); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = col;
	T.rows.forEach((t, i) => { const ch = letters(t), base = y + (h - T.extra) / 2 + T.size * 0.29 + i * T.lead; let at = -c.measureText(t).width / 2; for (const q of ch) { const z = c.measureText(q).width, u = 0.5 + (at + z / 2) / w; c.save(); c.translate(x + u * w, base + arch(u)); c.rotate((4 * sag * (2 * u - 1)) / w); c.fillText(q, 0, 0); c.restore(); at += z; } });
}
/** A compass rose: long and short points, each with its dark side. */
function rose(P: Pen, x: number, y: number, R: number, col: string) {
	const { c, r } = P, at = (a: number, d: number): Pt => [x + Math.sin(a) * d, y - Math.cos(a) * d], ring = (d: number, w: number) => stroke(P, Array.from({ length: 61 }, (_, i) => at((i / 60) * 6.2832 + 2.4, d)), w, { start: 0.8, end: 0.7, wob: 0.5 });
	rub(P, Array.from({ length: 40 }, (_, i) => at((i / 40) * 6.2832, R * 0.74))); c.beginPath(); ring(R * 0.7, 1); ring(R * 0.63, 0.65); ring(R * 0.4, 0.55); for (let i = 0; i < 64; i++) { const a = (i / 64) * 6.2832; tick(P, ...at(a, R * 0.635), ...at(a, R * (i % 8 ? 0.67 : 0.7)), 0.6); } c.fill();
	for (const [n, off, far, wide] of [[8, 0.5, 0.56, 0.1], [4, 0.5, 0.76, 0.155], [4, 0, 1, 0.19]] as const) for (let i = 0; i < n; i++) {
		const a = ((i + off) / n) * 6.2832, tip = at(a, R * far), l = at(a - 6.2832 / 8 * (n === 8 ? 0.55 : 1), R * wide), q = at(a + 6.2832 / 8 * (n === 8 ? 0.55 : 1), R * wide); rub(P, [tip, l, [x, y], q]);
		c.beginPath(); loop(c, [tip, q, [x, y]]); c.fill(); c.beginPath(); for (const [A, B] of [[tip, l], [tip, q], [l, [x, y] as Pt]] as const) stroke(P, trace(`M${A.join(' ')} L${B.join(' ')}`)[0]!, n === 8 ? 0.7 : 0.95, { start: 0.8, end: 0.8, wob: 0.2 }); c.fill();
	}
	rub(P, Array.from({ length: 16 }, (_, i) => at((i / 16) * 6.2832, R * 0.075))); c.beginPath(); stroke(P, Array.from({ length: 21 }, (_, i) => at((i / 20) * 6.2832, R * 0.075)), 0.9); c.fill();
	for (const [t, a] of [['N', 0], ['E', 1], ['S', 2], ['W', 3]] as const) { const [u, v] = at((a / 4) * 6.2832, R + (a ? 7.5 : 9.5)); line(c, t, u, v + (a ? 4.6 : 6), 'HM Fell SC', a ? 14 : 19, col, { align: 'center' }); }
	void r;
}
function bar(P: Pen, x: number, y: number, unit: number, name: ReturnType<typeof rows>, col: string) {
	const { c } = P, w = unit * 4; rub(P, [[x - 6, y - 14], [x + w + 8, y - 14], [x + w + 8, y + 22 + name.extra], [x - 6, y + 22 + name.extra]]); c.beginPath(); for (const d of [0, 5]) stroke(P, trace(`M${x} ${y + d} L${x + w} ${y + d}`)[0]!, 0.95, { start: 0.9, end: 0.8, wob: 0.35 }); for (const i of [0, 0.5, 1, 2, 3, 4]) tick(P, x + i * unit, y - 1.4, x + i * unit, y + 6.6, 1.1); c.fill();
	c.beginPath(); for (const [a, b] of [[0, 0.5], [1, 2], [3, 4]] as const) loop(c, [[x + a * unit, y + 0.4], [x + b * unit, y + 0.2], [x + b * unit, y + 4.8], [x + a * unit, y + 5]]); c.fill();
	for (let i = 0; i <= 4; i++) if (i !== 3) line(c, String(i), x + i * unit, y - 4, 'HM Fell', 11.5, col, { align: 'center' }); name.rows.forEach((t, i) => line(c, t, x + w / 2, y + 18 + i * name.lead, 'HM Fell', name.size, col, { align: 'center', italic: true }));
}

/* ---------- the sheet ---------- */

/** The outline of a sheet that was snatched from a fire: eaten in places, nearly straight in others. */
function snatched(w: number, h: number, seed: string): Pt[] {
	const r = rng(seed + ':fire'), n = Float32Array.from({ length: 512 }, () => r() * 2 - 1), per = 2 * (w + h), N = Math.round(per / 1.7), core = 46;
	const bites = Array.from({ length: Math.round(per / 210) }, () => ({ at: r() * per, w: between(r, 22, 74), d: between(r, 4, 17) })), ins: number[] = [];
	for (let i = 0; i < N; i++) { const d = (i / N) * per; let v = 3.2 + drift(n, d / 58) * 2.2 + drift(n, 100 + d / 19) * 1.5 + drift(n, 200 + d / 6.1) * 0.95 + drift(n, 300 + d / 2.3) * 0.5; for (const b of bites) { const g = Math.min(Math.abs(d - b.at), per - Math.abs(d - b.at)) / b.w; if (g < 1) v += b.d * Math.pow(1 - g * g, 1.4) * (1 + drift(n, 400 + d / 9) * 0.24); } ins.push(v); }
	for (let i = 0; i < 14; i++) { const t = i / 14, m = N - 14 + i; ins[m] = ins[m]! * (1 - t) + ins[0]! * t; }
	return ins.map((v, i) => { const d = (i / N) * per, p: Pt = d < w ? [d, 0] : d < w + h ? [w, d - w] : d < 2 * w + h ? [2 * w + h - d, h] : [0, per - d], cx = Math.max(core, Math.min(w - core, p[0])), cy = Math.max(core, Math.min(h - core, p[1])), l = Math.hypot(cx - p[0], cy - p[1]), z = v + Math.max(0, l - core) * 0.42; return [p[0] + ((cx - p[0]) / l) * z, p[1] + ((cy - p[1]) / l) * z]; });
}
/** Burns the edge of a sheet: black where it crumbled, then brown, then only a tan that fades. */
function char(c: Ctx, p: Path2D, x: number, y: number, w: number, h: number, k: number, seed: string) {
	const m = 4, q = Math.min(1.5, k), t = kept(`char ${w} ${h} ${q} ${seed}`, [], () => {
	const s = 0.5, r = rng(seed + ':char'), E = mask(w + m * 2, h + m * 2, s, (g) => { g.translate(m - x, m - y); g.fill(p); }), N = field(w + m * 2, h + m * 2, s), Z = field(w + m * 2, h + m * 2, s); for (let i = 0; i < E.a.length; i++) E.a[i] = E.a[i]! - 0.5;
	const D = shore(E); hills(N, r, 74, 1.5); hills(N, r, 26, 0.7); hills(Z, r, 11, 1.1); hills(Z, r, 4.6, 0.9);
	const t = newCanvas((w + m * 2) * q, (h + m * 2) * q), g = t.getContext('2d')!, im = g.createImageData(t.width, t.height), d = im.data, at = (a: Float32Array, n: number, u: number, v: number) => (a[n]! * (1 - u) + a[n + 1]! * u) * (1 - v) + (a[n + E.W]! * (1 - u) + a[n + E.W + 1]! * u) * v;
	const K = [rgb('#130c07'), rgb('#4a2a12'), rgb('#8a5526')] as const;
	for (let j = 0; j < t.height; j++) for (let i = 0; i < t.width; i++) {
		const X = Math.min(E.W - 1.01, (i / q) * s), Y = Math.min(E.H - 1.01, (j / q) * s), I = Math.floor(X), J = Math.floor(Y), n = J * E.W + I, e = D[n]!; if (e > 74) continue;
		const u = X - I, v = Y - J, far = at(D, n, u, v), a = at(N.a, n, u, v), z = at(Z.a, n, u, v), wide = 5 + 17 * Math.max(0, Math.min(1, 0.42 + a * 0.75)), f1 = Math.max(0, far) / wide + z * 0.2 + (r() - 0.5) * 0.07; if (f1 > 3) continue;
		const o = (j * t.width + i) * 4, t1 = f1 < 0.18 ? 0 : f1 < 0.6 ? (f1 - 0.18) / 0.42 : f1 < 1.3 ? 1 + (f1 - 0.6) / 0.7 : 2, A = K[Math.min(1, Math.floor(t1))]!, B = K[Math.min(2, Math.floor(t1) + 1)]!, b = t1 >= 2 ? 1 : t1 - Math.floor(t1), al = f1 < 0.18 ? 0.97 : f1 < 0.6 ? 0.97 - 0.17 * b : f1 < 1.3 ? 0.8 - 0.5 * b : 0.3 * Math.pow((3 - f1) / 1.7, 1.6);
		d[o] = A[0] + (B[0] - A[0]) * b; d[o + 1] = A[1] + (B[1] - A[1]) * b; d[o + 2] = A[2] + (B[2] - A[2]) * b; d[o + 3] = al * 255;
	}
	g.putImageData(im, 0, 0); return t;
	});
	c.save(); c.clip(p); c.imageSmoothingQuality = 'high'; c.drawImage(t, x - m, y - m, w + m * 2, h + m * 2); c.restore();
}

/* ---------- the drawing ---------- */

/** Draws what stands at a place. `free` says whether a point is clear of names. */
function draw(P: Pen, kind: string, x: number, y: number, s: number, free: (x: number, y: number) => boolean) {
	const { c, r } = P, some = (n: number, put: (i: number) => Pt, go: (x: number, y: number) => void) => Array.from({ length: n }, (_, i) => put(i)).filter((p) => free(p[0], p[1])).sort((a, b) => a[1] - b[1]).forEach((p) => go(p[0], p[1]));
	switch (kind) {
		case 'x': case 'river': case 'sea': return;
		case 'mountain': case 'volcano': if (kind === 'mountain' && s > 0.78) { mountain(P, x + 27 * s, y - 9 * s, 42 * s, 36 * s); mountain(P, x - 28 * s, y - 6 * s, 40 * s, 33 * s); } mountain(P, x, y, 62 * s, 52 * s, kind === 'volcano'); if (kind === 'mountain' && s > 0.78) mountain(P, x + 36 * s, y + 1, 26 * s, 19 * s); return;
		case 'hill': hill(P, x + 13 * s, y - 8 * s, 40 * s, 15 * s); hill(P, x - 14 * s, y - 2 * s, 42 * s, 17 * s); hill(P, x + 18 * s, y + 1, 32 * s, 12 * s); return;
		case 'forest': { const T = r() < 0.6 ? tree : pine, n = Math.round(30 * s); some(n, (i) => { const a = i * 2.39996, d = Math.sqrt((i + 0.4) / n); return [x + Math.cos(a) * d * 38 * s + between(r, -2, 2), y - 9 * s + Math.sin(a) * d * 12 * s + between(r, -1.4, 1.4)]; }, (u, v) => T(P, u, v, between(r, 0.86, 1.12) * Math.sqrt(s))); return; }
		case 'swamp': some(9, (i) => [x + (-28 + (i % 3) * 26 + between(r, -6, 6)) * s, y + (-13 + Math.floor(i / 3) * 8 + between(r, -2, 2)) * s], (u, v) => reeds(P, u, v, between(r, 0.72, 0.95) * s)); return;
		case 'stones': some(8, (i) => { const a = (i / 8) * 6.2832 + 0.3; return [x + Math.cos(a) * 26 * s, y - 7 * s + Math.sin(a) * 9 * s]; }, (u, v) => sketch(P, ART.stone!, u, v, between(r, 0.62, 0.92) * s, r() < 0.3 ? -1 : 1)); return;
		case 'village': some(5, (i) => [x + [-15, 6, 20, -4, 14][i]! * s, y + [-9, -12, -5, 2, 5][i]! * s], (u, v) => sketch(P, ART.house!, u, v, between(r, 0.78, 0.95) * s, r() < 0.4 ? -1 : 1)); return;
		case 'field': some(9, (i) => [x + (-18 + (i % 3) * 18 + between(r, -5, 5)) * s, y + (-5 + Math.floor(i / 3) * 4) * s], (u, v) => grass(P, u, v, s)); return;
		case 'beach': c.beginPath(); for (let i = 0; i < 46; i++) { const u = x + between(r, -20, 22) * s, v = y + between(r, -5, 6) * s; c.moveTo(u + 0.6, v); c.arc(u, v, between(r, 0.35, 0.62), 0, 6.29); } c.fill(); palm(P, x + 3 * s, y - 2, s * 0.95); return;
		case 'islet': { const p = curve(Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * 6.2832, d = between(r, 0.8, 1.12) * s; return [x + Math.cos(a) * 20 * d, y - 2 + Math.sin(a) * 9 * d] as Pt; }), 2, true); c.beginPath(); for (const [g, w] of [[4, 0.8], [8.5, 0.6]] as const) stroke(P, p.map(([u, v]) => { const l = Math.hypot(u - x, (v - y + 2) * 2) || 1; return [u + ((u - x) / l) * g, v + (((v - y + 2) * 2) / l) * g] as Pt; }).slice(0, Math.round(p.length * 0.84)), w, { wob: 0.7 }); c.fill(); rub(P, p); c.beginPath(); stroke(P, p, 1.5, { start: 1, end: 1, shade: 0.25 }); c.fill(); palm(P, x - 4 * s, y - 3 * s, 0.95 * s); palm(P, x + 7 * s, y - 1 * s, 0.7 * s, -1); return; }
		case 'lake': { const p = curve(Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * 6.2832, d = between(r, 0.82, 1.08) * s; return [x + Math.cos(a) * 28 * d, y + Math.sin(a) * 11 * d] as Pt; }), 2, true); rub(P, p); c.beginPath(); stroke(P, p, 1.4, { start: 1, end: 1, shade: -0.2 }); for (let i = 0; i < 7; i++) { const v = y + (-6 + i * 2.1) * s, z = 20 * s * Math.sqrt(Math.max(0.1, 1 - ((v - y) / (11 * s)) ** 2)), u = between(r, -0.8, 0.2) * z; stroke(P, trace(`M${x + u} ${v} L${x + Math.min(z, u + between(r, 8, 22) * s)} ${v}`)[0]!, 0.6, { wob: 0.5 }); } c.fill(); return; }
		case 'head': c.beginPath(); for (let i = 0; i < 6; i++) tick(P, x - 6 + i * 2.4, y - 3 + r() * 2, x - 6 + i * 2.4, y + 4 + r() * 3, 0.8); c.fill(); return;
		case 'dot': c.beginPath(); stroke(P, Array.from({ length: 15 }, (_, i) => [x + Math.cos(i * 0.4488) * 3, y + Math.sin(i * 0.4488) * 3] as Pt), 1.1); c.moveTo(x + 1.1, y); c.arc(x, y, 1.1, 0, 6.29); c.fill(); return;
		case 'beast': sketch(P, SERPENT, x, y, 0.72); return;
		case 'ship': sketch(P, SHIP, x, y, 0.82); return;
		default: if (ART[kind]) sketch(P, ART[kind], x, y, s);
	}
}

export const map: Style = {
	id: 'map', name: 'Treasure map', free: false, about: 'A chart drawn with a pen on a burnt sheet. List the places and it finds room for them, the way there and a red X.',
	fields: [['title', 'the name on the banner'], ['land', 'island, islands or coast', ['island', 'islands', 'coast']], ['route', 'no to leave out the dashed line', 'no'], ['compass', 'no to leave it out', 'no'], ['sea', 'what is out there: both, monster, ship or no', ['both', 'monster', 'ship', 'no']], ['scale', 'what the scale counts, such as leagues or paces; no for none'], ['sign', 'who drew it'], ['hand', 'old, flowing, scrawl, formal or plain', ['old', 'flowing', 'scrawl', 'formal', 'plain']], ['ink', 'brown, black, blue, red, green or violet', ['brown', 'black', 'blue', 'red', 'green', 'violet']]],
	sample: { fields: { title: 'The Isle of Long Tarry', scale: 'Leagues', sign: 'Tobias Wren, ship\'s boy' }, body: '- Widow\'s Landing (cove)\n- Lantern Wood (forest)\n- Crookback (mountain)\n- Mother Hollow (cave)\n- Bittern Fen (swamp)\n- The Nine Stones (stones)\n- x: Dig here\n\nDig by daylight. There were seven stones when we came ashore. Now there are nine, and we are two short.' },
	make(H, m) {
		const W = 704, I = 38, w = W - I * 2, s = zoom(H), col = ink(H), hd = hand(H, 'old'), k0 = hd.family === 'HM Hand Old' ? 0.82 : 0.76, { list, rest } = read(H), n = list.length;
		const LL = look(H, { family: hd.family, size: hd.size * k0, lead: hd.size * k0 * (hd.family === 'HM Hand Old' ? 1.36 : 1.06), color: col }), NL = look(H, { family: hd.family, size: hd.size * k0 * 0.96, lead: hd.size * k0 * (hd.family === 'HM Hand Old' ? 1.5 : 1.12), color: col, wobble: 0.8, hFamily: hd.family, hWeight: 400, sigFamily: hd.family, para: 5 });
		const title = f(H, 'title'), sign = f(H, 'sign'), T = rows(m, title, 'HM Pirata', w * 0.44, 38, { floor: 0.72, lead: 0.98 }), S = rows(m, sign, hd.family, w * 0.44, hd.size * k0 * 0.86, { floor: 0.85, lead: hd.family === 'HM Hand Old' ? 1.4 : 1.1 }), Q0 = rows(m, f(H, 'scale', 'Leagues'), 'HM Fell', 122, 13.5, { floor: 0.85, lead: 1.05 });
		m.font = font(T.family, T.size); const tw = title ? Math.max(...T.rows.map((t) => m.measureText(t).width)) + 46 : 0, th = title ? T.size * 0.84 + T.extra + 18 : 0;
		// The note goes in a corner if it is short, and under the map if it is not.
		let note = flow(m, rest, NL, 214, H.seed + 'n'); if (note.h > 104) note = flow(m, rest, NL, 246, H.seed + 'n'); const tucked = !!rest.length && note.h <= 150 * Math.max(1, s), TL: Look = look(H, { ...hd, color: col, wobble: 1, hFamily: hd.family, hWeight: 400, sigFamily: hd.family }), below = rest.length && !tucked ? flow(m, rest, TL, W - 116, H.seed + 'n') : null, [na, nb] = extent(note);
		const kind = /^isles?$|islands/i.test(f(H, 'land')) ? 'islands' : /coast|shore|land$/i.test(f(H, 'land')) && !/island/i.test(f(H, 'land')) ? 'coast' : 'island', r0 = rng(H.seed + ':plan'), flip = r0() < 0.5 ? 1 : -1, sea = f(H, 'sea', 'both').toLowerCase(), few = n <= 11;
		const snug = Math.max(0.62, Math.min(1, 1.22 - n / 34)), named = list.map((p, i) => tag(m, { ...p, box: p.box.map((v) => v * (p.at === 'sea' ? 1 : snug)) as unknown as Place['box'] }, p.kind === 'x' ? { ...LL, size: LL.size * 1.08, lead: LL.lead! * 1.08 } : LL, H.seed + i));
		const need = named.reduce((a, p) => { const t = p.tags[0]!; return a + (Math.max(t.w, p.box[0] + p.box[2]) + 34) * (t.h + p.box[1] + p.box[3] + 26); }, 0);
		// In steps, so that the land keeps its shape while somebody types.
		const step = (v: number, by: number) => Math.ceil(v / by) * by; let h = Math.max(490, 330 + step(need / (w * 0.62), 28)), plan!: { L: Land; spots: Spot[]; keep: { [k: string]: Box }; h: number };
		for (let go = 0; go < 9; go++) {
			// The corners: the title, the note, the compass and whatever swims take one each.
			const keep: { [k: string]: Box } = {}, corner = (name: string, a: number, b: number, cx: number, cy: number, pad = 4) => { keep[name] = [cx < 0 ? pad : w - a - pad, cy < 0 ? pad : h - b - pad, cx < 0 ? a + pad : w - pad, cy < 0 ? b + pad : h - pad]; };
			if (title || sign) corner('title', step(Math.max(tw + 66, sign ? S.rows.reduce((a, t) => { m.font = font(S.family, S.size); return Math.max(a, m.measureText(t).width); }, 0) + 24 : 0), 24), th + 22 + (sign ? S.lead + S.extra + 2 : 0), -flip, -1);
			if (has(f(H, 'compass', 'yes'))) corner('compass', 122, 128, -flip, 1); if (has(f(H, 'scale', 'Leagues'))) { const x = keep.compass ? (flip > 0 ? 134 : w - 134 - 124) : flip > 0 ? 6 : w - 130; keep.scale = [x, h - 40 - Q0.extra, x + 124, h - 4]; }
			if (tucked) corner('note', step(nb - na + 18, 24), step(note.h + 12, 20), flip, 1); const beast = few && !/^(ship|no|none|off)$/.test(sea) && !list.some((p) => p.kind === 'beast'); if (beast && kind !== 'coast') corner('beast', 136, 66, flip, -1, 10);
			const L = raise(w, h, kind, flip, Object.values(keep).filter((b) => kind !== 'coast' || b !== keep.note), H.seed + (go > 3 ? go : '')), got = arrange(L, named, Object.values(keep), H.seed, n > 40 ? 60 : n > 16 ? 110 : 190); plan = { L, spots: got.spots, keep, h };
			if (!got.clash) break; h *= 1.13;
		}
		const mapH = plan.h + I * 2, page = mapH + (below ? below.h + 62 : 0), cuts: Cut[] = below ? [{ y: M + mapH + 4, good: true }, ...gaps({ top: M + mapH + 14, f: below })] : [];
		if (mapH > 1000) for (let y = 300; y < plan.h - 60; y += 7) if (!plan.spots.some((q) => (q.icon[1] < y + 3 && q.icon[3] > y - 3) || (q.text[1] < y + 3 && q.text[3] > y - 3))) cuts.push({ y: M + I + y }); cuts.sort((a, b) => a.y - b.y);
		return { w: W + M * 2, h: page + M * 2, cuts, paint: (c, k) => {
			const { L, spots, keep } = plan, { F, D } = L, R = room(L), boxes = Object.values(keep);
			for (const b of boxes) R.mark(b, 6); for (const q of spots) { R.mark(q.icon, 4); R.mark(q.text, 6); }
			const way = has(f(H, 'route', 'yes')) ? journey(L, list, spots, boxes, kind === 'islands', H.seed) : [], water = few || list.some((p) => p.kind === 'river') ? stream(L, list, spots, boxes, way, H.seed) : [];
			for (const [x, y] of way) R.mark([x, y, x, y], 6); for (const [x, y] of water) R.mark([x, y, x, y], 5);
			const pts = snatched(W, page, H.seed), p = path(pts, M, M), nh = Math.max(2, Math.round(page / 290));
			sheet(c, p, M, M, W, page, H.seed, { base: '#e4cf9f', dark: '#80552a', light: '#fdf0cd', folds: { v: [1 / 3, 2 / 3], h: Array.from({ length: nh - 1 }, (_, i) => (i + 1) / nh), a: 0.85 }, crumple: 0.42, spots: 9, stains: 2, mottle: 1.15, vignette: 0.9 });
			// All ink goes on a layer of its own, so that near things can hide far ones and the ink can dry unevenly.
			const lay = newCanvas(W * k, mapH * k), g = lay.getContext('2d')!; g.scale(k, k); g.translate(I, I); g.fillStyle = col; const P = quill(g, H.seed + ':pen'), r = P.r, red = '#8e1f17';
			const coasts = contour(F, F.a, 0).map((q) => ({ ...q, p: curve(calm(q.p, q.shut), 2.4, q.shut) }));
			if (keep.compass) { const [a, b, e, z] = keep.compass, cx = (a + e) / 2, cy = (b + z) / 2 + 3; g.save(); g.globalAlpha = 0.34; g.beginPath(); for (let i = 0; i < 32; i++) { const t = (i / 32) * 6.2832; if (i % 2 && i % 4 !== 1) continue; tick(P, cx + Math.cos(t) * 48, cy + Math.sin(t) * 48, cx + Math.cos(t) * 900, cy + Math.sin(t) * 900, 0.8); } g.fill(); g.restore(); }
			g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); for (const q of coasts) loop(g, q.p); g.fill(); g.restore();
			[4.6, 10, 17, 26].forEach((d, i) => { g.beginPath(); for (const { p: q, shut } of contour(F, D, -d)) { if (q.length < 7) continue; const e = curve(calm(q, shut, 3), 2.8, shut); let at = Math.floor(r() * 5); while (at < e.length) { const len = Math.round(between(r, 14, 58 - i * 10)); stroke(P, e.slice(at, at + len), [0.95, 0.8, 0.66, 0.54][i]!, { wob: 0.7 }); at += len + Math.round(between(r, 1.5, 4 + i * 4)); } } g.globalAlpha = [0.95, 0.78, 0.58, 0.42][i]!; g.fill(); }); g.globalAlpha = 1;
			g.beginPath(); for (const { p: q } of coasts) { let at = 0; while (at < q.length - 1) { const len = Math.round(between(r, 40, 110)); stroke(P, q.slice(at, at + len + 2), 1.85, { shade: 0.26, start: 0.85, end: 0.8 }); at += len; } } g.fill();
			if (water.length) { const [u, v] = banks(water, 9); rub(P, [...u, ...[...v].reverse()]); g.beginPath(); const l = water.length; stroke(P, u, 1.05, { start: 0.25, end: 1.3, shade: 0.12 }); stroke(P, v.slice(v.findIndex((q, i) => Math.hypot(q[0] - u[i]![0], q[1] - u[i]![1]) > 3.6)), 1.15, { start: 0.2, end: 1.3, shade: 0.12 }); for (let i = Math.round(l * 0.45); i < l - 8; i += Math.round(between(r, 9, 17))) stroke(P, water.slice(i, i + 6), 0.55, { start: 0.3, end: 0.3 }); g.fill(); }
			const things = wild(P, L, R, Math.max(0, 1 - n / 15)); spots.forEach((q, i) => things.push({ y: q.y, go: () => draw(P, list[i]!.kind, q.x, q.y, snug, (u, v) => !spots.some((o) => hit([u - 5, v - 14, u + 7, v + 1], o.text, 1))) }));
			for (const t of things.sort((a, b) => a.y - b.y)) { g.fillStyle = col; t.go(); }
			// What swims goes wherever the sea is widest.
			const swim = (parts: readonly Part[], [l, u, d, e]: Box, z: number) => { for (let t = 0; t < 500; t++) { const x = between(r, l + 8, w - d - 8), y = between(r, u + 8, L.h - e - 8), b: Box = [x - l, y - u, x + d, y + e]; if (!R.free(b, -1e9, t < 250 ? -18 : -6)) continue; R.mark(b, 4); sketch(P, parts, x, y, z, r() < 0.5 ? -1 : 1); return; } };
			if (few && /^(both|ship|yes)$/.test(sea) && !list.some((p) => p.kind === 'ship')) swim(SHIP, [48, 58, 48, 13], 0.84);
			if (kind === 'coast' && few && !/^(ship|no|none|off)$/.test(sea) && !list.some((p) => p.kind === 'beast')) swim(SERPENT, [64, 44, 64, 10], 0.68);
			// The way there, in red, one short dash after another.
			g.fillStyle = red; g.beginPath(); { const at = lengths(way), end = at[at.length - 1] ?? 0, home = spots[0]; let i = 0, d = 0; if (home) way.forEach(([x, y], j) => { if (at[j]! < 150 && (inside(home.icon, x, y, 3) || inside(home.text, x, y, 3))) d = at[j]!; }); for (; d < end - 3; d += between(r, 12.4, 14.4)) { while (at[i]! < d) i++; let j = i; while (j < way.length - 1 && at[j]! < d + 7.6) j++; const dash = way.slice(i, j + 1); if (j - i > 1 && !dash.some(([x, y]) => spots.some((o) => inside(o.icon, x, y, 1) || inside(o.text, x, y, 1)))) stroke(P, dash, 2.3, { start: 0.9, end: 0.75, wob: 0.5 }); } } g.fill(); g.fillStyle = col;
			for (const q of spots) { const x = q.text[0] - q.tag.x, y = q.text[1]; g.save(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 5; g.lineJoin = 'round'; for (const [fl, dy] of [[q.tag.f, 0], [q.tag.g, q.tag.f.h]] as const) for (const l of fl?.lines ?? []) for (const it of l.items) { g.font = it.font; g.strokeText(it.t, x + it.x, y + dy + it.y); } g.restore(); paintFlow(g, q.tag.f, x, y, LL); if (q.tag.g) paintFlow(g, q.tag.g, x, y + q.tag.f.h, LL); }
			g.fillStyle = red; for (const q of spots) if (list[spots.indexOf(q)]!.kind === 'x') { g.beginPath(); stroke(P, curve([[q.x - 11, q.y - 10], [q.x - 1, q.y + 1], [q.x + 11, q.y + 11]]), 5, { start: 0.7, end: 0.5, wob: 0.8 }); stroke(P, curve([[q.x + 11, q.y - 11], [q.x, q.y], [q.x - 10, q.y + 11]]), 5.6, { start: 0.8, end: 0.5, wob: 0.8 }); g.fill(); } g.fillStyle = col;
			if (keep.title) { const [a, b, e] = keep.title, cx = (a + e) / 2; if (title) banner(P, cx - tw / 2, b + 10, tw, th, T, col); if (sign) S.rows.forEach((t, i) => line(g, t, cx, b + th + 26 + i * S.lead + S.size * 0.6, S.family, S.size, col, { align: 'center' })); }
			g.fillStyle = col; if (keep.compass) { const [a, b, e, z] = keep.compass; rose(P, (a + e) / 2, (b + z) / 2 + 3, 44, col); } g.fillStyle = col; if (keep.scale) bar(P, keep.scale[0] + 10, keep.scale[1] + 14, 26, Q0, col); g.fillStyle = col;
			if (keep.beast) sketch(P, SERPENT, keep.beast[0] + 72, keep.beast[1] + 52, 0.72, 1); if (keep.note) paintFlow(g, note, flip > 0 ? keep.note[2] - 9 - nb : keep.note[0] + 9 - na, keep.note[3] - 6 - note.h, NL);
			g.fillStyle = col; g.beginPath(); for (const [d, z] of [[0, 1.7], [5, 0.8]] as const) for (const [a, b, e, y] of [[-d, -d, w + d, -d], [w + d, -d, w + d, L.h + d], [w + d, L.h + d, -d, L.h + d], [-d, L.h + d, -d, -d]] as const) stroke(P, trace(`M${a} ${b} L${e} ${y}`, 5)[0]!, z, { wob: 0.6, start: 1, end: 1 }); g.fill();
			c.save(); c.clip(p); c.drawImage(lay, M, M, W, mapH); c.restore(); if (below) paintFlow(c, below, M + 58, M + mapH + 14, TL);
			char(c, p, M, M, W, page, k, H.seed);
		} };
	},
};
