/** An instant photograph: a glossy card with a thick white foot, somebody's picture or one that is made here, and a line in marker. */
import { body, f, gaps, HANDS, has, INK, look, M, own, zoom, type Handout, type Style } from '../kit';
import { box, edge, isFlat, newCanvas, path, shade, type Pic } from '../paper';
import { dots, idOf, keep } from '../keep';
import { inline, type Block } from '../parse';
import { copyOf, field, hills, mask, ridge, shading, soften, solid, type Field } from '../relief';
import { between, pick, rng, type Rng } from '../rng';
import { flow, paintFlow, put, rows, type Ctx, type Flow, type Look } from '../text';
import { scaleOf } from '../things';

/* ---------- light ---------- */

/** A square of light: red, green and blue for every point, 1 being white paper. `far` is how many metres away each point is. */
interface Lit { n: number; a: Float32Array; far: Float32Array }
type Tone = readonly [number, number, number];
const clamp = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const dark = (n: number): Lit => ({ n, a: new Float32Array(n * n * 3), far: new Float32Array(n * n).fill(90) });

/** Smooth noise for any point, about -1 to 1. */
function swirl(seed: string) {
	const r = rng(seed), P = new Uint8Array(514), X = new Float32Array(256), Y = new Float32Array(256);
	for (let i = 0; i < 256; i++) { P[i] = i; const t = r() * 6.2832; X[i] = Math.cos(t); Y[i] = Math.sin(t); }
	for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = P[i]!; P[i] = P[j]!; P[j] = t; }
	for (let i = 0; i < 258; i++) P[256 + i] = P[i & 255]!;
	return (x: number, y: number) => {
		const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, c = xi & 255, d = yi & 255, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), p = P[c]! + d, q = P[c + 1]! + d;
		const g = P[p]!, h = P[q]!, k = P[p + 1]!, l = P[q + 1]!, a = X[g]! * u + Y[g]! * v, b = X[h]! * (u - 1) + Y[h]! * v, e = X[k]! * u + Y[k]! * (v - 1), m = X[l]! * (u - 1) + Y[l]! * (v - 1), top = a + (b - a) * s;
		return (top + (e + (m - e) * s - top) * t) * 1.5;
	};
}

/** Lays what `paint` draws (in points) over the light, `gain` times as bright as it is drawn, wherever nothing nearer than `z` metres is in the way. */
function over(L: Lit, z: number, gain: number, paint: (g: Ctx) => void) {
	const { n, a, far } = L, t = newCanvas(n, n), g = t.getContext('2d', { willReadFrequently: true })!; paint(g);
	const d = g.getImageData(0, 0, n, n).data;
	for (let i = 0; i < n * n; i++) {
		const v = d[i * 4 + 3]!; if (!v || far[i]! < z) continue;
		const k = v / 255; for (let q = 0; q < 3; q++) { const s = d[i * 4 + q]! / 255; a[i * 3 + q] = a[i * 3 + q]! * (1 - k) + s * s * gain * k; } if (k > 0.5) far[i] = z;
	}
}
/** One soft-edged stroke that tapers from `w0` to `w1` points, `z` metres away. */
function hair(L: Lit, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, z: number, t: Tone, lum: number, soft = 1) {
	const { n, a, far } = L, dx = x1 - x0, dy = y1 - y0, len = dx * dx + dy * dy || 1, R = Math.max(w0, w1) / 2 + soft, thin = Math.min(1, Math.max(w0, w1)), l = Math.max(0, Math.floor(Math.min(x0, x1) - R)), e = Math.min(n - 1, Math.ceil(Math.max(x0, x1) + R)), b = Math.min(n - 1, Math.ceil(Math.max(y0, y1) + R));
	for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - R)); y <= b; y++) for (let x = l; x <= e; x++) {
		const o = y * n + x; if (far[o]! < z) continue;
		const q = clamp(((x - x0) * dx + (y - y0) * dy) / len), d = Math.hypot(x - x0 - dx * q, y - y0 - dy * q), k = clamp(((w0 + (w1 - w0) * q) / 2 - d) / soft + 0.5) * (w0 < 1 ? thin : 1); if (k <= 0) continue;
		const v = lum * (1 - 0.45 * Math.min(1, d / R)), p = o * 3; a[p] = a[p]! * (1 - k) + t[0] * v * k; a[p + 1] = a[p + 1]! * (1 - k) + t[1] * v * k; a[p + 2] = a[p + 2]! * (1 - k) + t[2] * v * k;
	}
}
/** A fallen leaf: an oval with two pointed ends, dark under its lower side. */
function leaf(L: Lit, x: number, y: number, rx: number, ry: number, rot: number, z: number, t: Tone, lum: number, fold: number) {
	const { n, a, far } = L, c = Math.cos(rot), s = Math.sin(rot), R = Math.ceil(Math.max(rx, ry) + 1.5);
	for (let j = Math.max(0, Math.floor(y - R)); j <= Math.min(n - 1, y + R + 1); j++) for (let i = Math.max(0, Math.floor(x - R)); i <= Math.min(n - 1, x + R); i++) {
		const o = j * n + i; if (far[o]! < z - 0.4) continue;
		// Ground lies flat, so everything on it is squeezed: `ry` holds that already.
		const u = (i - x) / rx, v = (j - y) / ry, p = u * c + v * s, q = (-u * s + v * c) * 2, e = 1 - p * p - Math.abs(q), k = clamp(e * Math.min(rx, ry * 2) * 0.9 + 0.35), g = o * 3;
		if (k > 0) { const w = lum * (q * fold > 0 ? 1 : 0.62) * (Math.abs(q) < 0.12 ? 0.75 : 1); a[g] = a[g]! * (1 - k) + t[0] * w * k; a[g + 1] = a[g + 1]! * (1 - k) + t[1] * w * k; a[g + 2] = a[g + 2]! * (1 - k) + t[2] * w * k; }
		else if (e > -0.9 && v > 0) { const h = 1 - 0.4 * (1 + e / 0.9); a[g] = a[g]! * h; a[g + 1] = a[g + 1]! * h; a[g + 2] = a[g + 2]! * h; }
	}
}

/** Somebody in a long hooded robe, one metre to `S` points, seen from the front: how much of each point is there, its shape, and the dark inside the hood. */
function robed(S: number, seed: string): { see: Field; face: Field; deep: Field; hood: Field; w: number; h: number } {
	const w = S * 1.3, h = S * 2.04, X = (x: number) => w / 2 + x * S, Y = (y: number) => h - y * S, r = rng(seed + ':robe'), p = new Path2D(), o = new Path2D();
	p.moveTo(X(0.02), Y(1.97)); p.bezierCurveTo(X(0.13), Y(1.93), X(0.175), Y(1.78), X(0.155), Y(1.6)); p.bezierCurveTo(X(0.2), Y(1.52), X(0.27), Y(1.5), X(0.29), Y(1.38)); p.bezierCurveTo(X(0.34), Y(1.16), X(0.33), Y(0.95), X(0.355), Y(0.74)); p.lineTo(X(0.27), Y(0.7)); p.bezierCurveTo(X(0.28), Y(0.45), X(0.31), Y(0.2), X(0.35), Y(0.0));
	p.lineTo(X(-0.37), Y(0.0)); p.bezierCurveTo(X(-0.33), Y(0.25), X(-0.29), Y(0.48), X(-0.28), Y(0.69)); p.lineTo(X(-0.37), Y(0.72)); p.bezierCurveTo(X(-0.34), Y(0.95), X(-0.35), Y(1.18), X(-0.3), Y(1.38)); p.bezierCurveTo(X(-0.27), Y(1.5), X(-0.2), Y(1.53), X(-0.15), Y(1.59)); p.bezierCurveTo(X(-0.18), Y(1.78), X(-0.11), Y(1.94), X(0.02), Y(1.97)); p.closePath();
	o.moveTo(X(0.01), Y(1.86)); o.bezierCurveTo(X(0.11), Y(1.83), X(0.115), Y(1.62), X(0.05), Y(1.54)); o.bezierCurveTo(X(0.02), Y(1.51), X(-0.03), Y(1.51), X(-0.055), Y(1.54)); o.bezierCurveTo(X(-0.11), Y(1.62), X(-0.095), Y(1.83), X(0.01), Y(1.86)); o.closePath();
	const see = soften(mask(w, h, 1, (g) => g.fill(p)), 0.7), hood = soften(mask(w, h, 1, (g) => g.fill(o)), Math.max(0.7, S * 0.01)), F = soften(mask(w, h, 1, (g) => g.fill(p)), S * 0.06);
	for (let i = 0; i < F.a.length; i++) F.a[i] = Math.sqrt(Math.max(0, F.a[i]!)) * S * 0.2;
	// Heavy cloth hangs in long folds: from the shoulders down the front, and down each sleeve.
	for (let i = 0; i < 9; i++) { const x = -0.26 + i * 0.065 + between(r, -0.02, 0.02); ridge(F, X(x * 0.45 + 0.02), Y(between(r, 0.95, 1.44)), X(x * 1.25), Y(-0.05), S * between(r, 0.05, 0.1) * (i % 2 ? 1 : -1), S * between(r, 0.016, 0.034), S * between(r, -0.05, 0.05)); }
	for (const s of [-1, 1]) { ridge(F, X(s * 0.2), Y(1.46), X(s * 0.255), Y(0.7), -S * 0.07, S * 0.018, s * S * 0.02); ridge(F, X(s * 0.27), Y(1.36), X(s * 0.32), Y(0.74), S * 0.03, S * 0.03, 0); for (let i = 0; i < 3; i++) ridge(F, X(s * 0.24), Y(1.2 - i * 0.14), X(s * 0.345), Y(1.1 - i * 0.15), -S * 0.022, S * 0.015); ridge(F, X(s * 0.03), Y(1.96), X(s * 0.125), Y(1.56), S * 0.035, S * 0.018, -s * S * 0.05); }
	ridge(F, X(-0.2), Y(1.47), X(0.01), Y(1.38), S * 0.03, S * 0.03, S * 0.03); ridge(F, X(0.2), Y(1.47), X(0.01), Y(1.38), S * 0.03, S * 0.03, -S * 0.03);
	soften(F, S * 0.006); const deep = soften(copyOf(F), S * 0.045);
	return { see, face: F, deep, hood, w: F.W, h: F.H };
}

/** Puts the robed one into the light, their feet at `x`, `y` (in points). `lit` is the light on them from the camera, `back` what comes from behind. */
function stand(L: Lit, x: number, y: number, S: number, z: number, seed: string, tint: Tone, lit: number, back = 0) {
	const R = robed(S, seed), { n, a, far } = L, F = R.face, W = R.w, N = swirl(seed + 'cloth');
	for (let j = 0; j < R.h; j++) for (let i = 0; i < W; i++) {
		const m = j * W + i, k = R.see.a[m]!, X = Math.round(x - W / 2 + i), Y = Math.round(y - R.h + j), o = Y * n + X; if (k < 0.01 || X < 0 || Y < 0 || X >= n || Y >= n || far[o]! < z) continue;
		const gx = (F.a[j * W + Math.min(W - 1, i + 1)]! - F.a[j * W + Math.max(0, i - 1)]!) * 0.5, gy = (F.a[Math.min(R.h - 1, j + 1) * W + i]! - F.a[Math.max(0, j - 1) * W + i]!) * 0.5, nz = 1 / Math.sqrt(1 + gx * gx + gy * gy), low = clamp(1.02 - ((R.deep.a[m]! - F.a[m]!) / S) * 24, 0.1, 1.06), hem = clamp((R.h - j) / S / 0.35 + 0.35 + 0.5 * N(i * 0.4, 3));
		const v = lit * Math.pow(nz, 1.35) * clamp(1 + gx * nz * 0.5 + gy * nz * 0.3, 0.1, 1.5) * low * hem * (0.84 + 0.3 * N(i * 0.09, j * 0.05) + 0.12 * N(i * 0.5, j * 0.4)) * (1 - 0.99 * Math.min(1, R.hood.a[m]! * 1.3)) + back * Math.pow(1 - nz, 2);
		for (let q = 0; q < 3; q++) a[o * 3 + q] = a[o * 3 + q]! * (1 - k) + tint[q]! * v * k;
		if (k > 0.5) far[o] = z;
	}
}

/** A branch that forks as it goes and ends in fine twigs. */
function branch(L: Lit, r: Rng, x: number, y: number, dir: number, len: number, w: number, z: number, t: Tone, lum: number, soft: number, deep = 0) {
	let a = dir, u = x, v = y; const n = Math.max(3, Math.round(6 - deep)), end = deep < 2 ? 0.45 : 0.15, bend = between(r, -0.14, 0.14);
	for (let i = 0; i < n; i++) {
		a += bend + between(r, -0.2, 0.2); const l = (len / n) * between(r, 0.75, 1.25), p = u + Math.cos(a) * l, q = v + Math.sin(a) * l, w0 = w * (1 - (i / n) * (1 - end)), w1 = w * (1 - ((i + 1) / n) * (1 - end));
		hair(L, u, v, p, q, w0, w1, z, t, lum * between(r, 0.72, 1.12), soft); u = p; v = q;
		if (deep < 4 && r() < (deep ? 0.72 : 0.9)) branch(L, r, u, v, a + between(r, 0.4, 1) * (r() < 0.5 ? 1 : -1), len * between(r, 0.26, 0.58), Math.max(0.3, w1 * between(r, 0.4, 0.75)), z, t, lum * 0.94, soft, deep + 1);
	}
}

/** Trees at night. The flash burns the near ones out and dies away before it reaches the far ones. */
function woods(n: number, seed: string): Lit {
	const L = dark(n), { a, far } = L, r = rng(seed + ':woods'), N = swirl(seed + 'w'), T = 0.5, hor = -0.07, eye = 1.45, P = n / 2 / T, burn = (d2: number) => 25 / d2, px = (x: number, z: number) => n / 2 + (x / z) * P, py = (y: number, z: number) => n / 2 + (hor * T + y / z) * P;
	for (let j = 0; j < n; j++) {
		const s = (((j + 0.5) / n) * 2 - 1 - hor) * T, z = s > 0.03 ? eye / s : 60;
		for (let i = 0; i < n; i++) {
			const o = (j * n + i) * 3, u = (((i + 0.5) / n) * 2 - 1) * T; if (z > 40) { a[o] = 0.0014; a[o + 1] = 0.0019; a[o + 2] = 0.0026; continue; }
			const X = u * z, d2 = (u * u + s * s + 1) * z * z, v = burn(d2) * (0.14 + (0.6 * eye) / Math.sqrt(d2)) * (0.5 + 0.5 * N(X * 2.3, z * 2.3) + 0.5 * N(X * 11, z * 9) + 0.4 * N(X * 31, z * 24)); a[o] = Math.max(0, v) * 0.1; a[o + 1] = Math.max(0, v) * 0.075; a[o + 2] = Math.max(0, v) * 0.05; far[j * n + i] = z;
		}
	}
	const LEAF: Tone[] = [[0.34, 0.2, 0.1], [0.27, 0.15, 0.07], [0.42, 0.29, 0.16], [0.2, 0.13, 0.08], [0.16, 0.1, 0.06], [0.3, 0.25, 0.15]], GRASS: Tone[] = [[0.25, 0.29, 0.13], [0.34, 0.33, 0.18], [0.2, 0.24, 0.11]];
	// Dead leaves, the far ones first, as they fell.
	const litter = (from: number, to: number, count: number) => { for (let i = 0; i < count; i++) { const z = from * Math.pow(to / from, i / count), x = between(r, -1.05, 1.05) * T * z, rx = between(r, 0.022, 0.05) * (P / z), d2 = x * x + eye * eye + z * z; leaf(L, px(x, z), py(eye, z), rx, rx * (0.22 + (eye / z) * 0.55), r() * 6.28, z, pick(r, LEAF), burn(d2) * Math.pow(r(), 1.7) * 0.95 + burn(d2) * 0.06, r() < 0.5 ? 1 : -1); } };
	const blade = (x: number, y: number, h: number, lean: number, w: number, z: number, t: Tone, lum: number, soft: number) => { let u = x, v = y; for (let i = 1; i <= 5; i++) { const q = i / 5, p = x + lean * q * q, e = y - h * q * (1 - 0.18 * q * q); hair(L, u, v, p, e, w * (1.15 - q), w * (0.95 - q), z, t, lum * (0.45 + 0.55 * q), soft); u = p; v = e; } };
	const tuft = (x: number, z: number, wide: number, high: number, count: number) => { for (let i = 0; i < count; i++) { const X = x + between(r, -1, 1) * wide, h = high * between(r, 0.35, 1), q = z - between(r, 0.02, 0.3), p = P / q; blade(px(X, q), py(eye, q), h * p, between(r, -0.8, 0.8) * h * p, 0.014 * p, q, pick(r, GRASS), burn(X * X + z * z + 1) * between(r, 0.3, 1.1), 0.8); } };
	interface Tree { x: number; z: number; R: number; lean: number; bow: number; pale: boolean; id: number }
	const trees: Tree[] = [{ x: between(r, -0.92, -0.78) * T * 2.5, z: 2.5, R: 0.2, lean: 0.05, bow: 0.02, pale: false, id: 1 }, { x: between(r, 0.62, 0.74) * T * 3.9, z: 3.9, R: 0.14, lean: -0.05, bow: 0.05, pale: true, id: 2 }];
	for (let i = 0; i < 34; i++) { const z = 4.8 + 14 * Math.pow((i + r()) / 34, 1.15), x = between(r, -1.08, 1.08) * T * z; if (z < 8.6 && Math.abs(x / z - 0.02) < 0.12) continue; trees.push({ x, z, R: between(r, 0.05, 0.17), lean: between(r, -0.1, 0.1), bow: between(r, -0.12, 0.12), pale: r() < 0.2, id: i + 3 }); }
	const who = { x: 0.13, z: 6.4 }, all: (Tree | null)[] = [...trees.sort((p, q) => q.z - p.z), null]; let at = 16, done = false;
	const twigs = (z: number, count: number, lum: number) => { for (let i = 0; i < count; i++) { const side = r() < 0.5 ? -1 : 1; branch(L, r, n * (0.5 + side * between(r, 0.16, 0.62)), n * between(r, -0.02, 0.6), between(r, -0.7, 0.9) + (r() < 0.5 ? Math.PI : 0), (n * between(r, 0.7, 1.9)) / z, (n * 0.028) / z, z, [0.24, 0.2, 0.16], lum * between(r, 0.5, 1.2), 0.9); } };
	for (const t of all) {
		const z = t ? t.z : 2.62; litter(at, z, Math.round((at - z) * 520)); at = z;
		if (!done && z < who.z) { done = true; twigs(10, 13, 0.5); stand(L, px(who.x, who.z), py(eye, who.z) + 1, P / who.z, who.z, seed, [0.3, 0.25, 0.2], burn(who.z * who.z) * 0.5); tuft(who.x, who.z - 0.05, 0.5, 0.26, 60); }
		if (!t) break;
		const base: Tone = t.pale ? [0.56, 0.52, 0.45] : [0.2, 0.16, 0.12];
		for (let j = 0; j < n; j++) {
			const y = (((j + 0.5) / n) * 2 - 1 - hor) * T * t.z, up = eye - y; if (up < -0.02) break;
			const R = t.R * (1 + 0.6 * Math.exp(-up / 0.09) + 0.2 * Math.exp(-up / 0.5) - up * 0.03) * (1 + 0.05 * N(up * 3, t.id)), cx = t.x + t.lean * up + t.bow * Math.sin(up * 0.9 + t.id), l = Math.max(0, Math.ceil(px(cx - R, t.z))), e = Math.min(n - 1, Math.floor(px(cx + R, t.z))), d2 = cx * cx + y * y + t.z * t.z;
			for (let i = l; i <= e; i++) {
				const o = j * n + i, u = (((i - n / 2) / P) * t.z - cx) / R, nz = Math.sqrt(Math.max(0, 1 - u * u)), s = Math.asin(clamp(u, -1, 1)) * t.R; if (far[o]! < t.z) continue;
				let v = Math.pow(nz, 0.8) * burn(d2) * clamp(0.35 + up * 1.6);
				if (t.pale) { const m = N(s * 6 + t.id * 9, up * 24), k = N(s * 2.5 + t.id * 5, up * 2.6), h = N(s * 5 + t.id, up * 1.7 + t.id * 3); v *= (1 - 0.82 * step(0.34, 0.55, m) * step(-0.1, 0.25, k)) * (1 - 0.8 * step(0.5, 0.72, h)) * (0.8 + 0.3 * k + 0.12 * N(s * 40, up * 90)); }
				else { const b = Math.abs(N(s * 20 + t.id * 7 + N(s * 9, up * 3) * 0.8, up * 3.4)) + 0.5 * Math.abs(N(s * 44 + t.id, up * 11)), moss = step(0.1, 0.6, N(s * 6 + t.id * 3, up * 2.2) + 0.5 - up * 0.45); v *= 0.2 + 1.35 * step(0.03, 0.5, b) + 0.22 * N(s * 70, up * 50); if (moss > 0) { a[o * 3 + 1] = 0; v *= 1 - moss * 0.2; } }
				for (let q = 0; q < 3; q++) a[o * 3 + q] = base[q]! * Math.max(0, v); far[o] = t.z;
			}
			// The flash stands a hand's width to the left of the lens, so every tree throws a thin shadow to its right.
			for (let i = e + 1; i < Math.min(n, e + n * 0.09); i++) { const o = j * n + i, D = far[o]!; if (D > t.z + 0.05 && i - e < 0.13 * P * (1 / t.z - 1 / D)) for (let q = 0; q < 3; q++) a[o * 3 + q] = a[o * 3 + q]! * 0.13; }
		}
		if (t.z < 12) tuft(t.x, t.z, t.R * 1.9, 0.16, 26);
	}
	twigs(3.4, 3, 1.2);
	// Weeds and a twig that were too near: white and out of focus.
	for (let i = 0; i < 34; i++) { const side = r() < 0.5 ? -1 : 1, x = n * (0.5 + side * Math.pow(r(), 0.55) * 0.52), h = n * between(r, 0.05, 0.2) * (0.25 + Math.abs(x / n - 0.5) * 1.7); blade(x, n * 1.01, h, between(r, -0.7, 0.7) * h, between(r, 1.6, 3), 1, [0.42, 0.4, 0.26], between(r, 0.4, 1.3), 2.6); }
	branch(L, r, n * 1.03, n * between(r, 0.05, 0.16), Math.PI + between(r, -0.35, 0.1), n * between(r, 0.3, 0.42), n * 0.011, 1, [0.8, 0.74, 0.62], 1.6, 3.4, 1);
	return L;
}

type V3 = [number, number, number];
interface Hit { p: V3; nrm: V3; tone: V3; gloss: number }
/** Follows a ray from the lens for every point of the picture and lights what it meets: by the flash beside the lens, and by a lamp when there is one. */
function room(n: number, o: { eye: V3; T: number; hor: number; roll: number; flash: number; beam: number; lamp?: { at: V3; tone: Tone; blocked: (p: V3) => number } }, meet: (dx: number, dy: number, out: Hit) => void): Lit {
	const L = dark(n), { a, far } = L, [cx, cy] = o.eye, ca = Math.cos(o.roll), sa = Math.sin(o.roll), h: Hit = { p: [0, 0, 0], nrm: [0, 0, 1], tone: [0, 0, 0], gloss: 0 };
	const shine = (at: V3, power: number, tone: Tone, i: number, shut: number) => {
		const lx = at[0] - h.p[0], ly = at[1] - h.p[1], lz = at[2] - h.p[2], d2 = lx * lx + ly * ly + lz * lz, d = Math.sqrt(d2), cos = Math.max(0, (lx * h.nrm[0] + ly * h.nrm[1] + lz * h.nrm[2]) / d), ex = cx - h.p[0], ey = cy - h.p[1], ez = -h.p[2], e = Math.sqrt(ex * ex + ey * ey + ez * ez);
		const hx = lx / d + ex / e, hy = ly / d + ey / e, hz = lz / d + ez / e, sp = h.gloss ? Math.pow(Math.max(0, (hx * h.nrm[0] + hy * h.nrm[1] + hz * h.nrm[2]) / (Math.sqrt(hx * hx + hy * hy + hz * hz) || 1)), 90) * h.gloss * (cos > 0 ? 1 : 0) : 0, v = (power / d2) * shut;
		for (let q = 0; q < 3; q++) a[i + q] = a[i + q]! + v * tone[q]! * (h.tone[q]! * cos + sp);
	};
	// Two looks at every point, so edges come out smooth. The beam of the flash is weaker to the sides.
	const bulb: V3 = [cx - 0.11, cy + 0.13, 0], white: Tone = [1, 0.99, 0.96];
	for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (const e of [0.25, 0.75]) {
		const u0 = (((i + e) / n) * 2 - 1) * o.T, v0 = (((j + e) / n) * 2 - 1 - o.hor) * o.T, q = j * n + i; meet(u0 * ca - v0 * sa, -(u0 * sa + v0 * ca), h);
		far[q] = h.p[2]; shine(bulb, (o.flash * 0.5) / (1 + (u0 * u0 + v0 * v0) * o.beam), white, q * 3, 1); if (o.lamp) shine(o.lamp.at, 0.5, o.lamp.tone, q * 3, o.lamp.blocked(h.p));
	}
	return L;
}
/** The face of a panelled door at `s`, `y` metres from its lower corner: how light the paint is there. */
function panels(s: number, y: number, w: number, rows3: readonly (readonly [number, number])[]): number {
	const x = Math.min(s, w - s); if (x < 0.004) return 0.5;
	for (const [lo, hi] of rows3) for (const [l, e] of [[0.1, w / 2 - 0.045], [w / 2 + 0.045, w - 0.1]] as const) if (s > l && s < e && y > lo && y < hi) { const d = Math.min(s - l, e - s, y - lo, hi - y); return d < 0.012 ? 0.45 : d < 0.03 ? (hi - y === d || s - l === d ? 0.72 : 1.18) : d < 0.036 ? 0.7 : 0.97; }
	return 1;
}
/** Old wallpaper: stripes with a sprig between them, brown where the damp got in. */
function papered(N: (x: number, y: number) => number, s: number, y: number, out: V3) {
	const cell = 0.17, u = ((s / cell) % 1 + 1) % 1, odd = Math.floor(s / cell) % 2, t = (((y + (odd ? 0.115 : 0)) / 0.23) % 1 + 1) % 1 - 0.5, x = Math.abs(u - 0.5), oval = (cx: number, cy: number, a: number, b: number) => { const p = (x - cx + t - cy) * 0.707, q = (t - cy - x + cx) * 0.707; return p * p / (a * a) + q * q / (b * b) < 1; };
	const sprig = oval(0.15, 0.03, 0.17, 0.062) || oval(0.11, -0.17, 0.12, 0.05) || Math.hypot(x, (t - 0.24) * 0.8) < 0.075 || (x < 0.02 && t < 0.2 && t > -0.36), bar = x > 0.465 || Math.abs(x - 0.425) < 0.012, damp = step(0.15, 0.75, N(s * 0.8, y * 0.7) + 0.4 * N(s * 3, y * 2.4)) * 0.45, v = (sprig ? 0.66 : bar ? 0.74 : 1) * (0.93 + 0.1 * N(s * 13, y * 13)) * (1 - damp);
	out[0] = 0.5 * v; out[1] = 0.44 * v * (1 - damp * 0.15) * (sprig ? 1.04 : 1); out[2] = 0.31 * v * (1 - damp * 0.4);
}

/** The end of a corridor, with one lamp still lit. */
function corridor(n: number, seed: string): Lit {
	const r = rng(seed + ':hall'), N = swirl(seed + 'h'), A = 0.95, top = 2.6, end = 12.4, who = { x: between(r, 0, 0.2), z: 7.7 }, eye: V3 = [between(r, -0.16, 0.2), 1.42, 0], T = 0.56, hor = -0.04, at: V3 = [-0.36, top - 0.42, 10.4], S = 90, R = robed(S, seed), soft = soften(copyOf(R.see), 5), P = n / 2 / T;
	const doors: [number, number][] = [[-1, 2.7], [1, 4.3], [-1, 5.9], [1, 7.7], [-1, 9.3]], dw = 0.84;
	const blocked = (p: V3) => { if (p[2] > who.z) return 1; const s = (who.z - p[2]) / (at[2] - p[2]), x = p[0] + (at[0] - p[0]) * s - who.x, y = p[1] + (at[1] - p[1]) * s, i = Math.round(R.w / 2 + x * S), j = Math.round(R.h - y * S); return i < 0 || j < 0 || i >= R.w || j >= R.h ? 1 : 1 - soft.a[j * R.w + i]!; };
	const L = room(n, { eye, T, hor, roll: between(r, -0.045, 0.045), flash: 9, beam: 1.5, lamp: { at, tone: [3.9, 2.7, 1.3], blocked } }, (dx, dy, h) => {
		const tx = dx > 0 ? (A - eye[0]) / dx : dx < 0 ? (-A - eye[0]) / dx : 99, ty = dy < 0 ? -eye[1] / dy : dy > 0 ? (top - eye[1]) / dy : 99, t = Math.min(tx, ty, end), x = eye[0] + dx * t, y = eye[1] + dy * t, z = t; h.p[0] = x; h.p[1] = y; h.p[2] = z; h.gloss = 0;
		if (t === ty && dy < 0) { // worn chequered lino, still polished
			h.nrm = [0.02 * N(x * 5, z * 5), 1, 0.02 * N(x * 4 + 9, z * 4)]; const c = (Math.floor(x / 0.3 + 0.5) + Math.floor(z / 0.3)) & 1, g = Math.min(Math.abs((((x / 0.3 + 0.5) % 1) + 1) % 1 - 0.5), Math.abs((((z / 0.3) % 1) + 1) % 1 - 0.5)), wear = 0.72 + 0.35 * N(x * 1.6, z * 0.5) + 0.16 * N(x * 17, z * 17), v = (c ? 0.4 : 0.06) * wear * (g > 0.485 ? 0.6 : 1); h.tone = [v, v * 0.92, v * 0.74]; h.gloss = 0.85 * clamp(wear); return;
		}
		if (t === ty) { const s = step(0.1, 0.7, N(x * 1.4, z * 0.8)); h.nrm = [0, -1, 0]; const v = 0.5 * (1 - 0.45 * s); h.tone = [v, v * 0.92, v * 0.78]; return; }
		if (t === end) { h.nrm = [0, 0, -1]; if (Math.abs(x + 0.02) < 0.5 && y < 2.1) { const v = panels(x + 0.52, y, 1, [[0.2, 0.85], [1.05, 1.9]]) * 0.2; h.tone = [v, v * 0.72, v * 0.45]; h.gloss = 0.1; return; } }
		else h.nrm = [dx > 0 ? -1 : 1, 0, 0];
		const s = t === end ? x + 40 : z + (dx > 0 ? 20 : 0), side = dx > 0 ? 1 : -1;
		if (t !== end) for (const [q, z0] of doors) if (q === side && z > z0 - 0.1 && z < z0 + dw + 0.1 && y < 2.12) {
			const d = z - z0; if (d < 0 || d > dw || y > 2.03) { const e = d < 0 ? -d : d > dw ? d - dw : y - 2.03; const v = 0.2 * (e < 0.02 || e > 0.075 ? 0.6 : 1); h.tone = [v, v * 0.84, v * 0.6]; h.gloss = 0.25; return; }
			const v = 0.17 * panels(d, y, dw, [[0.2, 0.82], [1.0, 1.86]]) * (0.9 + 0.15 * N(z * 30, y * 2)); h.tone = [v, v * 0.6, v * 0.34]; h.gloss = 0.3; if (Math.hypot(d - (q > 0 ? 0.07 : dw - 0.07), y - 0.98) < 0.028) { h.tone = [0.6, 0.46, 0.2]; h.gloss = 1; } return;
		}
		if (y < 0.15) { h.tone = [0.09, 0.07, 0.05]; h.gloss = 0.3; } else if (y < 0.98) { const v = (((s / 0.1) % 1) + 1) % 1 < 0.09 ? 0.5 : 1; const w = 0.12 * v * (0.85 + 0.25 * N(s * 2, y * 2)); h.tone = y > 0.92 ? [0.15, 0.12, 0.08] : [w * 0.75, w * 1.02, w * 0.72]; h.gloss = 0.28; } else { papered(N, s, y, h.tone); if (y > top - 0.09) h.tone = [0.3, 0.27, 0.2]; }
	});
	// Lamps on short flexes: the last one is lit, the others only catch the flash.
	const [cx, cy] = eye; for (const z of [3.4, at[2]]) { const x = n / 2 + (((z === at[2] ? at[0] : 0.05) - cx) / z) * P, y = n / 2 + (hor * T - (at[1] + (z === at[2] ? 0 : 0.02) - cy) / z) * P, on = z === at[2], R2 = (0.12 * P) / z; hair(L, x, y - (0.42 * P) / z, x, y, 1.2, 1.2, z, [0.05, 0.05, 0.05], 1); hair(L, x, y, x + 0.01, y, R2 * 2, R2 * 2, z, on ? [1, 0.82, 0.5] : [0.5, 0.49, 0.44], on ? 7 : 14 / (z * z), 1.2); }
	stand(L, n / 2 + ((who.x - cx) / who.z) * P, n / 2 + (hor * T + cy / who.z) * P + 1, P / who.z, who.z, seed, [0.2, 0.18, 0.16], 0.045, 0.5);
	return L;
}

/** A door that was shut a moment ago. */
function door(n: number, seed: string): Lit {
	const r = rng(seed + ':door'), N = swirl(seed + 'd'), wall = 2.75, hx = -0.4, dw = 0.82, high = 2.02, ang = between(r, 0.36, 0.46), co = Math.cos(ang), si = Math.sin(ang), eye: V3 = [0.13, 1.4, 0], T = 0.44, hor = -0.05, P = n / 2 / T;
	const L = room(n, { eye, T, hor, roll: between(r, -0.05, 0.05), flash: 10.5, beam: 7 }, (dx, dy, h) => {
		const ty = dy < 0 ? -eye[1] / dy : 99, x = eye[0] + dx * wall, y = eye[1] + dy * wall; h.gloss = 0;
		if (ty < wall) { const X = eye[0] + dx * ty, b = (((X / 0.13) % 1) + 1) % 1, id = Math.floor(X / 0.13), v = (0.16 + 0.05 * N(id * 7.7, 1)) * (b < 0.045 ? 0.25 : 1) * (0.8 + 0.4 * N(X * 24, ty * 1.6 + id * 9)); h.p = [X, 0, ty]; h.nrm = [0, 1, 0]; h.tone = [v, v * 0.66, v * 0.4]; h.gloss = 0.12; return; }
		if (x > hx && x < hx + dw && y < high) {
			const t = (wall * co + (eye[0] - hx) * si) / (co - dx * si), X = eye[0] + dx * t, Y = eye[1] + dy * t, s = (X - hx) / co;
			if (t > wall - 0.01 && s >= 0 && s < dw - 0.012 && Y > 0.012) { const v = 0.52 * panels(s, Y, dw, [[0.2, 0.86], [1.02, 1.86]]) * (0.93 + 0.1 * N(s * 5, Y * 3) + 0.05 * N(s * 60, Y * 5)) * (1 - 0.3 * step(0.3, 0, Y) * (0.5 + N(s * 6, Y * 9))); h.p = [X, Y, t]; h.nrm = [si, 0, -co]; h.tone = [v, v * 0.97, v * 0.84]; h.gloss = 0.35; if (Math.hypot(s - dw + 0.07, Y - 0.99) < 0.03) { h.tone = [0.7, 0.52, 0.2]; h.gloss = 1.5; } return; }
			// What little can be seen of the room behind it.
			const q = Math.min(ty, 7); h.p = [eye[0] + dx * q, eye[1] + dy * q, q]; h.nrm = ty < 7 ? [0, 1, 0] : [0, 0, -1]; h.tone = ty < 7 ? [0.05, 0.035, 0.022] : [0.012, 0.012, 0.014]; return;
		}
		h.p = [x, y, wall]; h.nrm = [0, 0, -1]; const e = Math.max(hx - x, x - hx - dw, y - high);
		if (e < 0.115 && y < high + 0.115) { const v = 0.5 * (e < 0.012 ? 0.55 : e < 0.03 ? 1.12 : e > 0.1 ? 0.65 : e > 0.082 && e < 0.09 ? 0.7 : 0.96); h.tone = [v, v * 0.96, v * 0.83]; h.gloss = 0.3; return; }
		if (y < 0.2) { const v = 0.46 * (y > 0.17 ? 0.6 : 1); h.tone = [v, v * 0.96, v * 0.82]; h.gloss = 0.2; return; }
		if (Math.abs(x - 0.72) < 0.045 && Math.abs(y - 1.3) < 0.065) { h.tone = Math.abs(x - 0.72) < 0.012 && Math.abs(y - 1.3) < 0.022 ? [0.1, 0.09, 0.08] : [0.42, 0.38, 0.28]; h.gloss = 0.6; return; }
		papered(N, x + 8, y, h.tone);
	});
	// Somebody holds the door from the other side.
	const spot = (s: number, y: number, out: number): [number, number] => { const X = hx + s * co - out * si, Z = wall + s * si - out * co; return [n / 2 + ((X - eye[0]) / Z) * P, n / 2 + (hor * T + (eye[1] - y) / Z) * P]; };
	const y0 = between(r, 1.2, 1.32), zz = wall + dw * si - 0.03, u = P / zz;
	for (let i = 0; i < 4; i++) { const y = y0 - i * 0.0265, l = [0.062, 0.076, 0.071, 0.054][i]!, [x1, y1] = spot(dw + 0.004, y, 0), [x2, y2] = spot(dw - l * 0.55, y + 0.004, 0.012), [x3, y3] = spot(dw - l, y - 0.004, 0.004); hair(L, x1, y1 + 1, x3, y3 + 1.4, 0.026 * u, 0.021 * u, zz - 0.001, [0.05, 0.04, 0.035], 1, 1.4); hair(L, x1, y1, x2, y2, 0.0215 * u, 0.0215 * u, zz - 0.002, [0.55, 0.43, 0.36], 0.95, 1); hair(L, x2, y2, x3, y3, 0.0215 * u, 0.014 * u, zz - 0.003, [0.55, 0.43, 0.36], 1.15, 1); }
	return L;
}

/** A sky with a little light left in it. `y` runs from 0 at the top to 1 at the skyline. */
const night = (N: (x: number, y: number) => number, x: number, y: number, o: number, a: Float32Array, moon: number) => { const c = N(x * 1.5, y * 3.4) * 0.6 + N(x * 3.6 + 5, y * 8) * 0.3 + N(x * 9, y * 19) * 0.14, v = (0.012 + 0.05 * y * y + moon) * clamp(1 + c * 1.1, 0.1, 2.2); a[o] = v * 0.86; a[o + 1] = v * 0.94; a[o + 2] = v * 1.12; };
/** Grass and weeds that the flash caught, the far ones first. `keep` thins them out where something should be seen. */
function weeds(L: Lit, r: Rng, hor: number, T: number, eye: number, from: number, to: number, count: number, high: number, burn: number, keep: (x: number) => number) {
	const n = L.n, P = n / 2 / T;
	for (let i = 0; i < count; i++) {
		const z = from * Math.pow(to / from, i / count), x = between(r, -1.1, 1.1) * T * z, u = n / 2 + (x / z) * P, k = keep(u / n); if (r() > k) continue; const p = P / z, h = high * between(r, 0.35, 1) * (0.5 + 0.5 * k) * p, lean = between(r, -0.55, 0.55) * h, v = n / 2 + (hor * T + eye / z) * P, l = (burn / (x * x + z * z + eye * eye)) * between(r, 0.25, 1.1), t: Tone = r() < 0.6 ? [0.42, 0.38, 0.22] : [0.26, 0.29, 0.14], w = Math.max(0.5, 0.012 * p); let a = u, b = v;
		for (let s = 1; s <= 4; s++) { const q = s / 4, c = u + lean * q * q, d = v - h * q * (1 - 0.15 * q * q); hair(L, a, b, c, d, w * (1.2 - q), w * (0.95 - q), z, t, l * (0.35 + 0.65 * q), 0.8); a = c; b = d; } if (r() < 0.16) hair(L, a, b, a - lean * 0.06, b + h * 0.13, w * 0.8, w * 1.7, z, [0.36, 0.3, 0.2], l * 0.6, 1);
	}
}

/** A house on its own, and a light on upstairs. */
function house(n: number, seed: string): Lit {
	const L = dark(n), { a, far } = L, r = rng(seed + ':house'), N = swirl(seed + 'o'), T = 0.5, hor = 0.24, eye = 1.5, P = n / 2 / T, z0 = 27, U = P / z0, X = between(r, 0.46, 0.54) * n, G = n / 2 + (hor * T + eye / z0) * P;
	for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
		const o = (j * n + i) * 3, u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, s = (v - hor) * T;
		if (s < 0.004) { night(N, u, (v + 1) / (hor + 1), o, a, 0.09 * Math.exp(-((u + 0.42) ** 2 * 5 + (v + 0.35) ** 2 * 6))); continue; }
		const z = Math.min(70, eye / s), x = u * T * z, g = 0.75 + 0.5 * N(x * 1.2, z * 0.6) + 0.3 * N(x * 6, z * 2.4), d2 = (u * u * T * T + s * s + 1) * z * z, l = (26 / d2) * (0.25 + eye / Math.sqrt(d2)) * 0.26 + 0.0065; a[o] = l * g * 0.95; a[o + 1] = l * g; a[o + 2] = l * g * 0.62; far[j * n + i] = z;
	}
	const q = (x: number, y: number) => [X + x * U, G - y * U] as const, shape = (g: Ctx, col: string, ...pts: [number, number][]) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(...q(x, y)) : g.moveTo(...q(x, y)))); g.closePath(); g.fill(); };
	for (const side of [-1, 1]) branch(L, r, X + side * between(r, 7.5, 9.5) * U, G, -1.57 + side * 0.1, 8 * U, 0.75 * U, z0 + 3, [0.004, 0.005, 0.006], 1, 0.9);
	over(L, z0, 1, (g) => {
		const boards = (x0: number, x1: number, y0: number, y1: number) => { g.fillStyle = 'rgba(0,0,0,0.35)'; for (let y = y0; y < y1; y += 0.26) { const [p, b] = q(x0, y); g.fillRect(p, b, (x1 - x0) * U, 0.8); } };
		shape(g, '#121417', [-3, 0], [-3, 5.5], [0.2, 5.5], [0.2, 0]); shape(g, '#1f2325', [0, 0], [0, 5.6], [2.4, 8.9], [4.8, 5.6], [4.8, 0]); boards(0, 4.8, 0, 5.7); shape(g, '#0c0d10', [-3.4, 5.3], [-2.4, 8.7], [2.45, 9.1], [-0.15, 5.4]); shape(g, '#090a0c', [2.4, 9.15], [5.25, 5.25], [4.95, 5.2], [2.4, 8.75], [-0.15, 5.2], [-0.45, 5.25]);
		shape(g, '#101215', [-1.9, 8.2], [-1.9, 10.1], [-1.1, 10.1], [-1.1, 8.4]); shape(g, '#16191b', [4.8, 0], [4.8, 3.0], [7.6, 2.5], [7.6, 0]); shape(g, '#08090a', [4.7, 3.2], [7.9, 2.65], [7.9, 2.42], [4.7, 2.95]);
		shape(g, '#0b0c0e', [-3.6, 2.9], [5.1, 2.9], [4.7, 3.3], [-3.2, 3.3]); for (const x of [-3.3, -1.6, 0.1, 1.7, 3.3, 4.8]) shape(g, '#2a2d2e', [x, 0], [x, 2.9], [x + 0.14, 2.9], [x + 0.14, 0]); shape(g, '#060607', [1.75, 0.2], [1.75, 2.3], [2.65, 2.3], [2.65, 0.2]);
		for (const [x, y] of [[0.7, 0.9], [3.2, 0.9], [0.7, 3.7], [-2.2, 3.7], [-2.2, 0.9], [5.8, 0.9]] as const) { shape(g, '#2b3033', [x - 0.08, y - 0.08], [x - 0.08, y + 1.4], [x + 0.93, y + 1.4], [x + 0.93, y - 0.08]); shape(g, '#0a0d11', [x, y], [x, y + 1.3], [x + 0.85, y + 1.3], [x + 0.85, y]); shape(g, '#232a31', [x + 0.05, y + 0.8], [x + 0.3, y + 1.25], [x + 0.38, y + 1.25], [x + 0.13, y + 0.8]); }
	});
	// The light upstairs, and who stands in it. The hand shook while the shutter was open, so it smears a little.
	const wob: [number, number][] = Array.from({ length: 7 }, (_, i) => [Math.sin(i * 0.7) * 1.1, i * 0.32]);
	for (const [dx, dy] of wob) over(L, z0 - 0.1, 5.5, (g) => { g.save(); g.translate(dx, dy); g.globalAlpha = 0.3; const [x, y] = q(3.1, 5.15), w = 1.0 * U, h = 1.45 * U, c = g.createRadialGradient(x + w * 0.5, y - h * 0.75, 1, x + w * 0.5, y - h * 0.6, h); c.addColorStop(0, '#fff0c0'); c.addColorStop(1, '#d08a38'); g.fillStyle = c; g.fillRect(x, y - h, w, h); g.restore(); });
	over(L, z0 - 0.2, 1, (g) => { const [x, y] = q(3.1, 5.15), w = 1.0 * U, h = 1.45 * U; g.fillStyle = 'rgba(20,11,4,0.9)'; g.fillRect(x + w * 0.47, y - h, w * 0.08, h); g.fillRect(x, y - h * 0.55, w, h * 0.06); g.fillStyle = 'rgba(14,8,4,0.93)'; g.beginPath(); g.ellipse(x + w * 0.4, y - h * 0.56, w * 0.135, h * 0.125, 0.08, 0, 6.3); g.fill(); g.beginPath(); g.moveTo(x + w * 0.08, y); g.bezierCurveTo(x + w * 0.09, y - h * 0.3, x + w * 0.16, y - h * 0.37, x + w * 0.31, y - h * 0.41); g.lineTo(x + w * 0.34, y - h * 0.5); g.lineTo(x + w * 0.47, y - h * 0.5); g.lineTo(x + w * 0.5, y - h * 0.41); g.bezierCurveTo(x + w * 0.66, y - h * 0.37, x + w * 0.74, y - h * 0.3, x + w * 0.74, y); g.fill(); });
	for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 3, y = (G - j) / U, x = (i - X) / U, d2 = (x - 3.6) ** 2 + (y - 5.7) ** 2 + 0.7, l = y < 5.1 && far[j * n + i]! < 40 ? (0.02 / d2) * 1.4 + (y < 3.35 && y > 2.85 ? 0.03 / (d2 * 0.3) : 0) : 0.006 / d2; a[o] = a[o]! + l; a[o + 1] = a[o + 1]! + l * 0.62; a[o + 2] = a[o + 2]! + l * 0.25; }
	// The gate, with the flash on it.
	const post = (x: number, z: number, h: number, w: number, lean: number) => {
		const u = n / 2 + (x / z) * P, v = n / 2 + (hor * T + eye / z) * P, p = P / z, l = 24 / (x * x + z * z), W = w * p, up = (d: number, q: number): [number, number] => [u + d * W + lean * q * h * p, v - q * h * p], bar = (d: number, a: number, b: number, w0: number, t: Tone, k: number, soft = 0.9) => hair(L, ...up(d, a), ...up(d, b), w0, w0, z, t, k, soft);
		for (let i = 0; i < 6; i++) bar(-0.42 + i * 0.17, 0, 1 - i * 0.022 - r() * 0.01, W * 0.24, [0.36, 0.32, 0.25], l * (i > 3 ? 0.3 : between(r, 0.62, 1))); for (let i = 0; i < 5; i++) { const a = r() * 0.8; bar(between(r, -0.4, 0.2), a, a + between(r, 0.08, 0.3), 0.7, [0.03, 0.025, 0.02], 1, 0.7); }
		return [...up(0, 1), p, l] as const;
	};
	weeds(L, r, hor, T, eye, 22, 6.2, 900, 0.45, 40, () => 1);
	for (const [x0, x1, z1] of [[-3.4, -0.75, 5.9], [0.95, 3.4, 5.4]] as const) { const A = post(x0, z1, 1.15, 0.15, between(r, -0.08, 0.08)), B = post(x1, z1 - 0.1, 1.22, 0.16, between(r, -0.1, 0.1)); for (const t of [0.12, 0.42, 0.72]) for (let s = 0; s < 8; s++) { const e = (q3: number): [number, number] => [A[0] + (B[0] - A[0]) * q3, A[1] + (B[1] - A[1]) * q3 + t * A[2] + Math.sin(q3 * Math.PI) * 0.07 * A[2]], [p0, p1] = e(s / 8), [p2, p3] = e((s + 1) / 8); hair(L, p0, p1, p2, p3, 0.8, 0.8, z1, [0.5, 0.48, 0.44], A[3] * 0.9, 0.8); } }
	weeds(L, r, hor, T, eye, 6, 2.1, 760, 0.62, 30, (x) => 0.35 + 0.65 * Math.min(1, Math.abs(x - 0.5) * 2.6));
	return L;
}

/** Lights that hang over a field and make no sound. */
function lights(n: number, seed: string): Lit {
	const L = dark(n), { a, far } = L, r = rng(seed + ':lights'), N = swirl(seed + 'l'), T = 0.5, hor = 0.3, eye = 1.55, P = n / 2 / T, cx = between(r, -0.1, 0.12), orbs: [number, number, number, number][] = [];
	const count = 5; for (let i = 0; i < count; i++) { const t = i / (count - 1) - 0.5; orbs.push([cx + t * 0.86 + between(r, -0.02, 0.02), -0.3 + t * 0.12 - Math.cos(t * 3) * 0.12 + between(r, -0.02, 0.02), between(r, 0.75, 1.15), between(r, 0.8, 1.2)]); }
	for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
		const o = (j * n + i) * 3, u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, s = (v - hor) * T; let l = 0;
		if (s < 0.003) { night(N, u, (v + 1) / (hor + 1), o, a, 0); for (const [x, y, , k] of orbs) l += (0.0035 * k) / ((u - x) ** 2 + (v - y) ** 2 + 0.006); l *= 0.6 + 0.5 * clamp(0.5 + N(u * 2.4, v * 5)); const wood = hor - 0.055 - 0.05 * N(u * 3 + 3, 1) - 0.028 * Math.abs(N(u * 15, 4)) - 0.012 * Math.abs(N(u * 60, 7)); if (v > wood) { a[o] = 0.003; a[o + 1] = 0.0035; a[o + 2] = 0.0035; l *= 0.12; far[j * n + i] = 60; } }
		else { const z = Math.min(60, eye / s), x = u * T * z, d2 = (u * u * T * T + s * s + 1) * z * z, g = 0.75 + 0.45 * N(x * 0.7, z * 0.35) + 0.35 * N(x * 5, z * 1.6), f1 = (28 / d2) * (0.3 + eye / Math.sqrt(d2)) * 0.2 + 0.003; a[o] = f1 * g; a[o + 1] = f1 * g * 0.95; a[o + 2] = f1 * g * 0.55; far[j * n + i] = z; for (const [X, , , k] of orbs) { const q = (x - X * T * 24) ** 2 + (z - 24) ** 2 + 26; l += (2.6 * k * g) / q; } }
		a[o] = a[o]! + l * 0.8; a[o + 1] = a[o + 1]! + l; a[o + 2] = a[o + 2]! + l * 0.86;
	}
	// The shutter was open too long: every light drew the same small wriggle.
	const way: [number, number][] = [[0, 0]]; let ang = r() * 6.28; for (let i = 0; i < 9; i++) { ang += between(r, -0.8, 0.8); const e = way[way.length - 1]!; way.push([e[0] + Math.cos(ang) * n * 0.0035, e[1] + Math.sin(ang) * n * 0.0035]); }
	for (const [x, y, w, k] of orbs) { const X = (x * 0.5 + 0.5) * n, Y = (y * 0.5 + 0.5) * n; way.slice(1).forEach((e, i) => hair(L, X + way[i]![0], Y + way[i]![1], X + e[0], Y + e[1], n * 0.019 * w, n * 0.019 * w, 50, [0.93, 1, 0.9], 5.5 * k, 2.2)); }
	// Something with its arms out: only a scarecrow.
	const zc = 11, U = P / zc, sx = n * between(r, 0.62, 0.7), sy = n / 2 + (hor * T + eye / zc) * P, K: Tone = [0.02, 0.018, 0.015], bar = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number) => hair(L, sx + x0 * U, sy - y0 * U, sx + x1 * U, sy - y1 * U, w0 * U, w1 * U, zc, K, 1, 1);
	bar(0, 0, 0.02, 2.05, 0.09, 0.08); bar(-0.82, 1.52, 0.84, 1.6, 0.08, 0.08); bar(-0.62, 1.5, 0.62, 1.58, 0.2, 0.22); bar(0, 1.55, 0.01, 0.75, 0.42, 0.62); bar(0.02, 1.82, 0.03, 1.94, 0.22, 0.22); bar(-0.2, 1.97, 0.26, 2.0, 0.06, 0.06); bar(0.02, 2.0, 0.05, 2.14, 0.22, 0.14); for (let i = 0; i < 9; i++) { const x = between(r, -0.75, 0.75), s = x < 0 ? -1 : 1; bar(x, 1.5, x + between(r, -0.05, 0.05), 1.5 - between(r, 0.12, 0.42), 0.07, 0.02); bar(s * between(r, 0, 0.26), 0.8, s * between(r, 0.05, 0.36), between(r, 0.42, 0.66), 0.09, 0.02); }
	weeds(L, r, hor, T, eye, 20, 4.4, 1100, 0.55, 30, () => 1); weeds(L, r, hor, T, eye, 4.4, 1.9, 700, 0.6, 26, (x) => 0.4 + 0.6 * Math.min(1, Math.abs(x - 0.5) * 2.4));
	return L;
}

/* ---------- film ---------- */

/** How dark or light the print gets, for light from 0 to 6. */
const CURVE = Float32Array.from({ length: 3001 }, (_, i) => { const z = Math.pow(1 - Math.exp(-(i / 500) * 1.35), 0.47); return z * 0.42 + z * z * (3 - 2 * z) * 0.58; });
/** What old instant film makes of light: soft, warm and flat, with a glow round what is bright and no true black. `size` is what it is printed at. */
function develop(L: Lit, size: number, seed: string, glow = 1): HTMLCanvasElement {
	const { n, a } = L, r = rng(seed + ':film'), N = swirl(seed + 'f'), m = Math.ceil(n / 4), B = m + (m >> 2), halo = field(B * 3, m, 1), H = halo.a;
	for (let j = 0, p = 0; j < n; j++) for (let i = 0; i < n; i++) { const h = (j >> 2) * B * 3 + (i >> 2); for (let q = 0; q < 3; q++, p++) { const v = a[p]!; if (v > 0.35) H[h + q * B] = H[h + q * B]! + (Math.min(3, v) - 0.35) / 16; } }
	// The three colours lie side by side, with gaps so that they do not run into each other.
	const wide = soften(copyOf(halo), m * 0.08).a; soften(halo, m * 0.022); for (let i = 0; i < H.length; i++) H[i] = (H[i]! * 0.34 + wide[i]! * 0.3) * glow * [1, 0.72, 0.46][Math.floor((i % (B * 3)) / B)]!;
	// Out of focus by a hair: each point takes a little of the four round it.
	const b = new Float32Array(a.length), w3 = n * 3; for (let j = 0, p = 0; j < n; j++) for (let i = 0; i < w3; i++, p++) b[p] = a[p]! * 0.4 + (a[i > 2 ? p - 3 : p]! + a[i < w3 - 3 ? p + 3 : p]! + a[j ? p - w3 : p]! + a[j < n - 1 ? p + w3 : p]!) * 0.15;
	const t = newCanvas(n, n), c = t.getContext('2d')!, im = c.createImageData(n, n), d = im.data, lo = [0.088, 0.074, 0.076], hi = [0.97, 0.92, 0.795], side = r() < 0.5 ? -1 : 1, o = [0, 0, 0];
	for (let j = 0, p = 0; j < n; j++) for (let i = 0; i < n; i++, p++) {
		const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, x = clamp(i / 4 - 0.4, 0, m - 1.001), y = clamp(j / 4 - 0.4, 0, m - 1.001), xi = Math.floor(x), yi = Math.floor(y), s = x - xi, w = y - yi, h = yi * B * 3 + xi, dn = yi < m - 1 ? B * 3 : 0, rt = xi < m - 1 ? 1 : 0, rim = 500 * (1 - 0.34 * Math.pow((u * u + v * v) * 0.9, 1.2)); let mean = 0;
		for (let q = 0; q < 3; q++) { const e = h + q * B, g = (H[e]! * (1 - s) + H[e + rt]! * s) * (1 - w) + (H[e + dn]! * (1 - s) + H[e + dn + rt]! * s) * w, z = CURVE[Math.min(3000, Math.max(0, (b[p * 3 + q]! + g) * rim)) | 0]!; o[q] = z; mean += z * (q === 0 ? 0.35 : q === 1 ? 0.5 : 0.15); }
		// The dyes never came out quite even.
		const blot = (N(u * 1.3 + 7, v * 1.3) * 0.022 + N(u * 5, v * 5 + 3) * 0.012) * (1.1 - mean), foot = 0.07 * Math.exp(-(1 - v) * 22) + 0.05 * Math.exp(-(1 + side * u) * 26);
		d[p * 4] = 255 * (lo[0]! + (hi[0]! - lo[0]!) * (mean + (o[0]! - mean) * 0.76) + blot + foot); d[p * 4 + 1] = 255 * (lo[1]! + (hi[1]! - lo[1]!) * (mean + (o[1]! - mean) * 0.76) + blot + foot * 0.72); d[p * 4 + 2] = 255 * (lo[2]! + (hi[2]! - lo[2]!) * (mean + (o[2]! - mean) * 0.76) + blot + foot * 0.5); d[p * 4 + 3] = 255;
	}
	c.putImageData(im, 0, 0);
	// Grain, at the size it is seen.
	const S = Math.round(size), out = newCanvas(S, S), g = out.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, S, S);
	const id = g.getImageData(0, 0, S, S), e = id.data, G = 251, raw = Float32Array.from({ length: G * G }, () => r() + r() + r() - 1.5), k = clamp(size / 300 - 0.6) * 0.5, noise = raw.map((z, i) => z * (1 - k) + (raw[(i + 1) % (G * G)]! + raw[(i + G) % (G * G)]! + raw[(i + G + 1) % (G * G)]!) * 0.5 * k);
	for (let j = 0, p = 0; j < S; j++) for (let i = 0; i < S; i++, p += 4) { const v = e[p + 1]! / 255, z = noise[((j + ((i / G) | 0) * 97) % G) * G + ((i + ((j / G) | 0) * 61) % G)]!, w = (6 + 25 * v * (1.15 - v)) * z, h = noise[(((j >> 1) + 120) % G) * G + (((i >> 1) + 40) % G)]! * 4; e[p] = e[p]! + w + h; e[p + 1] = e[p + 1]! + w; e[p + 2] = e[p + 2]! + w - h * 1.4; }
	g.putImageData(id, 0, 0);
	return out;
}

const SCENES: Record<string, (n: number, seed: string) => Lit> = { figure: woods, corridor, door, house, lights };
export function scene(name: string, seed: string, size: number) { const S = Object.hasOwn(SCENES, name) ? SCENES[name]! : woods; return develop(S(400, seed), size, seed); }

/** The writer's own picture, as if it had been taken with the same camera. */
function taken(img: Pic, size: number, seed: string): HTMLCanvasElement {
	const n = Math.round(clamp(size, 300, 640)), t = newCanvas(n, n), g = t.getContext('2d', { willReadFrequently: true })!, s = Math.max(n / img.width, n / img.height), w = img.width * s, h = img.height * s, L = dark(n);
	g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.imageSmoothingQuality = 'high'; g.drawImage(img, (n - w) / 2, (n - h) * 0.3, w, h);
	const d = g.getImageData(0, 0, n, n).data; for (let i = 0; i < n * n; i++) for (let q = 0; q < 3; q++) L.a[i * 3 + q] = Math.pow(d[i * 4 + q]! / 255, 2.1) * 1.5;
	return develop(L, size, seed, 0.55);
}

/* ---------- the card ---------- */

const lay = (c: Ctx, pic: HTMLCanvasElement, x: number, y: number, w: number, h: number, mode: GlobalCompositeOperation = 'source-over') => { c.save(); c.globalCompositeOperation = mode; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(pic, x, y, w, h); c.restore(); };
/** Fills a canvas point by point: `ink` gives red, green, blue and how much of it there is, all 0 to 1. */
function points(w: number, h: number, ink: (i: number, j: number, out: number[]) => void): HTMLCanvasElement {
	const t = newCanvas(w, h), c = t.getContext('2d')!, im = c.createImageData(t.width, t.height), d = im.data, o = [0, 0, 0, 0];
	for (let j = 0, p = 0; j < t.height; j++) for (let i = 0; i < t.width; i++, p += 4) { ink(i, j, o); d[p] = o[0]! * 255; d[p + 1] = o[1]! * 255; d[p + 2] = o[2]! * 255; d[p + 3] = o[3]! * 255; }
	c.putImageData(im, 0, 0); return t;
}

/** The mark of a finger, `R` units across: ridges that climb, turn over in a loop and come down again. */
function print(c: Ctx, x: number, y: number, R: number, rot: number, a: number, seed: string) {
	const q = Math.min(3, scaleOf(c)), N = swirl(seed), S = R * 2.9, m = S * q / 2, pic = keep(`print ${R} ${a} ${q} ${seed}`, [], () => points(S * q, S * q, (i, j, o) => {
		const u = (i - m) / q, v = (j - m) / q, e = Math.hypot(u / R, v / (R * 1.34)); o[0] = o[1] = o[2] = 1; if (e > 1.05) { o[3] = 0; return; }
		const bx = u + N(u * 0.05, v * 0.05) * 4 + N(u * 0.14, v * 0.14) * 0.9, by = v + N(u * 0.05 + 7, v * 0.05) * 4, t = by + R * 0.12, mid = t > 0 ? t * t * 0.016 : 0, turn = t < 0 ? Math.hypot((bx - mid) * 1.05, t * 0.86) : Math.abs(bx - mid) * (1.05 - Math.min(0.25, t * 0.007));
		// Under the loop the ridges run across.
		const flat = step(R * 0.42, R * 0.95, by + Math.abs(bx + R * 0.5) * 0.25), l = 0.5 + 0.5 * Math.sin((turn * (1 - flat) + (by * 0.9 + bx * bx * 0.008) * flat) * 3.2 + N(u * 0.3, v * 0.3) * 0.9), dry = step(-0.35, 0.45, N(u * 0.08 + 5, v * 0.08) + 0.7 * N(u * 0.5, v * 0.5)) * step(1.05, 0.55, e); o[3] = a * (0.16 + 0.84 * step(0.25, 0.85, l)) * dry;
	}));
	c.save(); c.translate(x, y); c.rotate(rot); lay(c, pic, -S / 2, -S / 2, S, S); c.restore();
}

/** A strip of masking tape, `len` by `wide`, its middle at `x`, `y`. `over` is where the edge of what it holds runs under it, seen from the middle. */
function tape(c: Ctx, x: number, y: number, len: number, wide: number, rot: number, seed: string, on: boolean, over: number) {
	const r = rng(seed + ':tape'), q = Math.min(3, Math.max(1.5, scaleOf(c) * 1.2)), P = 5, w = len + P * 2, h = wide + P * 2, p = new Path2D(), N = swirl(seed + 't');
	// Torn by hand: both ends are ragged, the long sides are straight.
	const end = (s: number) => { const at = s < 0 ? P : P + len; for (let i = 0; i <= 15; i++) { const v = (s < 0 ? 15 - i : i) / 15; p.lineTo(at + (N(v * 3 + s * 9, 1) * 3.4 + N(v * 11, s * 5) * 2.4) + s * -1.5, P + v * wide); } };
	p.moveTo(P + 4, P); end(1); end(-1); p.closePath();
	const pic = keep(`tape ${len} ${wide} ${rot} ${over} ${q} ${seed}`, [r], () => {
	const F = field(w, h, q), see = mask(w, h, q, (g) => g.fill(p)), rim = soften(copyOf(see), 0.8);
	hills(F, r, 11, 0.2, 0.1); hills(F, r, 5, 0.12, 0.2); hills(F, r, 46, 2.2); hills(F, r, 1.3, 0.05);
	for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) { const m = j * F.W + i; F.a[m] = F.a[m]! + rim.a[m]! * 0.7; const d = (j / q - h / 2) * Math.cos(rot) + (i / q - w / 2) * Math.sin(rot) - over; F.a[m] = F.a[m] + 1.15 * step(-3, 3, d + N(i / q * 0.07, 9) * 0.5); }
	const base: Tone = [228, 210, 168], old: Tone = [206, 180, 128]; return solid(F, see, (_, u, v) => { const t = clamp(0.3 + 0.35 * N(u * 0.05, v * 0.07) + 0.22 * N(u * 0.9, v * 0.12)); return [base[0] + (old[0] - base[0]) * t, base[1] + (old[1] - base[1]) * t, base[2] + (old[2] - base[2]) * t]; }, { shine: 0.12, gloss: 9, fill: 0.42, depth: 0.85 });
	});
	c.save(); c.translate(x, y); c.rotate(rot); c.translate(-w / 2, -h / 2);
	if (on || !isFlat()) { const k = scaleOf(c); c.save(); c.shadowColor = 'rgba(0,0,0,0.34)'; c.shadowBlur = 2.6 * k; c.shadowOffsetX = 0.5 * k; c.shadowOffsetY = 1.1 * k; c.fillStyle = 'rgba(210,185,130,0.9)'; c.fill(p); c.restore(); }
	c.globalAlpha = 0.9; lay(c, pic, 0, 0, w, h); c.restore();
}

/** A pin with a round head, stuck in at `x`, `y` and leaning a little. */
function pin(c: Ctx, x: number, y: number, color: string) {
	const R = 6.6, S = R * 2.2, k = scaleOf(c), q = Math.min(8, k * 2), F = field(S, S, q), hx = x + 2.6, hy = y - 7.5;
	for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) F.a[j * F.W + i] = Math.sqrt(Math.max(0, R * R - (i / q - S / 2) ** 2 - (j / q - S / 2) ** 2));
	c.save(); c.lineCap = 'round'; c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 3 * k; c.strokeStyle = c.fillStyle = 'rgba(0,0,0,0.32)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8, y + 6); c.stroke(); c.beginPath(); c.ellipse(x + 11, y + 8, R * 1.05, R * 0.86, 0.6, 0, 6.29); c.fill(); c.restore();
	c.save(); c.fillStyle = 'rgba(40,25,10,0.6)'; c.beginPath(); c.ellipse(x, y, 1.5, 1.1, 0, 0, 6.29); c.fill(); c.lineCap = 'round'; c.strokeStyle = '#8d8f90'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(hx, hy); c.stroke(); c.strokeStyle = '#eceeee'; c.lineWidth = 0.4; c.beginPath(); c.moveTo(x - 0.3, y); c.lineTo(hx - 0.3, hy); c.stroke(); c.restore();
	lay(c, solid(F, mask(S, S, q, (g) => { g.beginPath(); g.arc(S / 2, S / 2, R, 0, 6.29); g.fill(); }), color, { shine: 1.1, gloss: 70, fill: 0.3, mirror: 0.12 }), hx - S / 2, hy - S / 2, S, S);
}

/** The card: 88 mm wide, with a 79 mm picture. `h` is how high it is, `write` puts the words on the white, `on` says that it lies on paper. */
const CARD = 333, SIDE = 298, TOP = 19.5, FOOT = 88;
function instant(c: Ctx, x: number, y: number, h: number, pic: HTMLCanvasElement, seed: string, on: boolean, write: (g: Ctx) => void) {
	const W = CARD, k = scaleOf(c), r = rng(seed + ':card'), N = swirl(seed + 'c'), p = box(x, y, W, h, 3.4), X = x + (W - SIDE) / 2, Y = y + TOP, hole = box(X, Y, SIDE, SIDE, 1.5);
	if (on || !isFlat()) {
		// Held at the top and curling at the foot, so its shadow grows on the way down.
		const cast = (q: Path2D, a: number, blur: number, dx: number, dy: number) => { c.save(); c.shadowColor = `rgba(0,0,0,${a})`; c.shadowBlur = blur * k; c.shadowOffsetX = dx * k; c.shadowOffsetY = dy * k; c.fillStyle = '#000'; c.fill(q); c.restore(); };
		const low = new Path2D(); low.moveTo(x + 8, y + 40); low.lineTo(x + W - 6, y + 30); low.lineTo(x + W - 1, y + h - 2); low.quadraticCurveTo(x + W * 0.55, y + h - 12, x + 3, y + h - 3); low.closePath();
		cast(low, 0.5, 13, 3.5, 8); cast(p, 0.3, 6, 1, 2.6); cast(p, 0.42, 1.8, 0.3, 0.8);
	}
	c.save(); c.translate(0.5, 1.2); c.fillStyle = '#9c8f74'; c.fill(p); c.translate(-0.2, -0.5); c.fillStyle = '#c9bea3'; c.fill(p); c.restore();
	c.save(); c.clip(p); c.fillStyle = '#f3efe5'; c.fillRect(x, y, W, h);
	// White that has yellowed from the edges in, and the grey of many fingers.
	lay(c, keep(`white ${h} ${seed}`, [], () => points(W * 0.6, h * 0.6, (i, j, o) => { const u = i / 0.6, v = j / 0.6; if (u > 24 && u < W - 24 && v > TOP + 6 && v < TOP + SIDE - 6) { o[3] = 0; return; } const e = Math.min(u, W - u, v, h - v), b = 0.16 * Math.max(0, N(u * 0.022 + 9, v * 0.03) - 0.25); o[0] = 0.84 - b; o[1] = 0.71 - b; o[2] = 0.43; o[3] = clamp(0.07 + 0.2 * Math.exp(-e / 5) + 0.09 * N(u * 0.009, v * 0.009) + 0.05 * N(u * 0.03, v * 0.03) + b); })), x, y, W, h);
	lay(c, pic, X, Y, SIDE, SIDE); write(c);
	const q = Math.min(2, Math.max(1, k)), [dents, steps, glare] = keep(`card ${h} ${q} ${seed}`, [r], () => {
	// Its shape, worked out small: a curl, a few dents and a bent corner.
	const z = 0.5, low = field(W, h, z), side = r() < 0.5 ? 1 : -1; hills(low, r, 130, 2.4); hills(low, r, 48, 0.42);
	for (let j = 0; j < low.H; j++) for (let i = 0; i < low.W; i++) { const u = i / z / (W / 2) - 1, v = j / z / h; low.a[j * low.W + i] = low.a[j * low.W + i]! + 5.4 * u * u + 7.5 * v * v * v; }
	// The step down to the picture, the rim of the card and the pod under the foot, worked out large.
	const F = field(W, h, q), ease = (v: number, a: number, b: number, s: number) => step(a - s, a + s, v) * step(b + s, b - s, v), along = (len: number, a: number, b: number, s: number) => Float32Array.from({ length: Math.ceil(len * q) }, (_, i) => ease((i + 0.5) / q, a, b, s));
	const wx = along(W, X - x, X - x + SIDE, 0.8), wy = along(h, TOP, TOP + SIDE, 0.8), rx = along(W, 0.6, W - 0.6, 1.5), ry = along(h, 0.6, h - 0.6, 1.5), px = along(W, 26, W - 26, 13), py = along(h, TOP + SIDE + 34, h - 24, 9), grit = field(W, h, q); hills(grit, r, 1.9, 0.022);
	for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) { const o = j * F.W + i, w = wx[i]! * wy[j]!; F.a[o] = rx[i]! * ry[j]! * 1.5 - w * 0.6 + px[i]! * py[j]! * 0.35 + grit.a[o]! * (1 - w); }
	ridge(F, W / 2 + side * (W / 2 - between(r, 20, 34)), h + 2, W / 2 + side * (W / 2 + 2), h - between(r, 22, 40), 0.9, 3, 0, false);
	// What the glossy face mirrors: a window, bent by every dent, and the haze of the room.
	const cx = W * 0.5, ux = Math.cos(0.3), uy = Math.sin(0.3), at = (i: number, j: number) => low.a[clamp(j, 0, low.H - 1) * low.W + clamp(i, 0, low.W - 1)]!, pane = (t: number, half: number) => step(half + 5, half - 5, Math.abs(t));
	return [shading(low), shading(F), points(low.W, low.H, (i, j, o) => {
		const u0 = i / z, v0 = j / z, u = u0 + 560 * (at(i + 1, j) - at(i - 1, j)) * z * 0.5 - cx + 74, v = v0 + 560 * (at(i, j + 1) - at(i, j - 1)) * z * 0.5 - 74, a = u * ux + v * uy, b = v * ux - u * uy, glass = pane(a, 62) * pane(b, 104) * (1 - 0.8 * step(7, 2, Math.abs(a))) * (1 - 0.8 * step(7, 2, Math.abs(b + 24)));
		o[0] = 1; o[1] = 0.985; o[2] = 0.95; o[3] = clamp((glass * 0.15 + 0.12 * Math.exp(-((u0 / W) * 1.5 + (v0 / h) * 2.1)) + 0.05 * Math.max(0, N(u0 * 0.012, v0 * 0.012))) * (u0 > X - x && u0 < X - x + SIDE && v0 > TOP && v0 < TOP + SIDE ? 1 : 0.4) * (0.94 + 0.1 * N(u0 * 0.2, v0 * 0.03)));
	})] as const;
	}, dots);
	lay(c, dents, x, y, W, h, 'hard-light'); lay(c, steps, x, y, W, h, 'hard-light'); lay(c, glare, x, y, W, h);
	c.clip(hole); print(c, X + SIDE * between(r, 0.8, 0.9), Y + SIDE * between(r, 0.8, 0.9), 27, between(r, -0.7, -0.2), 0.17, seed + 'p1'); print(c, X + SIDE * between(r, 0.02, 0.1), Y + SIDE * between(r, 0.45, 0.65), 25, between(r, 0.3, 0.9), 0.1, seed + 'p2');
	for (let i = 0; i < 26; i++) { const u = X + r() * SIDE, v = Y + r() * SIDE, a = between(r, -0.9, 0.9), l = between(r, 6, 60); c.strokeStyle = `rgba(255,252,240,${between(r, 0.03, 0.13)})`; c.lineWidth = between(r, 0.18, 0.42); c.beginPath(); c.moveTo(u, v); c.quadraticCurveTo(u + Math.cos(a) * l * 0.5 + between(r, -2, 2), v + Math.sin(a) * l * 0.5, u + Math.cos(a) * l, v + Math.sin(a) * l); c.stroke(); }
	for (let i = 0; i < 46; i++) { c.fillStyle = `rgba(255,250,236,${between(r, 0.1, 0.5)})`; c.beginPath(); c.arc(X + r() * SIDE, Y + r() * SIDE, between(r, 0.18, 0.55), 0, 6.3); c.fill(); }
	c.restore();
}

/** A leaf off a yellow pad, for words that do not fit under the picture. Its waves are worked out small and its tooth is a tile, so a long one stays quick. */
function pad(c: Ctx, x: number, y: number, w: number, h: number, seed: string, write: (g: Ctx) => void) {
	const r = rng(seed + ':pad'), N = swirl(seed + 'y'), pts = edge(w, h, r, { amp: 0.35, fine: 0.1 }).map(([u, v]): [number, number] => (v < 3 && u > 2 && u < w - 2 ? [u, v + (Math.round(u / 2.2) % 2 ? 1.1 : 0) + r() * 0.5] : [u, v])), p = path(pts, x, y);
	shade(c, p, 8, '#e9d98f'); c.save(); c.clip(p); c.fillStyle = '#f1e199'; c.fillRect(x - 2, y - 2, w + 4, h + 4);
	const [age, waves, tile] = keep(`pad ${w} ${h} ${seed}`, [r], () => {
	const F = field(w, h, 0.6); hills(F, r, 210, 9); hills(F, r, 90, 1.7); hills(F, r, 34, 0.3); for (let i = 0; i < 5; i++) { const u = r() * w, v = r() * h, a = r() * 6.28, l = between(r, 60, 240); ridge(F, u, v, u + Math.cos(a) * l, v + Math.sin(a) * l, between(r, 0.5, 1.4) * (i % 2 ? 1 : -1), between(r, 6, 16), between(r, -6, 6)); }
	const T = field(128, 128, 2); hills(T, r, 7, 0.03); hills(T, r, 1.7, 0.035, 0.6);
	return [points(w * 0.3, h * 0.3, (i, j, o) => { const u = i / 0.3, v = j / 0.3, e = Math.min(u, w - u, v, h - v); o[0] = 0.66; o[1] = 0.49; o[2] = 0.17; o[3] = clamp(0.05 + 0.16 * N(u * 0.008, v * 0.008) + 0.08 * N(u * 0.03, v * 0.03) + 0.2 * Math.exp(-e / 16)); }), shading(F), shading(T)] as const;
	}, dots);
	lay(c, age, x, y, w, h); write(c); lay(c, waves, x, y, w, h, 'hard-light');
	const g = c.createPattern(tile, 'repeat'); if (g) { g.setTransform(new DOMMatrix([0.5, 0, 0, 0.5, x, y])); c.globalCompositeOperation = 'hard-light'; c.fillStyle = g; c.fillRect(x, y, w, h); }
	c.restore();
}
/** Moves every line onto the next free rule. */
function ruled(q: Flow, lead: number): Flow {
	let n = 0, end = 0; const lines = q.lines.map((l) => { if (l.y - end > lead * 0.4) n++; const d = n * lead - l.y; end = l.y + l.h; n++; return { ...l, y: l.y + d, h: lead, items: l.items.map((i) => ({ ...i, y: i.y + d })) }; });
	return { ...q, lines, h: n * lead };
}

const PENS = ['marker', 'plain', 'flowing', 'scrawl', 'old', 'formal'];
export const photo: Style = {
	id: 'photo', name: 'Instant photo', free: false, about: 'A square instant photograph with a line in marker under it. Longer text goes on a yellow page that it is taped to.',
	fields: [['caption', 'the line under the picture; left out, your text goes there'], ['date', 'small, in the corner'], ['image', 'a picture in your vault', 'picture'], ['scene', 'what it shows when you give no picture: figure, corridor, house, door or lights', ['figure', 'corridor', 'house', 'door', 'lights']], ['tape', 'yes, pin or no', ['yes', 'pin', 'no']], ['hand', 'marker, plain, flowing, scrawl, old or formal', PENS], ['ink', 'black, blue, red, green, violet or brown', ['black', 'blue', 'red', 'green', 'violet', 'brown']]],
	sample: { fields: { date: 'Oct 9' }, body: '8 of 8.\nHe is closer in every one.' },
	make(H, m) {
		const want = f(H, 'hand').toLowerCase().trim(), pen = Object.hasOwn(HANDS, want) ? HANDS[want] : undefined, hd = pen ?? { family: 'HM Marker', size: 21.5, lead: 27 }, col = own({ ...INK, black: '#17161c', blue: '#1c2f7a', red: '#97161a' }, f(H, 'ink', 'black'), 'black');
		const cap = f(H, 'caption'), date = f(H, 'date'), room = SIDE - 6, plainly: Handout = { ...H, fields: { ...H.fields, script: '' } }, mine: Block[] = cap ? [{ k: 'p', runs: inline(cap) }] : body(H);
		const inked = (h: Handout, q: { family: string; size: number; lead: number }, o: Partial<Look>): Look => look(h, { ...q, color: col, wobble: pen ? 1 : 0.6, hFamily: q.family, hWeight: 400, hSize: q.size * 1.15, sigFamily: q.family, sigSize: q.size, para: q.lead * 0.2, ...o });
		let L = inked(cap ? plainly : H, hd, { align: 'center', hAlign: 'center' }), fl = flow(m, mine, L, room, H.seed);
		const D = rows(m, date, hd.family, room * 0.96, Math.min(L.size, hd.size * 1.12) * 0.66, { floor: 0.9 }), dh = date ? D.size * 1.25 + D.extra : 0, space = FOOT - 19 - dh, small = Math.min(L.size, pen ? 15.5 : 13.2);
		// Too long: smaller letters first, then a deeper foot, then a page of its own.
		while (fl.h > space && L.size > small) { const s = 0.96; L = { ...L, size: L.size * s, lead: L.lead! * s, para: L.para! * s, hSize: L.hSize! * s, sigSize: L.sigSize! * s }; fl = flow(m, mine, L, room, H.seed); }
		const more = Math.max(0, fl.h - space), fits = more <= 48, foot = FOOT + (fits ? more : 0) + (date ? D.extra : 0), high = TOP + SIDE + foot, rest = fits ? (cap ? body(H) : []) : cap ? [...mine, ...body(H)] : mine, how = f(H, 'tape', 'yes').toLowerCase(), held = how.startsWith('pin') ? 'pin' : has(how) ? 'tape' : '';
		const shot = (c: Ctx, k: number, x: number, y: number, on: boolean) => {
			const what = f(H, 'scene', 'figure').toLowerCase(), size = SIDE * k;
			instant(c, x, y, high, keep(`film ${H.pic ? idOf(H.pic) : what} ${size} ${H.seed}`, [], () => (H.pic ? taken(H.pic, size, H.seed) : scene(what, H.seed, size))), H.seed, on, (g) => {
				g.save(); g.globalCompositeOperation = 'multiply'; g.translate(x + CARD / 2, y + TOP + SIDE + 7 + (foot - 17 - dh) / 2); g.rotate(between(rng(H.seed + 'tilt'), -0.028, 0.012)); if (fits) paintFlow(g, fl, -room / 2, -fl.h / 2, L); g.restore();
				if (date) { g.save(); g.globalCompositeOperation = 'multiply'; put(g, D, x + CARD - 19, y + high - 11, col, { align: 'right', up: true }); g.restore(); }
			});
			const r = rng(H.seed + ':held'); if (held === 'tape') tape(c, x + CARD / 2 + between(r, -14, 14), y + between(r, 0, 4), between(r, 108, 126), 46, between(r, -0.09, 0.07), H.seed, on, -2); else if (held) pin(c, x + CARD / 2 + between(r, -8, 8), y + 13, '#b3241c');
		};
		if (!rest.length) { const up = held === 'tape' ? 24 : held ? 2 : 0; return { w: CARD + M * 2, h: high + up + M * 2, paint: (c, k) => shot(c, k, M, M + up, false) }; }
		const words = rest.reduce((a, b) => a + b.runs.reduce((q, t) => q + t.t.split(/\s+/).length, 0), 0), ph = pen ?? HANDS.plain!, sc = words > 420 ? 0.8 : words > 180 ? 0.9 : 1, W = 500, left = 76, lead = ph.lead * sc * zoom(H), P: Look = { ...inked(H, { family: ph.family, size: ph.size * sc, lead: ph.lead * sc }, { color: pen ? col : INK.blue!, wobble: 1, hWeight: 700, hSize: ph.size * sc, sigSize: ph.size * sc, hi: '#ff9a62' }), lead, para: lead };
		const q = ruled(flow(m, rest, P, W - left - 34, H.seed), lead), top = 36 + high + lead * 1.4, h = Math.max(700, top + q.h + lead * 1.6);
		return { w: W + M * 2, h: h + M * 2, cuts: gaps({ top: M + top, f: q }), paint: (c, k) => {
			pad(c, M, M, W, h, H.seed, (g) => {
				const r = rng(H.seed + ':rules'); g.lineWidth = 0.8; g.strokeStyle = 'rgba(76,116,160,0.55)'; for (let y = M + top + lead * 0.9 - lead * Math.floor((top - 58) / lead); y < M + h - 8; y += lead) { g.beginPath(); g.moveTo(M, y); g.lineTo(M + W, y + between(r, -0.3, 0.3)); g.stroke(); }
				g.strokeStyle = 'rgba(190,70,62,0.6)'; for (const x of [left - 14, left - 11]) { g.beginPath(); g.moveTo(M + x, M); g.lineTo(M + x, M + h); g.stroke(); } paintFlow(g, q, M + left, M + top, P);
			});
			c.save(); c.translate(M + W / 2 + 8, M + 36 + high / 2); c.rotate(between(rng(H.seed + 'lie'), -0.035, 0.03)); shot(c, k, -CARD / 2, -high / 2, true); c.restore();
		} };
	},
};
