/** A printed form on a worn clipboard, held by a sprung steel clip, with a photo, a stamp and somebody's handwriting. */
import { body, f, gaps, HANDS, has, ink, look, M, own, tint, up, zoom, type Handout, type Style } from '../kit';
import { dots, idOf, keep } from '../keep';
import { box, duotone, edge, emblem, isFlat, mix, newCanvas, path, rgb, rgba, ring, settle, shade, type Pt } from '../paper';
import { plain, type Run } from '../parse';
import type { Cut } from '../pdf';
import { field, hills, mask, ridge, shading, soften, solid, type Field } from '../relief';
import { between, rng, type Rng } from '../rng';
import { flow, font, letters, line, paintFlow, put, rows, type Ctx, type Flow, type Look, type Rows } from '../text';
import { photo as print, scaleOf, wire } from '../things';

/** The board, the sheet on it, and the clip: how far the lever stands over the top, half the width of the jaw, and where it bites. */
const W = 640, RAD = 17, PX = 30, PY = 62, PW = 580, UNDER = 30, PAD = 26, OVER = 12, JAW = 138, BITE = 100, IN = PW - PAD * 2;

type Tone = readonly [number, number, number];
const clamp = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const smooth = (t: number) => { const v = clamp(t); return v * v * (3 - 2 * v); };
const root = (v: number) => Math.sqrt(Math.max(0, v));
const lay = (c: Ctx, pic: HTMLCanvasElement, x: number, y: number, w: number, h: number, how: GlobalCompositeOperation = 'source-over') => { c.save(); c.globalCompositeOperation = how; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(pic, x, y, w, h); c.restore(); };
/** The shadow of `p` alone. It is thrown from far off to the left, so that the thing itself is not drawn. */
function cast(c: Ctx, p: Path2D, size: number, dx: number, dy: number, a: number) { const T = c.getTransform(), k = scaleOf(c); c.save(); c.shadowColor = `rgba(0,0,0,${a})`; c.shadowBlur = size * k; c.shadowOffsetX = 4000 * T.a + dx * k; c.shadowOffsetY = 4000 * T.b + dy * k; c.translate(-4000, 0); c.fillStyle = '#000'; c.fill(p); c.restore(); }

/* ---------- patterns that repeat without a seam ---------- */

/** Smooth noise on `n` by `n` points that joins up with itself. Each layer has `cells` hills along a side. */
function woven(n: number, r: Rng, list: readonly (readonly [cells: number, amp: number])[]): Float32Array {
	const out = new Float32Array(n * n);
	for (const [m, amp] of list) {
		const V = Float32Array.from({ length: m * m }, () => (r() * 2 - 1) * amp);
		for (let y = 0; y < n; y++) { const v = (y / n) * m, j = Math.floor(v), fy = smooth(v - j), o = (j % m) * m, p = ((j + 1) % m) * m; for (let x = 0; x < n; x++) { const u = (x / n) * m, i = Math.floor(u), i2 = (i + 1) % m, fx = smooth(u - i), a = V[o + i]! + (V[o + i2]! - V[o + i]!) * fx, b = V[p + i]! + (V[p + i2]! - V[p + i]!) * fx; out[y * n + x] = out[y * n + x]! + a + (b - a) * fy; } }
	}
	return out;
}
/** Fills `x`, `y`, `w`, `h` with a tile of `n` points that is `size` units wide. */
function tiled(c: Ctx, tile: HTMLCanvasElement, size: number, x: number, y: number, w: number, h: number, how: GlobalCompositeOperation) {
	const g = c.createPattern(tile, 'repeat'); if (!g) return;
	g.setTransform(new DOMMatrix([size / tile.width, 0, 0, size / tile.width, x, y])); c.save(); c.globalCompositeOperation = how; c.fillStyle = g; c.fillRect(x, y, w, h); c.restore();
}
/** A slow field over a big thing, and its value anywhere. */
function drift(w: number, h: number, r: Rng, q: number, list: readonly (readonly [cell: number, amp: number])[]) {
	const F = field(w + 4 / q, h + 4 / q, q), { a, W: n } = F; for (const [cell, amp] of list) hills(F, r, cell, amp);
	return (x: number, y: number) => { const u = Math.max(0, x * q), v = Math.max(0, y * q), i = Math.floor(u), j = Math.floor(v), s = u - i, o = j * n + i, p = a[o]! + (a[o + 1]! - a[o]!) * s, b = a[o + n]! + (a[o + n + 1]! - a[o + n]!) * s; return p + (b - p) * (v - j); };
}

/* ---------- light ---------- */

const LX = -0.46, LY = -0.6, LZ = 0.655, N = 160;
let glow: Float32Array | null = null;
/** What nickel mirrors, looked up by how its surface leans: a window up on the left, a strip of light on the right, a dim room, and the lit paper below. */
function room(): Float32Array {
	if (glow) return glow;
	const t = new Float32Array(N * N), a: Tone = [0.888, -0.311, 0.339], b: Tone = [LY * a[2] - LZ * a[1], LZ * a[0] - LX * a[2], LX * a[1] - LY * a[0]], dull = 0.42;
	for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
		let x = (i / (N - 1)) * 2 - 1, y = (j / (N - 1)) * 2 - 1, d = x * x + y * y; if (d > 0.995) { const s = Math.sqrt(0.995 / d); x *= s; y *= s; d = 0.995; }
		const z = Math.sqrt(1 - d), rx = 2 * z * x, ry = 2 * z * y, rz = 2 * z * z - 1, p = rx * LX + ry * LY + rz * LZ;
		let e = 0.36 + 0.2 * (-ry * 0.8 - rx * 0.45) + (rz < 0 ? 0.1 * rz : 0.1 * rz);
		if (p > 0.05) { const u = Math.abs(rx * a[0] + ry * a[1] + rz * a[2]) / p, v = Math.abs(rx * b[0] + ry * b[1] + rz * b[2]) / p; e += 0.86 * smooth(1 - (u - 0.34) / dull) * smooth(1 - (v - 0.5) / dull); }
		const s = rx * 0.86 + ry * 0.12 + rz * 0.5; if (s > 0) e += 0.4 * Math.exp(-((1 - s) * (1 - s)) / 0.016);
		t[j * N + i] = Math.max(0.04, e + 0.42 * smooth((ry - 0.55) / 0.4));
	}
	return (glow = t);
}
/** The light that a surface leaning by `nx`, `ny` mirrors. */
function mirrored(t: Float32Array, nx: number, ny: number): number {
	const u = clamp(nx * 79.5 + 79.5, 0, N - 1.01), v = clamp(ny * 79.5 + 79.5, 0, N - 1.01), i = Math.floor(u), s = u - i, o = Math.floor(v) * N + i, a = t[o]! + (t[o + 1]! - t[o]!) * s, b = t[o + N]! + (t[o + N + 1]! - t[o + N]!) * s;
	return a + (b - a) * (v - Math.floor(v));
}
/** Where the light is kept off by something higher, from 1 in the light to 0 in the shade. */
function thrown(F: Field, soft: number): Float32Array {
	const { W: n, H, q, a } = F, out = new Float32Array(n * H), dx = LX / LY, drop = (Math.hypot(1, dx) * LZ) / Math.hypot(LX, LY) / q; let over = new Float32Array(n + 1).fill(-1e6), now = new Float32Array(n + 1).fill(-1e6);
	for (let y = 0; y < H; y++) {
		const o = y * n;
		for (let x = 0; x < n; x++) { const h = a[o + x]!, l = over[x]!, s = l + (over[x + 1]! - l) * (1 - dx) - drop; out[o + x] = 1 - clamp((s - h) / soft); now[x + 1] = s > h ? s : h; }
		const t = over; over = now; now = t;
	}
	return out;
}

/* ---------- the board ---------- */

interface Slab { base: string; dark: string; light: string; raw: string; wood?: boolean }
const BOARDS: Record<string, Slab> = {
	brown: { base: '#664229', dark: '#2a180d', light: '#91653f', raw: '#c0a078' },
	wood: { base: '#a07243', dark: '#54331a', light: '#c69a66', raw: '#d9bb92', wood: true },
	black: { base: '#33302e', dark: '#121110', light: '#57524e', raw: '#8c8278' },
};
/** Pressed fibre or wood with worn, rounded edges, lit point by point. Only what the sheet leaves free is worked out. */
function slab(c: Ctx, x0: number, y0: number, h: number, under: number, seed: string, S: Slab, k: number) {
	const q = Math.min(2, Math.max(1.2, k * 0.86)) * Math.min(1, (1500 / h) ** 0.4), r = rng(seed + ':board'), out = box(x0, y0, W, h, RAD), top = PY + 14, foot = h - under - 26, sideW = PX + 9;
	const all = keep(`board|${[seed, h, under, q, idOf(S)].join('|')}`, [r], () => {
		const size = 190, n = Math.round(size * q), fine = woven(n, r, [[size, 0.34], [Math.round(size / 2.6), 0.32], [Math.round(size / 7), 0.24]]), slow = drift(W, h, r, 0.12, [[150, 0.8], [52, 0.6], [20, 0.4]]), wear = drift(W, h, r, 0.35, [[34, 0.9], [12, 0.7], [5, 0.45]]);
		const B = rgb(S.base), K = rgb(S.dark), L = rgb(S.light), O = rgb(S.raw);
		// Bites out of the edge, most of them near the corners.
		const bites = Array.from({ length: 9 }, (_, i) => { const R = between(r, 3, 9), s = i % 4, t = i < 6 ? (r() < 0.5 ? between(r, 0, 0.09) : between(r, 0.91, 1)) : r(), off = R * between(r, 0.62, 0.9); return [s === 0 ? t * W : s === 1 ? W + off : s === 2 ? t * W : -off, s === 0 ? -off : s === 1 ? t * h : s === 2 ? h + off : t * h, R] as const; });
		const knots = Array.from({ length: Math.ceil(h / 420) }, () => [r() < 0.5 ? between(r, 4, 24) : W - between(r, 4, 24), r() * h, between(r, 3, 5)] as const);
		const part = (px: number, py: number, w: number, ph: number) => {
			const F = field(w, ph, q), { W: iw, H: ih, a } = F, al = new Float32Array(a.length), t = newCanvas(iw, ih), g = t.getContext('2d')!, im = g.createImageData(iw, ih), d = im.data, tone = new Float32Array(a.length), bare = new Float32Array(a.length), i0 = Math.round(px * q), j0 = Math.round(py * q);
			for (let j = 0; j < ih; j++) for (let i = 0; i < iw; i++) {
				const m = j * iw + i, x = (i0 + i) / q, y = (j0 + j) / q, ax = Math.min(x, W - x), ay = Math.min(y, h - y), fx = RAD - ax, fy = RAD - ay, g0 = fine[((j0 + j) % n) * n + ((i0 + i) % n)]!, s0 = slow(x, y);
				let e = fx > 0 && fy > 0 ? RAD - Math.hypot(fx, fy) : Math.min(ax, ay); e -= 0.5 + g0 * 0.35;
				if (e < 14) for (const b of bites) { const z = Math.hypot(x - b[0], y - b[1]) - b[2] - g0 * 0.8; if (z < e) e = z; }
				al[m] = clamp(e * q + 0.5); if (!al[m]) { a[m] = -4; continue; }
				let v = g0 * 0.75 + s0 * 0.55, z = g0 * 0.13;
				if (S.wood) { let u = x * 0.26 + s0 * 3.6; for (const b of knots) { const D = Math.hypot(x - b[0], (y - b[1]) / 3); u += Math.exp(-(D * D) / (b[2] * b[2] * 2)) * 5; } const ring = Math.sin(u * 2.2 + Math.sin(u * 0.7) * 1.4); v = ring * 0.24 + g0 * 0.3 + s0 * 0.42; z = ring * 0.07 + g0 * 0.08; }
				if (e < 15) { const near = Math.exp(-Math.hypot(ax, ay) / 34), w0 = wear(x, y); bare[m] = clamp((1.5 + near * 9 + w0 * 5.5 + g0 * 1.4 - e) / 2.4) * clamp(0.55 + w0 * 1.1 + near); } // corners get the knocks
				tone[m] = v - bare[m]! * g0 * 0.4;
				a[m] = z + (e < 6 ? root(1 - (1 - Math.max(0, e) / 6) ** 2) * 4.4 : 4.4) - bare[m]! * 0.3;
			}
			const s = q * 0.5;
			for (let j = 0; j < ih; j++) for (let i = 0; i < iw; i++) {
				const m = j * iw + i; if (!al[m]) continue;
				const gx = (a[i < iw - 1 ? m + 1 : m]! - a[i ? m - 1 : m]!) * s, gy = (a[j < ih - 1 ? m + iw : m]! - a[j ? m - iw : m]!) * s, l = 1 / Math.sqrt(1 + gx * gx + gy * gy), dif = Math.max(0, (-gx * LX - gy * LY + LZ) * l) / LZ, half = Math.max(0, (-gx * LX - gy * LY + LZ + 1) * l) / 1.819;
				const v = tone[m]!, o = bare[m]!, lum = 0.32 + 0.68 * dif, h4 = half * half * half * half, sp = h4 * h4 * h4 * h4 * h4 * h4 * 26 * (1 - o * 0.8) - 14 * (1 - o), z = m * 4, u = v > 0 ? Math.min(1, v * 0.9) : Math.min(1, -v * 0.95), T = v > 0 ? L : K;
				for (let e = 0; e < 3; e++) { const b = B[e]! + (T[e]! - B[e]!) * u; d[z + e] = (b + (O[e]! * (0.86 + v * 0.3) - b) * o) * lum + sp; } d[z + 3] = al[m] * 255;
			}
			g.putImageData(im, 0, 0); return { t, x: i0 / q, y: j0 / q, w: iw / q, h: ih / q };
		};
		return [part(0, 0, W, top), part(0, foot, W, h - foot), part(0, top - 1, sideW, foot - top + 2), part(W - sideW, top - 1, sideW, foot - top + 2)];
	}, (l) => dots(l.map((e) => e.t)));
	// The edge of the board, which is as thick as a pencil lead, shows along the bottom.
	shade(c, out, 15, S.dark); c.save(); c.translate(0.6, 2.6); c.fillStyle = mix(S.dark, '#000000', 0.35); c.fill(box(x0 + 1, y0 + 6, W - 2, h - 6.6, RAD)); c.restore();
	c.save(); c.fillStyle = S.dark; c.fillRect(x0 + sideW - 3, y0 + top - 3, W - sideW * 2 + 6, foot - top + 6); c.restore();
	for (const e of all) lay(c, e.t, x0 + e.x, y0 + e.y, e.w, e.h);
	// Scratches and a pencil that slipped, where the board shows.
	c.save(); c.clip(out); c.lineCap = 'round';
	for (let i = 0; i < 46; i++) { const s = r(), X = x0 + (s < 0.3 ? between(r, 3, PX) : s < 0.6 ? W - between(r, 3, PX) : r() * W), Y = y0 + (s < 0.6 ? r() * h : s < 0.88 ? between(r, 4, PY) : h - between(r, 3, UNDER)), a = between(r, -1.9, -0.9) + (r() < 0.3 ? 1.4 : 0), l = between(r, 4, 34); c.strokeStyle = rgba(r() < 0.72 ? S.raw : S.dark, between(r, 0.1, 0.42)); c.lineWidth = between(r, 0.3, 0.9); c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + Math.cos(a) * l * 0.5 + between(r, -1.5, 1.5), Y + Math.sin(a) * l * 0.5, X + Math.cos(a) * l, Y + Math.sin(a) * l); c.stroke(); }
	const sh = c.createLinearGradient(x0, y0, x0 + W * 0.7, y0 + Math.min(h, 900) * 0.7); sh.addColorStop(0, 'rgba(255,238,214,0.2)'); sh.addColorStop(0.3, 'rgba(255,238,214,0.09)'); sh.addColorStop(0.75, 'rgba(255,238,214,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.12)'); c.fillStyle = sh; c.fillRect(x0, y0, W, h); c.restore();
}

/* ---------- the clip ---------- */

/** Heights of the top plate from the end of the lever (0) to the jaw: a rolled end, a dip for the thumb, a hump over the pin, a slope, and the lip that bites. */
const RISE: readonly Pt[] = [[0, 13.4], [5, 16.4], [11, 16], [24, 13.2], [35, 13.8], [44, 17.4], [51, 18.6], [58, 17.2], [68, 10.6], [77, 7.4], [88, 6.6], [100, 6.3], [105, 5.4], [109, 3.4], [112, 0.4]];
function curve(v: number): number {
	let i = 0; while (i < RISE.length - 2 && v > RISE[i + 1]![0]) i++;
	const p1 = RISE[i]!, p2 = RISE[i + 1]!, p0 = RISE[i - 1] ?? p1, p3 = RISE[i + 2] ?? p2, w = p2[0] - p1[0], t = clamp((v - p1[0]) / w), m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0])) * w, m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0])) * w, t2 = t * t, t3 = t2 * t;
	return p1[1] * (2 * t3 - 3 * t2 + 1) + m1 * (t3 - 2 * t2 + t) + p2[1] * (3 * t2 - 2 * t3) + m2 * (t3 - t2);
}
const PIN = 51, HOLE = 20, TAB = 50, CW = JAW * 2 + 16, CH = OVER + BITE + 8, CX = CW / 2;
/** The plate one presses: a tab with a hole to hang it by, shoulders, and a jaw that goes across the sheet. */
function plate(dx = 0, dy = 0): Path2D {
	const p = new Path2D(), x = CX + dx, y = 2 + dy, s = (u: number, v: number): Pt => [x + u, y + v];
	p.moveTo(...s(-TAB + 15, 0)); p.quadraticCurveTo(...s(0, -1.6), ...s(TAB - 15, 0)); p.quadraticCurveTo(...s(TAB - 1, 0.6), ...s(TAB, 16)); p.lineTo(...s(TAB, 55)); p.bezierCurveTo(...s(TAB, 68), ...s(TAB + 8, 72), ...s(TAB + 24, 72.5)); p.lineTo(...s(JAW - 9, 74)); p.quadraticCurveTo(...s(JAW, 74), ...s(JAW, 84)); p.lineTo(...s(JAW, 105)); p.quadraticCurveTo(...s(JAW, 112), ...s(JAW - 7, 112));
	p.lineTo(...s(-JAW + 7, 112)); p.quadraticCurveTo(...s(-JAW, 112), ...s(-JAW, 105)); p.lineTo(...s(-JAW, 84)); p.quadraticCurveTo(...s(-JAW, 74), ...s(-JAW + 9, 74)); p.lineTo(...s(-TAB - 24, 72.5)); p.bezierCurveTo(...s(-TAB - 8, 72), ...s(-TAB, 68), ...s(-TAB, 55)); p.lineTo(...s(-TAB, 16)); p.quadraticCurveTo(...s(-TAB + 1, 0.6), ...s(-TAB + 15, 0)); p.closePath();
	p.moveTo(x + 6.6, y + HOLE); p.arc(x, y + HOLE, 6.6, 0, 6.2832, true); p.closePath();
	return p;
}
const back = (dx = 0, dy = 0) => box(CX - 112 + dx, 32 + dy, 224, 56, 8);
/** Nickel-plated steel: a plate riveted to the board, a pin with two springs on it, and the plate that they press down on the paper. */
function clip(c: Ctx, x: number, y: number, seed: string, k: number, paper: string) {
	const q = Math.min(3.2, Math.max(1.8, k * 1.2)), t = keep(`clip|${q}|${paper}|${seed}`, [], () => {
		const r = rng(seed + ':clip'), F = field(CW, CH, q), { W: n, H: m, a } = F, main = mask(CW, CH, q, (g) => g.fill(plate())), rim = soften(mask(CW, CH, q, (g) => g.fill(plate())), 1.5), low = mask(CW, CH, q, (g) => g.fill(back())), lowR = soften(mask(CW, CH, q, (g) => g.fill(back())), 0.9), see = new Float32Array(a.length), dirt = new Float32Array(a.length);
		const lie = drift(CW, CH, r, 0.4, [[60, 0.8], [22, 0.3], [9, 0.1]]), blot = drift(CW, CH, r, 1.4, [[30, 0.8], [9, 0.7], [3, 0.55], [1.5, 0.4]]), hair = woven(256, r, [[256, 0.5], [128, 0.35], [40, 0.3]]), prof = Float32Array.from({ length: m }, (_, j) => curve(j / q - 2));
		for (let j = 0; j < m; j++) {
			const v = j / q - 2;
			for (let i = 0; i < n; i++) {
				const o = j * n + i, u = i / q - CX, au = Math.abs(u); let z = 0, s = low.a[o]!;
				if (s) z = 0.6 + root(lowR.a[o]! * 1.6 - 0.6) * 1.5;
				// Rivets.
				const d = Math.hypot(au - 101, v - 44) / 5.6; if (d < 1) z = Math.max(z, 2 + root(1 - d * d) * 2.7); else if (d < 1.35) { z -= 0.5 * (1 - (d - 1) / 0.35); dirt[o] = 0.5; }
				if (au > TAB - 6 && au < 93) {
					const dv = v - PIN;
					if (au < 78) { const pitch = 3.7, e = (au - TAB + dv * 0.07) / pitch, w = (e - Math.floor(e)) * 2 - 1, R = 9.4, h = root(1 - (dv / R) ** 2) * R, one = root(1 - w * w); if (Math.abs(dv) < R) { z = Math.max(z, 3.4 + h + one * 1.9 - 1.9); dirt[o] = Math.max(dirt[o]!, (1 - one) * 0.95); s = 1; } const leg = Math.abs(au - 74.5 - (dv + 9) * 0.12) / 1.9; if (dv < -4 && dv > -19 && leg < 1) z = Math.max(z, 3 + root(1 - leg * leg) * 1.9 + (dv + 19) * 0.35); }
					else { const t = Math.abs(au - 81.5) / 2.9, up2 = root(1 - ((v - 53) / 16) ** 2); if (t < 1 && up2 > 0) z = Math.max(z, up2 * 14 * (0.86 + 0.14 * root(1 - t * t))); const e = Math.abs(dv) / 4.4; if (au > 84 && au < 89 && e < 1) z = Math.max(z, 6 + root(1 - e * e) * 4.4 * root(1 - ((au - 84) / 5) ** 4)); }
				}
				const t = main.a[o]!;
				if (t) {
					let h = prof[j]! + lie(i / q, j / q) * 0.55; const e = rim.a[o]! * 2 - 1; h -= (1 - (e > 0 ? root(e) : 0)) * 2.4;
					const bead = au < 112 ? 0 : au - 112; h += 1.5 * Math.exp(-(((v - 89) ** 2 + bead * bead) / 7.5)); // a rib pressed into the jaw to stiffen it
					const dish = Math.hypot(u / 1.75, v - 27) / 20; if (dish < 1) h -= (1 - dish * dish) ** 2 * 1.5;
					z += (h - z) * t; dirt[o] = dirt[o]! * (1 - t) + 0.22 * t * (1 - clamp(e)); s = Math.max(s, t);
				}
				a[o] = z; see[o] = s;
			}
		}
		// Dark in the hollows, with rust where the plating has gone.
		const under = soften({ ...F, a: a.slice() }, 2.6), sun = thrown(F, 1.6), G = room(), P = rgb(paper), t = newCanvas(n, m), g = t.getContext('2d')!, im = g.createImageData(n, m), D = im.data, sc = q * 0.5, ramp: Tone[] = [[15, 14, 14], [92, 90, 87], [196, 193, 187], [255, 255, 253]], at = [0, 0.32, 0.72, 1.06], rust: Tone = [92, 47, 21];
		for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
			const o = j * n + i, al = see[o]!; if (!al) continue;
			const u = i / q - CX, v = j / q - 2, ho = ((j * 3) & 255) * 256, hi = (i >> 4) & 255, hf = (i & 15) / 16, hr = (hair[ho + hi]! * (1 - hf) + hair[ho + ((hi + 1) & 255)]! * hf) * 0.014, gx = (a[i < n - 1 ? o + 1 : o]! - a[i ? o - 1 : o]!) * sc + u * 0.0021, gy = (a[j < m - 1 ? o + n : o]! - a[j ? o - n : o]!) * sc + hr + (v - 60) * 0.0014, l = 1 / Math.sqrt(1 + gx * gx + gy * gy), nx = -gx * l, ny = -gy * l, dif = Math.max(0, nx * LX + ny * LY + l * LZ) / LZ;
			const pit = clamp((under.a[o]! - a[o]!) * 0.3), b = blot(i / q, j / q), old = clamp((b - 0.62) * 1.7 + pit * 0.75 + dirt[o]! * 0.62 + (1 - main.a[o]!) * 0.1), e = (mirrored(G, nx, ny) * 0.8 + dif * 0.14) * (0.36 + 0.64 * sun[o]!) * (1 - pit * 0.55) * (1 + b * 0.05);
			let w = 0; while (w < 2 && e > at[w + 1]!) w++; const f0 = clamp((e - at[w]!) / (at[w + 1]! - at[w]!)), A = ramp[w]!, B = ramp[w + 1]!, warm = clamp((ny - 0.2) * 1.5) * main.a[o]! * (v > 58 ? 0.55 : 0.2), z = o * 4;
			for (let e3 = 0; e3 < 3; e3++) { let p = A[e3]! + (B[e3]! - A[e3]!) * f0; p += (P[e3]! * Math.min(1, e * 1.15) - p) * warm; D[z + e3] = p + (rust[e3]! * (0.35 + dif * 0.65) - p) * old * 0.72; }
			D[z + 3] = al * 255;
		}
		g.putImageData(im, 0, 0); return t;
	});
	// Its shadow: long under the lever, short where the jaw touches.
	const X = x - CX, Y = y - OVER - 2, jaw = box(x - JAW + 1, y + BITE - 26, JAW * 2 - 2, 26, 5);
	cast(c, back(X, Y), 4, 1, 1.8, 0.6); cast(c, plate(X, Y), 13, 5, 9, 0.42); cast(c, jaw, 3, 1.2, 2.2, 0.62); cast(c, jaw, 9, 3, 5, 0.4);
	lay(c, t, X, Y, t.width / q, t.height / q);
}

/* ---------- paper ---------- */

interface Stock { base: string; dark: string; light: string; ink: string }
const STOCK: Record<string, Stock> = {
	white: { base: '#f1ecdf', dark: '#a8956c', light: '#fffef8', ink: '#2b3440' }, yellow: { base: '#ecdca0', dark: '#a07a30', light: '#fff8d6', ink: '#33302a' }, green: { base: '#cfdcc0', dark: '#6f8050', light: '#f3faea', ink: '#22382c' },
	pink: { base: '#ecccc4', dark: '#a4685c', light: '#fff0ec', ink: '#43262a' }, blue: { base: '#c9d7de', dark: '#637a88', light: '#f0f8fc', ink: '#22314a' }, brown: { base: '#cfb286', dark: '#78552a', light: '#ecd9b4', ink: '#33241a' },
};
/** The tooth of paper, lit, in a tile of 96 units that joins up with itself. */
function tooth(k: number, seed: string): HTMLCanvasElement {
	const n = Math.round(96 * Math.min(2.4, Math.max(1, k))), q = n / 96, a = woven(n, rng(seed + ':tooth'), [[44, 0.04], [19, 0.045], [8, 0.05]]), F = field((n + 2) / q, (n + 2) / q, q), out = newCanvas(n, n);
	for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) F.a[j * F.W + i] = a[((j + n - 1) % n) * n + ((i + n - 1) % n)]!;
	out.getContext('2d')!.drawImage(shading(F), -1, -1); return out;
}
/** Grain and fibres in the pulp, as a tile. */
function pulp(S: Stock, seed: string): HTMLCanvasElement {
	const n = 256, t = newCanvas(n, n), g = t.getContext('2d')!, im = g.createImageData(n, n), r = rng(seed + ':pulp'), D = rgb(S.dark), L = rgb(S.light);
	for (let i = 0; i < n * n; i++) { const v = r() * 2 - 1, p = v < 0 ? D : L; im.data[i * 4] = p[0]; im.data[i * 4 + 1] = p[1]; im.data[i * 4 + 2] = p[2]; im.data[i * 4 + 3] = Math.abs(v) ** 1.7 * 44; }
	g.putImageData(im, 0, 0); g.lineCap = 'round';
	for (let i = 0; i < 26; i++) { const x = r() * n, y = r() * n, a = r() * 3.14, l = between(r, 6, 22), b = between(r, -5, 5); g.strokeStyle = rgba(r() < 0.6 ? S.dark : S.light, between(r, 0.1, 0.3)); g.lineWidth = between(r, 0.5, 1.2); for (const u of [0, n, -n]) for (const v of [0, n, -n]) { g.beginPath(); g.moveTo(x + u, y + v); g.quadraticCurveTo(x + u + Math.cos(a) * l * 0.5 + b, y + v + Math.sin(a) * l * 0.5 - b, x + u + Math.cos(a) * l, y + v + Math.sin(a) * l); g.stroke(); } }
	return t;
}
interface Leaf { stock: Stock; low?: boolean; tooth: HTMLCanvasElement; pulp: HTMLCanvasElement; write?: () => void; shape?: (F: Field, r: Rng) => void }
/** A sheet of paper. Its colour and its waves are worked out small and its tooth is a tile, so a long one stays quick. */
function leaf(c: Ctx, p: Path2D, x: number, y: number, w: number, h: number, seed: string, o: Leaf) {
	const { stock: S } = o, r = rng(seed + ':leaf'), D = rgb(S.dark);
	c.save(); c.clip(p);
	// Of a sheet that lies under another one, only the edges and the corner that shows are drawn.
	if (o.low) { const see = new Path2D(), l = x + 34, t = y + 34, e = x + w - 34, b = y + h - 34; see.rect(x - 9, y - 9, w + 18, h + 18); see.moveTo(l, t); see.lineTo(l, b); see.lineTo(e - 160, b); see.lineTo(e - 160, b - 160); see.lineTo(e, b - 160); see.lineTo(e, t); see.closePath(); c.clip(see, 'evenodd'); }
	c.fillStyle = S.base; c.fillRect(x - 4, y - 4, w + 8, h + 8);
	const id = [seed, w, h, !!o.low].join('|'), t = keep(`leaf|${id}|${S.dark}`, [r], () => {
		const q = 0.4, slow = field(w, h, q), t = newCanvas(slow.W, slow.H), g = t.getContext('2d')!, im = g.createImageData(slow.W, slow.H); hills(slow, r, 190, 0.6); hills(slow, r, 60, 0.45); hills(slow, r, 20, 0.28); hills(slow, r, 7, 0.2);
		for (let j = 0; j < slow.H; j++) for (let i = 0; i < slow.W; i++) { const n = j * slow.W + i, v = slow.a[n]!, u = i / q, z = j / q, e = Math.min(u, w - u, (h - z) * 0.8, z), a = clamp(Math.max(0, v * 0.26) + (0.26 + v * 0.35) * Math.exp(-e / 13) + 0.13 * Math.exp(-e / 52)); im.data[n * 4] = D[0]; im.data[n * 4 + 1] = D[1]; im.data[n * 4 + 2] = D[2]; im.data[n * 4 + 3] = a * 255; }
		g.putImageData(im, 0, 0); return t;
	});
	lay(c, t, x, y, w, h); tiled(c, o.pulp, 170, x, y, w, h, 'source-over');
	o.write?.();
	const light = keep(`leaf light|${id}`, [r], () => { const F = field(w, h, o.low ? 0.4 : 0.7); hills(F, r, 260, 8); hills(F, r, 96, 1.6); hills(F, r, 36, 0.26); o.shape?.(F, r); return shading(F); });
	lay(c, light, x, y, w, h, 'hard-light'); tiled(c, o.tooth, 96, x, y, w, h, 'hard-light');
	// The cut edge catches the light above and is dark below.
	c.lineWidth = 1.3; c.translate(0.45, 0.45); c.strokeStyle = 'rgba(255,255,255,0.55)'; c.stroke(p); c.translate(-0.95, -0.95); c.strokeStyle = 'rgba(40,28,12,0.3)'; c.stroke(p); c.restore();
}

/* ---------- the photograph ---------- */

/** Stands in when the note gives no picture: somebody in a hospital gown who turned his head while the shutter was open, with the number of the record on a slate. */
function sitter(w: number, h: number, no: string): HTMLCanvasElement {
	const Q = 100, hh = (Q * h) / w, q = w / Q, r = rng('sitter'), still = newCanvas(w, h), s = still.getContext('2d')!, y0 = hh - 120;
	const wall = s.createRadialGradient(w * 0.34, h * 0.3, w * 0.1, w * 0.5, h * 0.5, w * 0.95); wall.addColorStop(0, '#c4c4c4'); wall.addColorStop(0.6, '#989898'); wall.addColorStop(1, '#4c4c4c'); s.fillStyle = wall; s.fillRect(0, 0, w, h);
	const plaster = field(Q, hh, 1.6); hills(plaster, r, 34, 1.6); hills(plaster, r, 9, 0.22); lay(s, shading(plaster), 0, 0, w, h, 'hard-light');
	// The scale painted on the wall to measure people by, and his shadow on it.
	s.save(); s.scale(q, q); s.strokeStyle = 'rgba(20,20,20,0.55)'; for (let i = 0; i < 14; i++) { const v = y0 + 6 + i * 9; s.lineWidth = i % 2 ? 0.35 : 0.7; s.beginPath(); s.moveTo(Q, v); s.lineTo(i % 2 ? 91 : 84, v); s.stroke(); } s.restore();
	const cx = 49, cy = y0 + 45, shadow = new Path2D(); shadow.ellipse(cx + 9, cy + 9, 19, 27, 0, 0, 6.29); shadow.rect(cx, cy + 20, 26, 30); s.save(); s.scale(q, q); cast(s, shadow, 14, 0, 0, 0.5); s.restore();
	const at = (F: Field, x: number, y: number, rx: number, ry: number, z: number) => { for (let j = Math.max(0, Math.floor((y - ry * 3) * F.q)); j < Math.min(F.H, (y + ry * 3) * F.q); j++) for (let i = Math.max(0, Math.floor((x - rx * 3) * F.q)); i < Math.min(F.W, (x + rx * 3) * F.q); i++) { const u = (i / F.q - x) / rx, v = (j / F.q - y) / ry; F.a[j * F.W + i] = F.a[j * F.W + i]! + z * Math.exp(-(u * u + v * v)); } };
	const copy = (F: Field): Field => ({ ...F, a: F.a.slice() });
	const G = field(Q, hh, q), see = mask(Q, hh, q, (g) => { g.beginPath(); g.moveTo(3, hh + 2); g.bezierCurveTo(4, y0 + 98, 13, y0 + 89, 37, y0 + 81); g.quadraticCurveTo(49, y0 + 93, 61, y0 + 81); g.bezierCurveTo(85, y0 + 89, 95, y0 + 98, 97, hh + 2); g.closePath(); g.fill(); }), wide = soften(copy(see), 7);
	for (let i = 0; i < G.a.length; i++) G.a[i] = root(wide.a[i]!) * 15; for (let i = 0; i < 24; i++) { const u = between(r, 8, 92), t = (u - 49) * 0.6; ridge(G, 49 + t * 0.75, y0 + 80, 49 + t * 1.75, hh + 8, between(r, 0.5, 1.5) * (i % 2 ? 1 : -1), between(r, 1.6, 4), between(r, -3, 3)); } hills(G, r, 13, 1.4); soften(G, 0.8);
	for (let i = 0; i < 40; i++) at(G, 37 + i * 0.6, y0 + 82 + Math.sin((i / 39) * 3.1416) * 5.4, 1, 1, 1); // the hem at the neck
	const neck = mask(Q, hh, q, (g) => { g.beginPath(); g.moveTo(39.5, y0 + 70); g.quadraticCurveTo(39, y0 + 78, 34, y0 + 86); g.lineTo(64, y0 + 86); g.quadraticCurveTo(59, y0 + 78, 58.5, y0 + 70); g.quadraticCurveTo(49, y0 + 58, 39.5, y0 + 70); g.closePath(); g.fill(); }), NF = soften(copy(neck), 5); for (let i = 0; i < NF.a.length; i++) NF.a[i] = root(NF.a[i]!) * 9;
	at(NF, 43, y0 + 76, 2, 9, 1.2); at(NF, 55, y0 + 76, 2, 9, 1.2); lay(s, solid(NF, neck, (_, x, y) => { const l = 150 * clamp(0.62 + (y - y0 - 68) / 26 - (x - 49) / 60, 0.45, 1); return [l, l, l]; }, { shine: 0.03, fill: 0.3 }), 0, 0, w, h); lay(s, solid(G, see, '#c2c2c2', { shine: 0.03, fill: 0.3, hollow: 0.05, hollowR: 5 }), 0, 0, w, h);
	if (no) { s.save(); s.scale(q, q); s.translate(49, y0 + 107); s.rotate(0.025); s.strokeStyle = '#3a3a3a'; s.lineWidth = 0.6; s.beginPath(); s.moveTo(-18, -7); s.lineTo(-12, -24); s.moveTo(18, -7); s.lineTo(12, -24); s.stroke(); const b = box(-23, -8, 46, 16, 1); shade(s, b, 3); s.fillStyle = '#2b2b2b'; s.fill(b); s.lineWidth = 1; s.strokeStyle = '#8d8d8d'; s.stroke(b); s.font = font('HM Marker', 100); line(s, no, 0, 4.2, 'HM Marker', Math.min(12, 3900 / s.measureText(no).width), '#e4e4e4', { align: 'center' }); s.restore(); }
	// The head: short-haired, with deep sockets.
	const F = field(Q, hh, q), skull = (g: Ctx) => { g.beginPath(); g.moveTo(cx, cy - 27); g.bezierCurveTo(cx + 15, cy - 27, cx + 19.5, cy - 15, cx + 18, cy - 1); g.bezierCurveTo(cx + 17.4, cy + 12, cx + 10.5, cy + 25, cx, cy + 26); g.bezierCurveTo(cx - 10.5, cy + 25, cx - 17.4, cy + 12, cx - 18, cy - 1); g.bezierCurveTo(cx - 19.5, cy - 15, cx - 15, cy - 27, cx, cy - 27); g.closePath(); g.fill(); for (const e of [-1, 1]) { g.beginPath(); g.ellipse(cx + e * 18.4, cy + 2.5, 2.4, 5.2, e * 0.15, 0, 6.29); g.fill(); } }, hs = mask(Q, hh, q, skull), round = soften(copy(hs), 6.5);
	for (let i = 0; i < F.a.length; i++) F.a[i] = root(round.a[i]! * 1.25 - 0.25) * 19;
	for (const e of [-1, 1]) { at(F, cx + e * 7.4, cy - 0.5, 4, 2.6, -3.4); at(F, cx + e * 7.4, cy - 5, 4.6, 1.5, 1.5); at(F, cx + e * 11, cy + 6, 3.8, 3, 1.2); } at(F, cx, cy + 3, 1.8, 5.6, 2.9); at(F, cx, cy + 7.4, 2.8, 2, 2); at(F, cx, cy + 14.2, 5.4, 0.8, -1.3); at(F, cx, cy + 16.6, 4, 1.3, 1); at(F, cx, cy + 22, 4, 3, 1.3);
	const hair = drift(Q, hh, r, 2, [[9, 1.2], [3, 0.8], [1.4, 0.7]]), head = solid(F, hs, (_, x, y) => { const u = Math.abs(x - cx), v = Math.hypot(u / 16.4, (y - cy - 3) / 21) + hair(x, y) * 0.05, dark = smooth((v - 0.92) / 0.14) * smooth((cy + 1 - y) / 5) * smooth((18.6 - u) / 1.2), eye = Math.min(1, Math.exp(-(((u - 7.4) / 2.6) ** 2 + ((y - cy - 0.2) / 1.2) ** 2)) * 1.3), mouth = Math.exp(-(((x - cx) / 5.2) ** 4 + ((y - cy - 14.2) / 0.7) ** 2)), l = 176 * (1 - dark * 0.8 + dark * hair(x, y) * 0.1) * (1 - eye * 0.85) * (1 - mouth * 0.55) * (1 - 0.14 * smooth((y - cy - 8) / 12)); return [l, l, l]; }, { shine: 0.05, gloss: 9, fill: 0.27, hollow: 0.06, hollowR: 4 });
	// Many short exposures on top of each other: he looked at the lens for most of the time, then he did not.
	const out = newCanvas(w, h), g = out.getContext('2d')!, shot = newCanvas(w, h), e = shot.getContext('2d')!, m = 18; let sum = 0;
	for (let i = 0; i <= m; i++) { const u = (i / m) * 2 - 1, much = 0.42 + 3.1 * Math.exp(-(((u + 0.72) / 0.16) ** 2)) + 1.9 * Math.exp(-(((u - 0.86) / 0.13) ** 2)); e.drawImage(still, 0, 0); e.save(); e.translate(w * (0.51 + u * 0.075), h * (0.5 + 0.016 * u)); e.rotate(u * 0.1); e.scale(1 - Math.max(0, u) * 0.1, 1); e.drawImage(head, -w / 2, -h / 2, w, h); e.restore(); sum += much; g.globalAlpha = much / sum; g.drawImage(shot, 0, 0); }
	g.globalAlpha = 1; const grit = field(Q, hh, Math.min(4, q)); hills(grit, r, 0.8, 0.045); lay(g, shading(grit), 0, 0, w, h, 'hard-light');
	return out;
}

/* ---------- ink ---------- */

/** What a rubber stamp leaves: letters in a frame on as many lines as they need, thin in the middle and heavy at the rim. */
function stamped(c: Ctx, R: Rows, x: number, y: number, rot: number, color: string, seed: string) {
	const q = Math.min(4, scaleOf(c)), s = R.size, wide = Math.max(...R.rows.map((t) => line(c, t, -9000, 0, R.family, s, color, { track: R.track }))), w = wide + s * 0.9 + 6, h = s * 1.36 + R.extra + 6, t = keep(`stamp|${[seed, q, color, R.family, s, w, h, ...R.rows].join('|')}`, [], () => {
		const t = newCanvas(w * q, h * q), g = t.getContext('2d')!; g.scale(q, q);
		g.strokeStyle = color; g.lineWidth = s * 0.09; g.stroke(box(3 + s * 0.05, 3 + s * 0.05, w - 6 - s * 0.1, h - 6 - s * 0.1, s * 0.12)); put(g, R, w / 2, 3 + s * 1.045, color, { align: 'center' });
		const r = rng(seed + ':stamp'), F = field(w, h, Math.min(2.4, q)), n = newCanvas(F.W, F.H), e = n.getContext('2d')!, im = e.createImageData(F.W, F.H); hills(F, r, 46, 0.75); hills(F, r, 12, 0.5); hills(F, r, 2.4, 0.75); hills(F, r, 1.1, 0.4);
		for (let i = 0; i < F.a.length; i++) im.data[i * 4 + 3] = clamp(F.a[i]! * 1.35 - 0.12, 0, 0.92) * 255; e.putImageData(im, 0, 0); g.globalCompositeOperation = 'destination-out'; g.imageSmoothingEnabled = true; g.drawImage(n, 0, 0, w, h); return t;
	});
	c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = 0.86; lay(c, t, -w / 2, -h / 2, w, h, 'multiply'); c.restore();
}
/** Tape from a hand punch: soft plastic with letters pushed up from below, white where it was stretched. */
function tape(c: Ctx, x: number, y: number, t: string, size: number, color: string, seed: string) {
	const w = letters(t).length * size * 0.92 + size * 1.1, h = size * 1.62, q = Math.min(4, Math.max(2, scaleOf(c) * 1.4)), r = rng(seed + t), pts: Pt[] = [[1, 1], [w - 1, 1.3], [w - 0.4, h * 0.5], [w - 1.4, h - 1], [1.2, h - 1.2], [0.6, h * 0.45]], p = path(pts), say = (g: Ctx) => { letters(t).forEach((ch, i) => line(g, ch, size * (1 + i * 0.92), h * 0.5 + size * 0.36, 'HM Sans', size, '#000', { align: 'center', weight: 700 })); };
	const strip = keep(`tape|${[q, size, color, seed, t].join('|')}`, [r], () => {
		const see = mask(w, h, q, (g) => g.fill(p)), F = soften(mask(w, h, q, (g) => g.fill(p)), 0.6), word = soften(mask(w, h, q, say), 0.35), near = soften(mask(w, h, q, say), 1), B = rgb(color), white: Tone = [238, 234, 224];
		for (let i = 0; i < F.a.length; i++) F.a[i] = F.a[i]! * 1.3 + root(near.a[i]!) * 1; hills(F, r, 26, 0.8);
		return solid(F, see, (i) => { const v = clamp(word.a[i]! * 1.35), u = 0.1 * near.a[i]!; return [B[0] + (white[0] - B[0]) * Math.max(v, u), B[1] + (white[1] - B[1]) * Math.max(v, u), B[2] + (white[2] - B[2]) * Math.max(v, u)]; }, { shine: 0.3, gloss: 22, fill: 0.42 });
	});
	c.save(); c.translate(x, y); c.rotate(between(r, -0.012, 0.012)); cast(c, p, 2.6, 0.5, 1.1, 0.6);
	lay(c, strip, 0, 0, w, h); c.restore();
}

/* ---------- reading ---------- */

/** `rows`, but the short words round a very long one share their lines instead of having one each. */
function lines(m: Ctx, t: string, family: string, width: number, max: number, o: Parameters<typeof rows>[5] = {}): Rows {
	const R = rows(m, t, family, width, max, o), out: string[] = []; if (R.rows.length < 3) return R;
	for (const q of R.rows) { const a = out[out.length - 1], b = `${a} ${q}`; m.font = font(family, R.size, R.weight, R.italic); if (a !== undefined && m.measureText(b).width + b.length * R.track * R.size <= width) out[out.length - 1] = b; else out.push(q); }
	return { ...R, rows: out, extra: R.lead * (out.length - 1) };
}

interface Cell { a: string; b: string }
type Part = { k: 'cells'; list: Cell[] } | { k: 'ticks'; list: { on: boolean; t: string }[] } | { k: 'head'; t: string } | { k: 'notes'; t: string };
/** Reads the text line by line: "Pulse: none" fills in a box, "[x] Restrained" is a box to tick, "# Night" starts a new part, and the rest is written on the lines. */
function parts(src: string): Part[] {
	const out: Part[] = []; let buf: string[] = [], text = false;
	const flush = () => { const t = buf.join('\n').trim(); if (t) out.push({ k: 'notes', t }); buf = []; };
	for (const raw of src.split('\n')) {
		const l = raw.trim().replace(/^((?:[-*+]\s+)?)(\*\*|__)([^*_:]{1,32})(?::\2|\2:)\s*/, '$1$3: '), tick = /^(?:[-*+]\s+)?\[([ xXvV\u2713\u2714/-]?)\]\s+(\S.*)$/.exec(l), head = /^#{1,6}\s+(\S.*)$/.exec(l), pair = /^(?:[-*+]\s+)?([^\s:#>|[][^:|]{0,31}):\s+(\S.*)$/.exec(l), last = out[out.length - 1];
		if (tick) { flush(); const it = { on: /[^ /-]/.test(tick[1]!), t: tick[2]! }, q = out[out.length - 1]; if (q?.k === 'ticks') q.list.push(it); else out.push({ k: 'ticks', list: [it] }); text = false; }
		else if (head) { flush(); out.push({ k: 'head', t: head[1]! }); text = false; }
		// A short label and a short answer. A line in the middle of a paragraph is not one, nor is a whole sentence.
		else if (pair && !text && pair[1]!.split(/\s+/).length < 5 && pair[2]!.length <= 52 && !(/[.?!\u2026]["\u201d*_]*$/.test(pair[2]!) && pair[2]!.split(/\s+/).length > 4) && !/^["'\u201c\u2018]/.test(pair[2]!)) { flush(); const it = { a: pair[1]!, b: pair[2]! }, q = buf.length ? last : out[out.length - 1]; if (q?.k === 'cells') q.list.push(it); else out.push({ k: 'cells', list: [it] }); }
		else { buf.push(raw); text = !!l; }
	}
	flush(); return out;
}
/** The writer's words in a box, in runes or shifted when the note asks for that. */
const words = (H: Handout, t: string): Run[] => (t.trim() ? body({ ...H, body: '# ' + t.trim() })[0]?.runs ?? [] : []);
/** Moves every line onto the next free rule. */
function ruled(q: Flow, lead: number): Flow {
	let n = 0, end = 0; const lines = q.lines.map((l) => { if (l.y - end > lead * 0.4) n++; const d = n * lead - l.y; end = l.y + l.h; n++; return { ...l, y: l.y + d, h: lead, items: l.items.map((i) => ({ ...i, y: i.y + d })) }; });
	return { ...q, lines, h: n * lead };
}

/** Words in strips of `n` letters at most. */
function strips(t: string, n: number): string[] {
	const out: string[] = [];
	for (const w of t.split(/\s+/)) for (let q = letters(w); q.length; q = q.slice(n)) { const part = q.slice(0, n).join(''), a = out[out.length - 1]; if (a !== undefined && letters(a).length + q.length < n) out[out.length - 1] = `${a} ${part}`; else out.push(part); }
	return out;
}

type Draw = (c: Ctx, k: number) => void;
export const record: Style = {
	id: 'record', name: 'Clipboard record', free: false, about: 'A filled-in form on a worn clipboard with a steel clip, for a hospital, a police station or an inspector.',
	fields: [
		['title', 'what the form is, in large print'], ['from', 'the hospital, station or office'], ['name', 'who or what it is about'], ['number', 'the number of the record, in red'], ['date', 'when'], ['image', 'a photo held on with a paper clip', 'picture'], ['emblem', 'printed beside the title; an emblem, or one or two letters', 'emblem'],
		['stamp', 'what the rubber stamp says'], ['sign', 'who signed it, or no'], ['label', 'punched into a strip of tape on the board'], ['hand', 'typed, or a handwriting: plain, flowing, scrawl, old or formal', ['plain', 'typed', 'flowing', 'scrawl', 'old', 'formal']], ['ink', 'blue, black, brown, green, red or violet', ['blue', 'black', 'brown', 'green', 'red', 'violet']],
		['colour', 'the paper: white, yellow, green, pink, blue or brown', ['white', 'yellow', 'green', 'pink', 'blue', 'brown']], ['board', 'brown, wood or black', ['brown', 'wood', 'black']],
	],
	sample: {
		fields: { title: 'Admission Record', from: 'Merrow Quay Infirmary', name: 'Unknown man, about 40', number: '0417', date: '9 Feb 1953', image: '', emblem: 'anchor', stamp: 'DECEASED', sign: 'Ada Pell', label: 'WARD 9', hand: 'plain', ink: 'blue' },
		body: 'Pulse: none\nWeight: 71 kg\nBrought in: 02:10\nBed: 4\n\n[x] Restrained\n[ ] Breathing\n[x] Talking\n\n# Night notes\n\nTaken from the river and pronounced dead at 02:40. At 03:15 he asked me for a glass of water.\n\nHe is polite. Every night he reads out four names, always in the same order. The first three were patients here, and they died **in that order**.\n\nThe fourth name is mine.',
	},
	make(H, m) {
		const z = zoom(H), S = tint(H, STOCK, 'white'), pen = mix(ink(H, 'blue'), '#000000', S === STOCK.brown ? 0.35 : 0.08), typed = /^type/i.test(f(H, 'hand')), hd = own(HANDS, f(H, 'hand', 'plain'), 'plain'), runes = f(H, 'script').toLowerCase().startsWith('rune'), I = S.ink, slip = f(H, 'image'), photo = !!H.pic || (H.fields.image !== undefined && (slip === '' || has(slip)));
		const sm = 11 * clamp(z, 0.95, 1.35), title = up(f(H, 'title', 'Record')), given = (key: string) => { const t = f(H, key); return /^no$/i.test(t) ? '' : t; }, from = given('from'), num = given('number'), mark = has(f(H, 'emblem')) ? f(H, 'emblem') : '';
		const list = parts(H.body), sig = body({ ...H, body: H.body }).filter((b) => b.k === 'sig'), named = f(H, 'sign'), sign = named ? (has(named) ? named : '') : sig.length === 1 ? plain(sig[0]!.runs) : '', drop = !named && sig.length === 1;
		const first: Cell[] = []; for (const [a, b] of [['Name', given('name')], ['Date', given('date')]] as const) if (b) first.push({ a, b });
		// The photograph hangs from the top edge of the sheet, to the right of the clip.
		const pw = 112, ph = H.pic ? clamp((pw * H.pic.height) / H.pic.width, 82, 138) : 134, px = PX + PW - 14 - pw / 2, py = PY + 13 + ph / 2, slim = photo ? IN - 138 : IN, clear = photo ? PY + 13 + ph + 20 : 0;
		const arrange = (s: number, tight: boolean) => {
			const L0 = look(H, typed ? { family: 'HM Type', size: 16, lead: 26, color: '#23211f', wobble: 0.45 } : { family: hd.family, size: hd.size, lead: hd.lead, color: pen, wobble: 1 }), fit1 = (L: Look): Look => ({ ...L, size: L.size * s, lead: Math.max(sm * 1.9, L.lead! * s), sigFamily: runes ? 'HM Runic' : typed ? 'HM Type' : 'HM Sign', sigSize: L.size * s * (typed || runes ? 1 : 1.35) }), L = fit1(L0), V: Look = { ...L, lead: Math.max(L.size * 1.12, L0.lead! * s * 0.86) }, lead = L.lead!, pen0: Look = { ...V, family: typed ? 'HM Type' : hd.family }, printed: Look = look(H, { family: 'HM Sans', size: 13.5, lead: 17, color: I });
			const draw: Draw[] = [], cuts: Cut[] = [], X = PX + PAD; let y = BITE + 20; const stroke = (c: Ctx, w: number) => { c.strokeStyle = I; c.lineWidth = w; };
			// The heading.
			const N0 = num ? lines(m, num, 'HM Type', slim * 0.36, 21, { floor: 0.62 }) : null, nw = N0 ? (m.font = font('HM Type', N0.size), Math.max(...N0.rows.map((t) => m.measureText(t).width))) + 34 : 0, ew = mark ? 58 : 0, room0 = slim - ew - (nw ? nw + 14 : 0), A = from ? lines(m, from, 'HM News', slim - ew, 16, { floor: 0.8, weight: 700, track: 0.02, lead: 1.2 }) : null, T = lines(m, title, 'HM Gothic', room0, 36, { floor: 0.62, track: 0.045, lead: 1.08 }), ha = A ? A.size * 0.9 + A.extra + 11 : 0, ht = T.size * 0.82 + T.extra, hh = Math.max(ha + ht, mark ? 46 : 0, ha + T.size * 0.82 + (N0 ? N0.extra : 0)), free = !first.length && !/^(cells|ticks)$/.test(list[0]?.k ?? ''), y1 = free ? Math.max(y, clear - hh - 22) : y, low = y1 + ha + (N0?.extra ? 0 : (hh - ha - ht) / 2) + T.size * 0.82;
			draw.push((c) => {
				if (mark) emblem(c, mark, X + 23, y1 + hh / 2, 22, I, 'HM News');
				if (A) put(c, A, X + ew, y1 + A.size * 0.74, I); put(c, T, X + ew, low, I);
				if (N0) { const b = low - (T.extra || N0.extra ? 0 : (T.size * 0.82 - N0.size * 0.7) / 2); put(c, N0, X + slim, b, '#b0271d', { align: 'right', rough: rng(H.seed + 'no') }); line(c, 'No.', X + slim - nw, b, 'HM News', 17, I); }
				c.fillStyle = I; c.fillRect(X, y1 + hh + 10, slim, 2.6); c.fillRect(X, y1 + hh + 14.4, slim, 0.8);
			});
			y = y1 + hh + 22;
			/** Boxes with a printed label, as many to a row as there is room for. */
			const cells = (all: { a: string; v: Run[]; own: boolean }[]) => {
				const made = all.map((q) => { const V1 = /[\u16a0-\u16ff]/.test(plain(q.v)) ? V : pen0, fam = q.own ? 'HM Sans' : printed.family; m.font = font(fam, sm); const lw = m.measureText(q.a).width; m.font = font(V1.family, V1.size); const vw = m.measureText(plain(q.v)).width * 1.04 + (plain(q.v).split(' ').length - 1) * V.size * 0.2; return { ...q, V1, fam, need: Math.max(lw, vw) + 19 }; });
				for (let i = 0; i < made.length;) {
					const wide = y < clear ? slim : IN, row: typeof made = []; let sum = 0;
					while (i + row.length < made.length && row.length < 4) { const q = made[i + row.length]!, n = Math.max(94, Math.min(wide, q.need)); if (row.length && sum + n > wide) break; sum += n; row.push(q); }
					// Never leave one small box alone on the last row.
					if (row.length > 2 && made.length - i - row.length === 1 && made[made.length - 1]!.need < wide * 0.4) row.pop();
					const even = row.every((q) => q.need <= wide / row.length); sum = row.reduce((a, q) => a + Math.max(94, Math.min(wide, q.need)), 0);
					let x = X; const top = y, got = row.map((q) => { const w = even ? wide / row.length : Math.max(94, Math.min(wide, q.need)) + (wide - sum) / row.length, F = flow(m, [{ k: 'p', runs: q.v }], q.V1, w - 14, H.seed + q.a), R = lines(m, q.a, q.fam, w - 12, sm, { floor: 0.9, lead: 1.15 }), b = { q, w, F, R, x }; x += w; return b; }), head = Math.max(...got.map((b) => sm * 1.05 + b.R.extra + 3)), h = head + Math.max(...got.map((b) => Math.max(b.F.h, V.lead!))) + 7;
					draw.push((c) => { stroke(c, 1.1); c.strokeRect(X, top, wide, h); for (const b of got) { if (b.x > X) { c.beginPath(); c.moveTo(b.x, top); c.lineTo(b.x, top + h); c.stroke(); } put(c, b.R, b.x + 6, top + sm * 1.12, I); paintFlow(c, b.F, b.x + 9, top + head - V.size * 0.03, b.q.V1); } });
					y += h; i += row.length; cuts.push({ y: y + 0.6, good: true });
				}
			};
			const ticks = (all: { on: boolean; t: string }[]) => {
				const run = all.map((q) => words(H, q.t)), b = printed.size; m.font = font(printed.family, b); const most = Math.max(...run.map((q) => m.measureText(plain(q)).width)) + b * 2.7, wide = y < clear ? slim : IN, n = Math.max(1, Math.min(all.length, 4, Math.floor((wide - 8) / most))), w = (wide - 8) / n, F = run.map((q) => flow(m, [{ k: 'p', runs: q }], printed, w - b * 2.1, H.seed)), top = y; let at = 7; const spots: Pt[] = [];
				for (let i = 0; i < all.length; i += n) { const h = Math.max(...F.slice(i, i + n).map((q) => q.h), b * 1.5); for (let j = i; j < Math.min(all.length, i + n); j++) spots.push([X + 10 + (j - i) * w, top + at]); at += h + 6; }
				const h = at + 1;
				draw.push((c) => {
					stroke(c, 1.1); c.strokeRect(X, top, wide, h); const r = rng(H.seed + ':tick' + top);
					all.forEach((q, i) => {
						const [u, v] = spots[i]!, s = b * 0.98, d = v + (printed.lead! - s) / 2; stroke(c, 1.2); c.strokeRect(u, d, s, s); paintFlow(c, F[i]!, u + s + 7, v, printed); if (!q.on) return;
						// A cross made with two strokes of the pen, not quite inside the box.
						if (typed) { line(c, 'X', u + s / 2 + between(r, -0.8, 0.8), d + s * 0.86 + between(r, -0.8, 0.8), 'HM Type', s * 1.15, '#23211f', { align: 'center' }); return; }
						c.save(); c.strokeStyle = pen; c.lineCap = 'round'; c.lineWidth = Math.max(1.5, s * 0.14); const j = () => between(r, -1.6, 1.6); c.beginPath(); c.moveTo(u - 2 + j(), d - 1.5 + j()); c.quadraticCurveTo(u + s * 0.42 + j(), d + s * 0.6, u + s + 2.5 + j(), d + s + 2 + j()); c.moveTo(u + s + 3 + j(), d - 3 + j()); c.quadraticCurveTo(u + s * 0.55 + j(), d + s * 0.42, u - 1.5 + j(), d + s + 2 + j()); c.stroke(); c.restore();
					});
				});
				y += h; cuts.push({ y: y + 0.6, good: true });
			};
			let open: Flow | null = null, under = 0; const notes: { top: number; f: Flow }[] = [], stretch = { top: 0, base: 0, label: '' };
			const fill = (t: string, label: string) => {
				let bs = t ? body({ ...H, body: t }) : []; if (drop) bs = bs.filter((b) => b.k !== 'sig');
				const F = ruled(flow(m, bs, { ...L, para: tight ? 0 : lead, ...(tight ? { indent: L.size * 1.4 } : {}) }, IN - 24, H.seed + 'n' + y), lead), top = y, tag = label ? sm * 1.2 : 0; open = F; stretch.top = top; stretch.base = top + tag + 3; stretch.label = label; draw.push((c) => paintFlow(c, F, X + 13, top + tag + 3, L, (g, x, v, w) => { g.save(); g.strokeStyle = L.color; g.lineWidth = 1.4; g.lineCap = 'round'; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(x + w * 0.36, v + 1); g.quadraticCurveTo(x + w * 0.5, v - 2, x + w * 0.64, v + 0.5); g.stroke(); g.restore(); })); notes.push({ top: top + tag + 3, f: F });
				y = top + tag + 3 + F.h + lead * 0.35; under = y;
			};
			const lined = (q: typeof stretch, bottom: number) => { const { top, base, label } = q, r0 = lead * 0.5 + L.size * 0.33 + L.size * (typed ? 0.2 : 0.13); draw.push((c) => { stroke(c, 1.1); c.strokeRect(X, top, IN, bottom - top); if (label) line(c, label, X + 6, top + sm * 1.12, 'HM Sans', sm, I); c.save(); c.strokeStyle = I; c.globalAlpha = 0.42; c.lineWidth = 0.8; c.beginPath(); for (let v = base + r0; v < bottom - 4; v += lead) { c.moveTo(X + 1, v); c.lineTo(X + IN - 1, v); } c.stroke(); c.restore(); }); };
			const shut = () => { if (open) lined({ ...stretch }, y); open = null; };
			const start = first.map((q) => ({ a: q.a, v: [{ t: q.b }], own: true })), body1 = [...list]; let titled = false;
			const lead1 = body1[0]; if (lead1?.k === 'cells') { body1.shift(); start.push(...lead1.list.map((q) => ({ a: plain(words(H, q.a)), v: words(H, q.b), own: false }))); }
			if (start.length) cells(start);
			if (!body1.some((q) => q.k === 'notes')) body1.push({ k: 'notes', t: '' });
			for (const q of body1) {
				if (y < clear && (q.k === 'notes' || q.k === 'head')) { shut(); y = clear; }
				if (q.k === 'cells') { shut(); cells(q.list.map((e) => ({ a: plain(words(H, e.a)), v: words(H, e.b), own: false }))); }
				else if (q.k === 'ticks') { shut(); ticks(q.list); }
				else if (q.k === 'head') { shut(); const R = lines(m, up(plain(words(H, q.t))), runes ? 'HM Runic' : 'HM Sans', IN - 20, sm * 1.12, { floor: 0.9, weight: 700, track: 0.07, lead: 1.25 }), top = y, h = sm * 1.75 + R.extra; draw.push((c) => { c.fillStyle = I; c.fillRect(X - 0.5, top, IN + 1, h); const e = rng(H.seed + ':bar' + top); for (let i = 0; i < 260; i++) { c.fillStyle = rgba(S.base, between(e, 0.08, 0.4)); c.fillRect(X + e() * IN, top + e() ** (i % 3 ? 1 : 6) * h, between(e, 0.3, 1.5), between(e, 0.3, 0.8)); } put(c, R, X + 7, top + sm * 1.28, S.light); }); y += h; }
				else { shut(); fill(q.t, titled ? '' : 'Notes'); }
				titled = q.k === 'head';
			}
			// The foot: a place for the stamp and one for the name.
			const st = has(f(H, 'stamp')) ? up(f(H, 'stamp')) : '', withStamp = !/^(no|none|off)$/i.test(f(H, 'stamp')), withSign = !(named && !has(named)), sw = withStamp && withSign ? IN * 0.46 : IN, Q = st ? lines(m, st, 'HM Gothic', sw * 0.8, 48, { floor: 0.55, track: 0.06, lead: 1.12 }) : null, G = sign ? lines(m, sign, /[\u16a0-\u16ff]/.test(sign) ? 'HM Runic' : 'HM Sign', IN - (withStamp ? sw : 0) - 40, 46, { floor: 0.6, lead: 0.95 }) : null, fh = withStamp || withSign ? Math.max(84, Q ? Q.extra + Q.size * 1.36 + 26 : 0, G ? G.extra + 78 : 0) : 0;
			return { y, under, cuts, notes, shut, stretch, lead, fh, end: (h: number) => {
				// Free lines are printed down to the foot.
				y = h - fh; shut(); const top = y, right = withStamp ? X + sw : X;
				if (fh) draw.push((c) => { stroke(c, 1.1); c.strokeRect(X, top, IN, fh); if (withStamp && withSign) { c.beginPath(); c.moveTo(right, top); c.lineTo(right, top + fh); c.stroke(); } if (withStamp) line(c, 'Stamp', X + 6, top + sm * 1.12, 'HM Sans', sm, I); if (withSign) { line(c, 'Signature', right + 6, top + sm * 1.12, 'HM Sans', sm, I); c.save(); c.globalAlpha = 0.6; c.fillStyle = I; c.fillRect(right + 16, top + fh - 17, X + IN - right - 32, 0.9); c.restore(); if (G) { c.save(); c.translate(right + (X + IN - right) / 2, top + fh - 25); c.rotate(-0.035); for (const e of [0, 0.4]) put(c, G, e, e * 0.6, pen, { align: 'center', up: true }); c.restore(); } } });
				return { draw, foot: Q ? { Q, x: X + Math.min(sw / 2, IN * 0.26), y: top + fh / 2 + 2 - Math.min(17, Math.max(0, top - under - lead)) } : null };
			} };
		};
		// Long text: a little smaller and closer first, then a longer board.
		let P = arrange(1, false); const most = 1500; if (P.y > most) P = arrange(0.94, true); if (P.y > most) P = arrange(0.87, true);
		// The strip goes beside the clip when it is short, and along the foot of the board when it is not.
		const tag = has(f(H, 'label')) ? up(f(H, 'label')) : '', pair = strips(tag, 13).length, two = strips(tag, [...Array(13).keys()].find((n) => n > 3 && strips(tag, n).length <= Math.min(2, pair)) ?? 13), above = two.length <= 2, long = above ? [] : strips(tag, 51), small = Math.min(two.length > 1 ? 12 : 14, 128 / (Math.max(0, ...two.map((t) => letters(t).length)) * 0.92 + 1.1)), extra = long.length ? long.length * 21 + 4 : 0;
		const need = P.y + P.fh, low = 826, rest = Math.max(0, low - need), end = need + Math.floor(rest / P.lead) * P.lead, sheetH = end + PAD - PY, h = PY + sheetH + UNDER + extra, done = P.end(end), top = M + OVER;
		return { w: W + M * 2, h: h + top + M, cuts: [...P.cuts.map((q) => ({ ...q, y: q.y + top })), ...gaps(...P.notes.map((q) => ({ top: q.top + top, f: q.f }))), { y: end - P.fh + top + 0.6, good: true }].sort((a, b) => a.y - b.y), paint: (c, k) => {
			settle(); const r = rng(H.seed + ':record'), kk = Math.min(3, k), x0 = M, tiles = { stock: S, tooth: keep(`tooth|${kk}|${H.seed}`, [], () => tooth(kk, H.seed)), pulp: keep(`pulp|${idOf(S)}|${H.seed}`, [], () => pulp(S, H.seed)) };
			c.save(); c.translate(x0, top);
			if (!isFlat()) cast(c, box(W / 2 - TAB, -OVER, TAB * 2, 40, 12), 12, 5, 9, 0.35);
			slab(c, 0, 0, h, UNDER + extra, H.seed, own(BOARDS, f(H, 'board', 'brown'), 'brown'), k);
			c.save(); c.clip(box(0, 0, W, h, RAD));
			if (above) two.forEach((t, i) => tape(c, 24 + i * 5, (two.length > 1 ? 9 : 15) + i * (small * 1.62 + 2), t, small, '#8d1f1c', H.seed));
			long.forEach((t, i) => tape(c, 30, h - UNDER - extra + 14 + i * 21, t, 12, '#8d1f1c', H.seed));
			// Two more sheets underneath, each a little askew. The last is of another colour.
			const turned = (a: number, dx: number, dy: number, cut: number): Path2D => path(edge(PW, sheetH - cut, r, { amp: 0.35, fine: 0.2 }).map(([u, v]): Pt => { const X = u - PW / 2, Y = v; return [PX + PW / 2 + dx + X * Math.cos(a) - Y * Math.sin(a), PY + dy + X * Math.sin(a) + Y * Math.cos(a)]; }));
			const turn = Math.min(1, 860 / sheetH), copy: Stock = S === STOCK.yellow ? STOCK.white! : STOCK.yellow!;
			for (const [p, st, id] of [[turned(-0.0085 * turn, 3, 5, 2), copy, 'b'], [turned(0.006 * turn, -2, 2, 1), S, 'c']] as const) { cast(c, p, 5, 1.2, 2.2, 0.5); cast(c, p, 1.6, 0.3, 0.6, 0.5); leaf(c, p, PX - 10, PY - 6, PW + 20, sheetH + 16, H.seed + id, { ...tiles, stock: st, low: true }); }
			// The top sheet, with one corner that will not lie down.
			const C = 150, lift = (u: number, v: number) => Math.max(0, 1 - Math.hypot((PW - u) * 0.82, sheetH - v) / C), front = path(edge(PW, sheetH, r, { amp: 0.4, fine: 0.2 }).map(([u, v]): Pt => { const l = lift(u, v) ** 2; return [PX + u - l * 11, PY + v - l * 15]; }));
			cast(c, front, 4, 1, 1.8, 0.45); cast(c, front, 1.4, 0.3, 0.6, 0.5);
			c.save(); c.beginPath(); c.rect(PX + PW - 190, PY + sheetH - 170, 260, 260); c.clip(); const far = new Path2D(); far.moveTo(PX + PW - 14, PY + sheetH - 130); far.lineTo(PX + PW - 5, PY + sheetH - 9); far.lineTo(PX + PW - 140, PY + sheetH - 12); far.closePath(); cast(c, far, 13, 7, 11, 0.55); c.restore();
			leaf(c, front, PX, PY, PW, sheetH, H.seed, { ...tiles, write: () => { if (r() < 0.7) ring(c, PX + PW * between(r, 0.8, 0.98), PY + sheetH - between(r, 150, 260), between(r, 39, 45), S.dark, r); for (const d of done.draw) d(c, k); if (done.foot) stamped(c, done.foot.Q, done.foot.x, done.foot.y, between(r, -0.17, -0.1) * Math.min(1, 100 / (done.foot.Q.extra + 60)), '#a3231d', H.seed); }, shape: (F, s) => {
				// Pressed flat by the jaw, it rises again below it, with a crease from each end.
				const q = F.q, x1 = W / 2 - PX; for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) { const u = i / q, v = j / q, n = j * F.W + i, dx = Math.max(0, Math.abs(u - x1) - JAW), dy = Math.max(0, v - (BITE - PY)); let a = F.a[n]!; if (dy < 120 && dx < 160) a -= 7 * Math.exp(-(dx * dx) / 1100 - dy / 26); const l = lift(u, v); if (l > 0) a += l * l * 34; F.a[n] = a; }
				for (const e of [-1, 1]) { ridge(F, x1 + e * (JAW - 4), BITE - PY + 2, x1 + e * (JAW + between(s, 40, 90)), BITE - PY + between(s, 60, 130), 0.9, 8, e * 5); ridge(F, x1 + e * (JAW - 30), BITE - PY + 4, x1 + e * (JAW - between(s, -10, 40)), BITE - PY + between(s, 60, 110), -0.8, 8, e * 3); }
				ridge(F, 0, sheetH * between(s, 0.5, 0.62), PW, sheetH * between(s, 0.5, 0.62), 0.9, 24, 0, false); ridge(F, PW - between(s, 60, 80), sheetH + 2, PW + 2, sheetH - between(s, 76, 100), 1.5, 5, 4);
			} });
			if (photo) {
				const tilt = between(r, 0.02, 0.045), no = num.length <= 9 ? num : '', shot = keep(`record photo|${H.pic ? idOf(H.pic) : `no ${no}`}|${ph}|${kk}`, [], () => duotone(H.pic ?? sitter(236, Math.round((236 * ph) / pw), no), pw, ph, kk * 1.3, '#1e1a16', '#e2d8c2'));
				c.save(); c.translate(px, py); c.rotate(tilt); print(c, shot, -pw / 2, -ph / 2, pw, ph, 6, H.seed); c.restore();
				c.save(); c.translate(px + 8, PY); c.rotate(tilt - 0.05); wire(c, new Path2D('M4 11.5 L4 10 Q4 3 11 3 Q18 3 18 10 L18 41 Q18 47.5 12 47.5 Q6.8 47.5 6.8 41 L6.8 16 Q6.8 10.5 11 10.5 Q15 10.5 15 16 L15 33'), -11, -11, 22, 51, 1.9, '#aeb2b4', { shine: 1, gloss: 26 }); c.restore();
			}
			c.restore(); clip(c, W / 2, 0, H.seed, k, S.base); c.restore();
		} };
	},
};
