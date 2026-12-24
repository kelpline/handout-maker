/** An old leather-bound book, lying shut, seen from above. */
import { body, f, gaps, has, look, M, tint, zoom, type Page, type Style } from '../kit';
import { box, corner, edge, emblem, mix, newCanvas, path, rgb, settle, shade, sheet, type Pic } from '../paper';
import { keep, printOf } from '../keep';
import { field, hills, mask, type Field } from '../relief';
import { between, rng, type Rng } from '../rng';
import { flow, paintFlow, put, rows, type Ctx, type Flow, type Look } from '../text';
import { scaleOf, sunk } from '../things';

type Tint = readonly [number, number, number];
const smooth = (t: number) => { const u = t < 0 ? 0 : t > 1 ? 1 : t; return u * u * (3 - 2 * u); };
const lay = (c: Ctx, pic: HTMLCanvasElement, x: number, y: number, w: number, h: number) => { c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(pic, x, y, w, h); c.restore(); };

/* ---------- light ---------- */

/** The light, as in the rest of the designs: up and to the left, a little in front. */
const LX = -0.46, LY = -0.6, LZ = 0.655, N = 160;
const rooms = new Map<number, Float32Array>();
/** What a shiny thing mirrors, looked up by how its surface leans: a window up on the left, a strip of light on the right, a dim room. `dull` blurs it. */
function room(dull: number): Float32Array {
	const old = rooms.get(dull); if (old) return old;
	const t = new Float32Array(N * N), a = [0.888, -0.311, 0.339] as const, b = [LY * a[2] - LZ * a[1], LZ * a[0] - LX * a[2], LX * a[1] - LY * a[0]] as const;
	for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
		let x = (i / (N - 1)) * 2 - 1, y = (j / (N - 1)) * 2 - 1, d = x * x + y * y; if (d > 0.995) { const s = Math.sqrt(0.995 / d); x *= s; y *= s; d = 0.995; }
		const z = Math.sqrt(1 - d), rx = 2 * z * x, ry = 2 * z * y, rz = 2 * z * z - 1, p = rx * LX + ry * LY + rz * LZ;
		let e = 0.3 + 0.16 * (-ry * 0.7 - rx * 0.5) + (rz < 0 ? 0.1 * rz : 0.08 * rz);
		if (p > 0.05) { const u = Math.abs(rx * a[0] + ry * a[1] + rz * a[2]) / p, v = Math.abs(rx * b[0] + ry * b[1] + rz * b[2]) / p; e += 1.25 * smooth(1 - (u - 0.4) / dull) * smooth(1 - (v - 0.55) / dull) * (1 - dull * 0.35); }
		const s = rx * 0.86 + ry * 0.12 + rz * 0.5; if (s > 0) e += 0.42 * Math.exp(-((1 - s) * (1 - s)) / (0.004 + dull * 0.05));
		e += 0.18 * Math.exp(-((1 - ry) * (1 - ry)) / 0.12) + 0.14 * Math.exp(-((1 - rx) * (1 - rx)) / 0.2);
		t[j * N + i] = Math.max(0.04, e);
	}
	rooms.set(dull, t); return t;
}
const leans = (nx: number, ny: number) => ((ny * 79.5 + 80) | 0) * N + ((nx * 79.5 + 80) | 0);
/** Where the light is kept off by something higher, from 1 in the light to 0 in the shade. Each row looks along the light at the row above. */
function thrown(F: Field, soft: number): Float32Array {
	const { W, H, q, a } = F, out = new Float32Array(W * H), dx = LX / LY, drop = (Math.hypot(1, dx) * LZ) / Math.hypot(LX, LY) / q; let up = new Float32Array(W + 1).fill(-1e6), now = new Float32Array(W + 1).fill(-1e6);
	for (let y = 0; y < H; y++) {
		const o = y * W;
		for (let x = 0; x < W; x++) { const h = a[o + x]!, l = up[x]!, s = l + (up[x + 1]! - l) * (1 - dx) - drop, d = (s - h) / soft; out[o + x] = d <= 0 ? 1 : d >= 1 ? 0 : 1 - d; now[x + 1] = s > h ? s : h; }
		const t = up; up = now; now = t;
	}
	return out;
}
/** Blurs a grid with a soft brush of `R` units. It goes row by row in both directions, which is several times quicker than relief's `soften` on a big grid. */
function blur(F: Field, R: number): Field {
	const { W, H, q, a } = F, n = Math.max(1, Math.round(R * q * 0.75)), w = 1 / (2 * n + 1), t = new Float32Array(W * H), sum = new Float64Array(W);
	for (let k = 0; k < 2; k++) {
		for (let y = 0; y < H; y++) { const o = y * W, end = o + W - 1; let s = a[o]! * (n + 1); for (let i = 1; i <= n; i++) s += a[Math.min(end, o + i)]!; for (let x = o; x <= end; x++) { t[x] = s * w; s += a[x + n + 1 > end ? end : x + n + 1]! - a[x - n < o ? o : x - n]!; } }
		for (let x = 0; x < W; x++) { let s = t[x]! * (n + 1); for (let i = 1; i <= n; i++) s += t[Math.min(H - 1, i) * W + x]!; sum[x] = s; }
		for (let y = 0; y < H; y++) { const o = y * W, on = Math.min(H - 1, y + n + 1) * W, off = Math.max(0, y - n) * W; for (let x = 0; x < W; x++) { a[o + x] = sum[x]! * w; sum[x] = sum[x]! + t[on + x]! - t[off + x]!; } }
	}
	return F;
}
const blurred = (F: Field, R: number) => blur({ ...F, a: F.a.slice() }, R);
/** Rolling noise worked out on a coarse grid and stretched: cheap, for anything wider than a few units. */
function drift(W: number, H: number, q: number, r: Rng, list: readonly (readonly [cell: number, amp: number])[]): Float32Array {
	const s = Math.min(q, 5 / Math.min(...list.map((l) => l[0]))), G = field(W / q + 3 / s, H / q + 3 / s, s), out = new Float32Array(W * H), k = s / q, a = G.a, at = new Int32Array(W), fx = new Float32Array(W);
	for (const [cell, amp] of list) hills(G, r, cell, amp);
	for (let x = 0; x < W; x++) { at[x] = Math.floor(x * k); fx[x] = x * k - at[x]!; }
	for (let y = 0; y < H; y++) { const v = y * k, j = Math.floor(v), fy = v - j, o = j * G.W, e = y * W; for (let x = 0; x < W; x++) { const n = o + at[x]!, u = fx[x]!, p = a[n]! + (a[n + 1]! - a[n]!) * u, m = n + G.W; out[e + x] = p + (a[m]! + (a[m + 1]! - a[m]!) * u - p) * fy; } }
	return out;
}

/* ---------- leather ---------- */

interface Tile { n: number; grain: Float32Array; fine: Float32Array }
/** A patch of hide that joins up with itself: pebbles with creases between them, 0 in a crease and 1 on a pebble, and a finer unevenness. Whoever uses it bends it, so that no two parts look alike. */
const patch = (q: number, seed: string) => keep(`patch ${q} ${seed}`, [], () => pebbles(q, seed), (t) => t.n * t.n * 2);
function pebbles(q: number, seed: string): Tile {
	const cells = 58, n = Math.max(64, Math.round(cells * 3.2 * q)), g = n / cells, r = rng(seed + ':grain'), w = cells + 2, X = new Float32Array(w * w), Y = new Float32Array(w * w), grain = new Float32Array(n * n), fine = new Float32Array(n * n);
	for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) { const px = between(r, -0.1, 1.1), py = between(r, -0.1, 1.1); for (const b of [j + 1, j + 1 - cells, j + 1 + cells]) for (const a of [i + 1, i + 1 - cells, i + 1 + cells]) if (a >= 0 && a < w && b >= 0 && b < w) { X[b * w + a] = a + px; Y[b * w + a] = b + py; } }
	for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
		const u = x / g + 1, v = y / g + 1, cx = Math.floor(u), cy = Math.floor(v); let a = 9, c = 9;
		for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1, m = j * w + i; i <= cx + 1; i++, m++) { const dx = X[m]! - u, dy = Y[m]! - v, d = dx * dx + dy * dy; if (d < a) { c = a; a = d; } else if (d < c) c = d; }
		const e = Math.min(1, (Math.sqrt(c) - Math.sqrt(a)) * 1.55); grain[y * n + x] = e * (2 - e) * (1 - a * 0.55);
	}
	for (const [k, amp] of [[Math.round(cells * 0.46), 0.9], [Math.round(cells * 1.15), 0.9]] as const) {
		const V = Float32Array.from({ length: k * k }, () => (r() - 0.5) * amp);
		for (let y = 0; y < n; y++) { const v = (y / n) * k, j = Math.floor(v), fy = smooth(v - j), o = (j % k) * k, p = ((j + 1) % k) * k; for (let x = 0; x < n; x++) { const u = (x / n) * k, i = Math.floor(u), fx = smooth(u - i), i2 = (i + 1) % k, a = V[o + i]! + (V[o + i2]! - V[o + i]!) * fx, b = V[p + i]! + (V[p + i2]! - V[p + i]!) * fx; fine[y * n + x] = fine[y * n + x]! + a + (b - a) * fy; } }
	}
	return { n, grain, fine };
}

interface Hide { base: string; dark: string; light: string; worn: string }
const HIDES: Record<string, Hide> = {
	brown: { base: '#66391d', dark: '#24110a', light: '#855029', worn: '#b98852' }, black: { base: '#2c2726', dark: '#0c0a0a', light: '#443c3a', worn: '#8a6d52' },
	red: { base: '#661b17', dark: '#240707', light: '#832a20', worn: '#b06a48' }, green: { base: '#29402f', dark: '#0b1610', light: '#395740', worn: '#8f8257' }, blue: { base: '#223553', dark: '#091220', light: '#324a70', worn: '#8a7c64' },
};
/** Dark, middle, bright and brightest of each metal. */
const METALS: Record<string, readonly [string, string, string, string]> = {
	brass: ['#171005', '#6d4e20', '#cfa552', '#fff5d2'], iron: ['#0b0b0c', '#3a3836', '#8f8b85', '#efece6'], silver: ['#101214', '#5c6267', '#c0c6ca', '#ffffff'], gold: ['#3a1e05', '#a87420', '#f0c65c', '#fffbe2'],
};
/** 256 colours from dark to bright. */
function ramp(m: readonly [string, string, string, string]): Float32Array {
	const s = m.map(rgb), at = [0, 0.3, 0.68, 1], t = new Float32Array(256 * 3);
	for (let i = 0; i < 256; i++) { const v = i / 255; let k = 0; while (k < 2 && v > at[k + 1]!) k++; const u = (v - at[k]!) / (at[k + 1]! - at[k]!); for (let c = 0; c < 3; c++) t[i * 3 + c] = s[k]![c]! + (s[k + 1]![c]! - s[k]![c]!) * u; }
	return t;
}

/** Widths of the back of the book and of what shows of its sides, and how far the round of the back lies below the boards. */
const SPINE = 48, SIDE = 20, ROUND = 10;
interface Shape { w: number; h: number; bands: number[] }
/** How far down the picture the round of the back slips, seen a little from the right and from below. */
const slip = (u: number) => { const s = Math.min(1, Math.max(0, 1 - (u - 4) / (SPINE - 6))); return ROUND * (1 - Math.sqrt(1 - s * s * 0.99)); };

/** The front board and the back. `gilt` draws what is pressed in with gold leaf (what is drawn in blue as well keeps its gold), `blind` what is pressed in without. */
function cover(c: Ctx, x: number, y: number, G: Shape, hide: Hide, seed: string, q: number, skin: Tile, gilt: (g: Ctx) => void, blind: (g: Ctx) => void) {
	const w = SPINE + G.w, h = G.h + ROUND, W = Math.max(1, Math.ceil(w * q)), H = Math.max(1, Math.ceil(h * q));
	// Gold in the red, plain tooling in the green.
	const t = newCanvas(W, H), g = t.getContext('2d', { willReadFrequently: true })!; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.scale(q, q); g.fillStyle = g.strokeStyle = '#ff0000'; gilt(g); g.fillStyle = g.strokeStyle = '#00ff00'; blind(g);
	const ink = g.getImageData(0, 0, W, H).data;
	lay(c, keep(`cover ${hide.base} ${G.w} ${G.h} ${G.bands.join()} ${q} ${seed} ${printOf(ink)}`, [], () => tooled(t, g, ink, G, hide, seed, q, skin)), x, y, W / q, H / q);
}
/** The leather with that drawing pressed into it. */
function tooled(t: HTMLCanvasElement, g: Ctx, ink: Uint8ClampedArray, G: Shape, hide: Hide, seed: string, q: number, skin: Tile): HTMLCanvasElement {
	const w = SPINE + G.w, h = G.h + ROUND, F = field(w, h, q), { W, H, a: z } = F, r = rng(seed + ':hide'), S = SPINE;
	const lie = drift(W, H, q, r, [[130, 2.6], [46, 1.5], [21, 0.6]]), tone = drift(W, H, q, r, [[150, 0.7], [52, 0.5], [17, 0.45]]);
	for (let i = 0; i < 26; i++) scratch(F, r);
	// The same drawing a little blurred gives the slope of the edges, and blurred a lot the give of the leather round them.
	const read = () => g.getImageData(0, 0, W, H).data, small = (n: number) => { const s = newCanvas(W / n, H / n), e = s.getContext('2d')!; e.imageSmoothingQuality = 'high'; e.drawImage(t, 0, 0, s.width, s.height); return s; };
	const near2 = small(2), wide2 = small(5 * q); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.imageSmoothingQuality = 'high'; g.drawImage(near2, 0, 0, W, H); const bed = read(); g.drawImage(wide2, 0, 0, W, H); const give = read();
	const see = new Float32Array(W * H), rub = new Float32Array(W * H), grain = new Float32Array(W * H), fine = new Float32Array(W * H), notch = new Float32Array(W), back = new Float32Array(W), down = new Float32Array(W), n0 = skin.n, sg = skin.grain, sf = skin.fine;
	for (let i = 0; i < W; i++) {
		const u = i / q, s = Math.min(1, Math.max(0, 1 - u / (S - 7))); notch[i] = 5.5 * Math.exp(-(((u - S + 1) / 5) ** 2)); down[i] = slip(u);
		back[i] = (u < S ? 4 : 4 * smooth(1 - (u - S) / 6)) - 19 * s ** 1.9 - 13 * (1 - Math.sqrt(1 - s ** 4 * 0.985)) - 6.4 * Math.exp(-(((u - S + 1) / 4.8) ** 2));
	}
	const in0 = Math.ceil((S + 60) * q), in1 = Math.floor((w - 60) * q);
	for (let j = 0; j < H; j++) {
		const v = j / q, tall = Math.min(v, G.h - v);
		for (let i = 0, n = j * W; i < W; i++, n++) {
			const L = lie[n]!; let k = L * 0.6;
			if (i < in0 || i > in1 || tall < 60) {
				const u = i / q, dip = notch[i]!, dy = tall - dip, dx = Math.min(u - S + 6, w - u); let d = dx < 8 && dy < 8 ? 8 - Math.hypot(8 - dx, 8 - dy) : Math.min(dx, dy), lift = 0; k += back[i]!;
				// How far this point is inside the outline, with rounded corners: the board, or the back, whichever is nearer.
				if (u < S + 36) {
					const v2 = v - down[i]!; let near = 99; for (const b of G.bands) if (Math.abs(v2 - b) < Math.abs(near)) near = v2 - b;
					if (u < S + 10) { const ex = Math.min(u - 4 + 3.6 * Math.exp(-((near / 6.4) ** 4)), S + 10 - u), ey = Math.min(v2, G.h - v2) - dip - 2.5; d = Math.max(d, ex < 8 && ey < 8 ? 8 - Math.hypot(8 - ex, 8 - ey) : Math.min(ex, ey)); }
					if (near < 14 && near > -14) { const e = Math.max(0, (u - S - 2) / 32), p = Math.exp(-((near / (6.4 * (1 - 0.35 * e))) ** 4)) * (1 - smooth(e)); lift = p; k += p * (6.4 + 4.2 * Math.exp(-(((u - S + 1) / 5) ** 2))); }
				}
				if (d <= -1) { z[n] = -30; continue; }
				see[n] = Math.min(1, Math.max(0, d * q + 0.5));
				const e = Math.max(0, d); if (e < 5) k -= 5 - Math.sqrt(25 - (5 - e) ** 2); if (e < 18) k -= 1.4 * (1 - e / 18) ** 2;
				// Where hands and shelves have rubbed the colour off, and (below nought) where dirt has darkened it.
				rub[n] = Math.max(0, 1 - e / 4.4) * 0.95 + lift * (u < S ? 0.42 : 0.24) + Math.max(0, 1 - Math.hypot(Math.max(0, w - u - 4), Math.max(0, tall - 4)) / 34) * 0.5 - (u > S ? 0.42 * smooth(1 - e / 60) * smooth(e / 8) : -0.1);
			} else see[n] = 1;
			// The patch of hide, bent by the lie of the leather and shifted from row to row.
			let pu = i + L * 5 * q + 7 * n0, pv = j - L * 3.4 * q + 7 * n0; const row = Math.floor(pv / n0); pv -= row * n0; pu += row * 61 * q; pu -= Math.floor(pu / n0) * n0; const a = pu | 0, b = pv | 0, fu = pu - a, fv = pv - b, a1 = a + 1 < n0 ? a + 1 : 0, o = b * n0, o1 = b + 1 < n0 ? o + n0 : 0;
			const g0 = sg[o + a]!, g1 = sg[o1 + a]!, p0 = g0 + (sg[o + a1]! - g0) * fu, gr = p0 + (g1 + (sg[o1 + a1]! - g1) * fu - p0) * fv, fi = sf[o + a]!; grain[n] = gr; fine[n] = fi;
			const m = n * 4, gold = bed[m]! / 255, dent = bed[m + 1]! / 255, press = Math.min(1, gold * 1.3 + dent), give2 = (give[m]! + give[m + 1]!) / 255, T = 0.62 + tone[n]! * 0.75;
			z[n] = z[n]! + k + gr * 0.66 * (T < 0.12 ? 0.12 : T > 1 ? 1 : T) * (1 - press * 0.88) + fi * 0.2 - gold * 1.7 - dent * 1.6 - give2 * 0.9 * (1 - press);
		}
	}
	const sun = thrown(F, 1.6), sheen = room(0.9), gleam = room(0.55), au = ramp(METALS.gold!), B = rgb(hide.base), K = rgb(hide.dark), Lt = rgb(hide.light), O = rgb(hide.worn), im = g.createImageData(W, H), d = im.data, s = q * 0.5, clip = (t: number) => (t < -6 ? -6 : t > 6 ? 6 : t), unit = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
	for (let j = 0; j < H; j++) for (let i = 0, n = j * W; i < W; i++, n++) {
		const al = see[n]!; if (al <= 0) continue;
		const gx = clip((z[i < W - 1 ? n + 1 : n]! - z[i ? n - 1 : n]!) * s), gy = clip((z[j < H - 1 ? n + W : n]! - z[j ? n - W : n]!) * s), m = 1 / Math.sqrt(1 + gx * gx + gy * gy), nx = -gx * m, ny = -gy * m, slope = nx * LX + ny * LY + m * LZ, dif = slope > 0 ? slope / LZ : 0;
		const sh = sun[n]!, at = leans(nx, ny), o = n * 4, T = tone[n]!, gr = grain[n]!, fi = fine[n]!, far = 1.08 - 0.108 * (i / W) - 0.132 * (j / H), worn = rub[n]!, lum = (0.34 * (1 - ny * 0.22 - nx * 0.14) + 0.66 * dif * (0.12 + 0.88 * sh)) * far;
		// Colour: dye lies deeper in the creases and in what has been pressed; it is gone where the hide is rubbed.
		let v = T * 0.85 + (gr - 0.66) * 0.5 + fi * 0.28 + (worn < 0 ? worn * 1.3 : 0) - ink[o + 1]! * 0.00345; const wear = unit((worn + fi * 0.5 + T * 0.42 + (gr - 0.7) * 0.45 - 0.55) * 2) * 0.72, C = v > 0 ? Lt : K; v = v < 0 ? -v : v; if (v > 1) v = 1;
		let R = B[0] + (C[0] - B[0]) * v, Q = B[1] + (C[1] - B[1]) * v, P = B[2] + (C[2] - B[2]) * v; if (wear) { R += (O[0] - R) * wear; Q += (O[1] - Q) * wear; P += (O[2] - P) * wear; }
		const e0 = sheen[at]! - 0.3, sp = e0 > 0 ? e0 * (0.2 + 0.8 * sh) * (0.085 + T * 0.06 + gr * 0.04) * 255 * far : 0; R = R * lum + sp; Q = Q * lum + sp * 0.95; P = P * lum + sp * 0.84;
		const leaf = ink[o]!; if (leaf) { const keep = (leaf / 255) * Math.min(1, Math.max(0.08, 1.3 - (fi * 0.95 + T * 0.5 + 0.28) * 1.1 + ink[o + 2]! / 400)), e = Math.min(255, Math.max(0, ((gleam[at]! * 0.74 * (0.3 + 0.7 * sh) + dif * 0.24) * 222 * far + T * 20) | 0)) * 3; R += (au[e]! - R) * keep; Q += (au[e + 1]! - Q) * keep; P += (au[e + 2]! - P) * keep; }
		d[o] = R; d[o + 1] = Q; d[o + 2] = P; d[o + 3] = al * 255;
	}
	const out = newCanvas(W, H); out.getContext('2d')!.putImageData(im, 0, 0); return out;
}
/** A fine scratch, no deeper than the grain. */
function scratch(F: Field, r: Rng) {
	const { W, H, q, a } = F, n = Math.round(between(r, 14, 90) * q), t = r() * 6.28, bend = between(r, -0.012, 0.012) / q; let x = r() * W, y = r() * H, u = t;
	for (let i = 0; i < n; i++) { u += bend; x += Math.cos(u); y += Math.sin(u); const o = Math.round(y) * W + Math.round(x); if (x > 1 && y > 1 && x < W - 2 && y < H - 2) a[o] = a[o]! - 0.5 * Math.sin((i / n) * 3.14); }
}

/** What shows below and to the right of the front board: its edge, the pages, and the back board under them. */
function sides(c: Ctx, x: number, y: number, G: Shape, hide: Hide, seed: string) {
	const X = SPINE + G.w, Y = G.h, q = Math.min(2.4, Math.max(1.5, scaleOf(c) * 1.1)), r = rng(seed + ':pages'), B = rgb(hide.base), K = rgb(hide.dark), leaf = rgb('#e4d1a6'), dirt = rgb('#75532b'), red = rgb('#7c2318'), cream = rgb('#d9c494');
	const lines = Float32Array.from({ length: 260 }, () => r()), wave = Float32Array.from({ length: 400 }, () => r() * 2 - 1), sway = (t: number, k: number) => { const u = t / k + 40, i = Math.floor(u), e = smooth(u - i); return wave[i % 400]! * (1 - e) + wave[(i + 1) % 400]! * e; };
	const strip = (x0: number, y0: number, w: number, h: number, under: boolean) => { const t = keep(`pages ${hide.base} ${G.w} ${G.h} ${q} ${seed} ${under}`, [], () => half(x0, y0, w, h, under)); lay(c, t, x + x0, y + y0, t.width / q, t.height / q); };
	const half = (x0: number, y0: number, w: number, h: number, under: boolean) => {
		const F = field(w, h, q), t = newCanvas(F.W, F.H), g = t.getContext('2d')!, im = g.createImageData(F.W, F.H), d = im.data;
		for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) {
			const u = x0 + i / q, v = y0 + j / q, dx = u - X, dy = v - Y, low = dy > dx, a = low ? dy : dx, along = low ? u : v + 900; if (low !== under && a > 0.5) continue;
			// The outline of the back board is that of the front one, moved down and to the right; on the left the round of the back comes in between.
			const ex = X + SIDE - u, ey = Y + SIDE - v, deep = Math.min(1, Math.max(-1, dy > 7.5 ? (dy - 7.5) / (SIDE - 7.5) : (dy - 7.5) / ROUND)), side = low ? u - 4 - (SPINE + (deep > 0 ? 10 : -8)) * (1 - Math.sqrt(1 - deep * deep)) : 99; let e = ex < 8 && ey < 8 ? 8 - Math.hypot(8 - ex, 8 - ey) : Math.min(ex, ey); e = Math.min(e, side * 0.8, v - Math.max(0, dx)); if (e <= -0.5) continue;
			const T = sway(along, 31) * 0.6 + sway(along, 7) * 0.4; let col: Tint, lum = low ? 0.62 : 0.76;
			if (a < 3.2 || side < 3.4) { lum *= (0.88 - Math.max(0, a) * 0.05) * (side < 3.4 ? 0.7 + 0.5 * Math.sin(Math.max(0, side)) : 1); col = B; }
			else if (a < 13.6) {
				const p = lines[Math.floor((a * 7 + T * 1.4) % 260 + 260) % 260]!, p2 = lines[Math.floor((a * 2.3 + T * 1.1 + 90) % 260 + 260) % 260]!, k = Math.min(1, Math.max(0, 0.14 + (p - 0.5) * 0.7 + (p2 - 0.5) * 0.5 + T * 0.24));
				// A band sewn in two colours sits where the pages meet the back.
				if (side < 8) { const s = Math.sin((dy - u * 0.25) * 2.6); col = s > 0 ? red : cream; lum *= 0.55 + 0.4 * Math.abs(s); } else col = [leaf[0] + (dirt[0] - leaf[0]) * k, leaf[1] + (dirt[1] - leaf[1]) * k, leaf[2] + (dirt[2] - leaf[2]) * k];
				lum *= (0.4 + 0.72 * smooth((a - 3) / 5.5) - 0.34 * smooth((a - 11) / 3)) * (0.45 + 0.55 * smooth((side - 3) / 12));
			} else if (a < 16) { col = K; lum *= 0.6; } else { col = B; lum *= 1.3 - (a - 16) * 0.2; }
			lum *= 1 + T * 0.1; const o = (j * F.W + i) * 4; d[o] = col[0] * lum; d[o + 1] = col[1] * lum; d[o + 2] = col[2] * lum; d[o + 3] = Math.min(1, e * q + 0.5) * 255;
		}
		g.putImageData(im, 0, 0); return t;
	};
	strip(0, Y - 14, X + SIDE, SIDE + 14, true); strip(X - 10, 0, SIDE + 10, Y + SIDE, false);
}

/* ---------- metal ---------- */

interface Fit { key?: string; x: number; y: number; w: number; h: number; metal: string; seed: string; skin: Tile; thick?: number; see: (g: Ctx) => void; raise?: (g: Ctx) => void; shape?: (F: Field, dirt: Float32Array) => void; rim?: number; line?: number; dull?: number }
/** A piece of cast metal that lies on the leather: `see` draws its outline and `raise` what stands up inside its `rim`; `shape` adds bosses and rivets. */
function fitting(c: Ctx, o: Fit) {
	const q = Math.min(3.6, Math.max(1.5, scaleOf(c) * 1.2)), t = keep(`metal ${o.metal} ${o.w} ${o.h} ${o.key ?? ''} ${q} ${o.seed}`, [], () => cast(o, q));
	// Dirt gathers round it, and it throws a short shadow.
	const K = scaleOf(c); for (const [size, dx, dy, al] of [[7, 0.6, 1, 0.5], [3.4, 1.7, 2.3, 0.75]] as const) { c.save(); c.shadowColor = `rgba(0,0,0,${al})`; c.shadowBlur = size * K; c.shadowOffsetX = (4000 + dx) * K; c.shadowOffsetY = dy * K; c.translate(o.x - 4000, o.y); o.see(c); c.restore(); }
	lay(c, t, o.x, o.y, t.width / q, t.height / q);
}
function cast(o: Fit, q: number): HTMLCanvasElement {
	const { w, h } = o, r = rng(o.seed), see = mask(w, h, q, o.see), b = blurred(see, 1.1), far = blurred(see, 4.2), F = field(w, h, q), W = F.W, T = o.thick ?? 2.6, a = F.a, dirt = new Float32Array(a.length), lie = drift(W, F.H, q, r, [[22, 0.7], [7, 0.26]]), line = o.line ?? 9;
	for (let i = 0; i < a.length; i++) { const m = far.a[i]!, e = (m - line) / 0.045, k = b.a[i]! * 2 - 1; a[i] = lie[i]! + (k > 0 ? Math.sqrt(k) * T : 0) + m * 1.4 - (e > -3 && e < 3 ? 0.75 * Math.exp(-e * e) : 0); } // the line is cut all the way round, always as far from the edge
	if (o.raise) {
		const up = blur(mask(w, h, q, o.raise), 0.5), R = o.rim ?? 0.9;
		for (let i = 0; i < a.length; i++) { const low = smooth((far.a[i]! - R) / 0.05); if (!low) continue; const k = Math.sqrt(Math.max(0, up.a[i]! * 1.25 - 0.25)); a[i] = a[i]! - low * (1.7 - k * 2.5) + low * (1 - k) * punched(o.skin, i % W, (i / W) | 0) * 0.42; dirt[i] = low * (1 - k) * 0.62; }
	}
	o.shape?.(F, dirt);
	const low = blurred(F, 2.2), sun = thrown(F, 1.2), tone = drift(W, F.H, q, r, [[26, 0.9], [8, 0.6]]), glow = room(o.dull ?? 0.3), col = ramp(METALS[o.metal]!), rust = rgb(o.metal === 'brass' ? '#241d0c' : o.metal === 'iron' ? '#33201a' : '#191a1d'), t = newCanvas(W, F.H), g = t.getContext('2d')!, im = g.createImageData(W, F.H), d = im.data, s = q * 0.5;
	for (let j = 0; j < F.H; j++) for (let i = 0; i < W; i++) {
		const n = j * W + i, al = see.a[n]!; if (al <= 0) continue;
		const gx = (a[i < W - 1 ? n + 1 : n]! - a[i ? n - 1 : n]!) * s, gy = (a[j < F.H - 1 ? n + W : n]! - a[j ? n - W : n]!) * s, m = 1 / Math.sqrt(1 + gx * gx + gy * gy), nx = -gx * m, ny = -gy * m, dif = Math.max(0, nx * LX + ny * LY + m * LZ) / LZ;
		const pit = Math.min(1, Math.max(0, (low.a[n]! - a[n]!) * 0.62)), T2 = tone[n]!, old = Math.min(0.88, Math.max(0, pit * 0.9 + dirt[n]! + T2 * 0.3 - 0.05)), e = (glow[leans(nx, ny)]! * 0.7 + dif * 0.17) * (0.42 + 0.58 * sun[n]!) * (1 - pit * 0.62) * (1 + T2 * 0.2) * (1 - old * 0.35), k = Math.min(255, Math.max(0, Math.round(e * 238))) * 3, x = n * 4;
		d[x] = col[k]! + (rust[0] - col[k]!) * old; d[x + 1] = col[k + 1]! + (rust[1] - col[k + 1]!) * old; d[x + 2] = col[k + 2]! + (rust[2] - col[k + 2]!) * old; d[x + 3] = al * 255;
	}
	g.putImageData(im, 0, 0); return t;
}
/** The ground of cast metal, beaten with a small punch. */
const punched = (s: Tile, i: number, j: number) => s.grain[((j * 2) % s.n) * s.n + ((i * 2) % s.n)]!;
/** Raises a dome (or with a small `h` a rivet) out of a plate, with a moulding round it when `ring` says how wide. */
function dome(F: Field, dirt: Float32Array, x: number, y: number, R: number, h: number, ring = 0) {
	const { W, H, q, a } = F, m = R * (1.3 + ring); let base = 0, k = 0;
	for (let i = 0; i < 12; i++) { const n = Math.round((y + Math.sin(i / 1.91) * R * 1.05) * q) * W + Math.round((x + Math.cos(i / 1.91) * R * 1.05) * q); if (n >= 0 && n < a.length) { base += a[n]!; k++; } } base /= k || 1;
	for (let j = Math.max(0, Math.floor((y - m) * q)); j < Math.min(H, (y + m) * q); j++) for (let i = Math.max(0, Math.floor((x - m) * q)); i < Math.min(W, (x + m) * q); i++) {
		const n = j * W + i, d = Math.hypot(i / q - x, j / q - y) / R; if (d >= 1.28 + ring) continue;
		if (d < 1) { a[n] = base + Math.sqrt(1 - d * d * 0.97) * h; dirt[n] = 0; } else if (d < 1 + ring) { a[n] = base + Math.sin(((d - 1) / ring) * 3.1416) * h * 0.28; dirt[n] = 0; } else a[n] = a[n]! - 0.7 * (1 - (d - 1 - ring) / 0.28);
	}
}
/** A curl of a vine that gets thinner towards its middle and ends in a bud. */
function curl(g: Ctx, x: number, y: number, R: number, a0: number, dir: number, w: number, turns = 1.3) {
	const at = (t: number) => { const a = a0 + dir * t * turns * 6.2832, q = R * (1 - t * 0.8); return [x + Math.cos(a) * q, y + Math.sin(a) * q] as const; };
	g.beginPath(); for (let i = 0; i <= 90; i++) { const t = i / 90, [px, py] = at(t), s = w * (1 - t * 0.55) * 0.5; g.moveTo(px + s, py); g.arc(px, py, s, 0, 6.29); } const [ex, ey] = at(1); g.moveTo(ex + w * 0.62, ey); g.arc(ex, ey, w * 0.62, 0, 6.29); g.fill();
}
const leaf = (g: Ctx, x: number, y: number, a: number, L: number, w: number) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * 0.3, -w, L * 0.7, -w * 0.7, L, 0); g.bezierCurveTo(L * 0.7, w * 0.7, L * 0.3, w, 0, 0); g.fill(); g.restore(); };

/** One corner piece in a unit square, its outer corner at 0,0: along both edges, with a leaf that points inwards. */
function cornerPath(g: Ctx) {
	g.beginPath(); g.moveTo(0, 0); g.lineTo(1, 0); g.lineTo(1, 0.1);
	for (const p of [[0.97, 0.19, 0.87, 0.14, 0.84, 0.23], [0.8, 0.31, 0.71, 0.25, 0.63, 0.29], [0.55, 0.33, 0.56, 0.41, 0.6, 0.47], [0.67, 0.55, 0.72, 0.6, 0.78, 0.78], [0.6, 0.72, 0.55, 0.67, 0.47, 0.6], [0.41, 0.56, 0.33, 0.55, 0.29, 0.63], [0.25, 0.71, 0.31, 0.8, 0.23, 0.84], [0.14, 0.87, 0.19, 0.97, 0.1, 1]] as const) g.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5]);
	g.lineTo(0, 1); g.closePath();
}
function corners(c: Ctx, x: number, y: number, G: Shape, metal: string, seed: string, skin: Tile) {
	const s = 100, X0 = x + SPINE + 7, X1 = x + SPINE + G.w, Y0 = y, Y1 = y + G.h;
	for (const [cx, cy, fx, fy] of [[X0, Y0, 1, 1], [X1, Y0, -1, 1], [X0, Y1, 1, -1], [X1, Y1, -1, -1]] as const) {
		const at = (g: Ctx) => { g.translate(fx > 0 ? 1 : s + 1, fy > 0 ? 1 : s + 1); g.scale(fx * s, fy * s); }, X = (u: number) => (fx > 0 ? 1 + u * s : s + 1 - u * s), Y = (v: number) => (fy > 0 ? 1 + v * s : s + 1 - v * s);
		fitting(c, { x: cx - (fx > 0 ? 1.6 : s + 0.4), y: cy - (fy > 0 ? 1.6 : s + 0.4), w: s + 2, h: s + 2, metal, seed: seed + fx + fy, skin, see: (g) => { g.save(); at(g); cornerPath(g); g.restore(); g.fill(); }, rim: 0.86,
			raise: (g) => {
				g.save(); at(g);
				for (const m of [0, 1]) { g.save(); if (m) g.transform(0, 1, 1, 0, 0, 0); curl(g, 0.615, 0.155, 0.074, 2.6, 1, 0.036); curl(g, 0.79, 0.105, 0.05, 2.4, -1, 0.028); leaf(g, 0.7, 0.08, -0.5, 0.08, 0.024); leaf(g, 0.68, 0.2, 0.25, 0.09, 0.024); leaf(g, 0.5, 0.085, -0.1, 0.12, 0.024); leaf(g, 0.5, 0.24, 0.7, 0.1, 0.026); leaf(g, 0.86, 0.075, -0.3, 0.06, 0.02); g.restore(); }
				leaf(g, 0.44, 0.44, 0.785, 0.42, 0.05); leaf(g, 0.47, 0.41, 0.45, 0.13, 0.026); leaf(g, 0.41, 0.47, 1.12, 0.13, 0.026); g.restore();
			},
			shape: (F, dirt) => { dome(F, dirt, X(0.29), Y(0.29), s * 0.142, 11, 0.24); for (const [u, v] of [[0.935, 0.052], [0.052, 0.935]] as const) dome(F, dirt, X(u), Y(v), 2.7, 2); } });
	}
}
/** The round plate in the middle, with the emblem raised in it, or a boss when there is none. */
function centre(c: Ctx, x: number, y: number, R: number, name: string, metal: string, seed: string, skin: Tile) {
	const S = R * 2.28, m = S / 2, rim = (g: Ctx) => { g.beginPath(); for (let i = 0; i <= 288; i++) { const a = (i / 288) * 6.2832, e = Math.abs(Math.cos(a * 2)), d = R * (1 + 0.085 * e ** 14 + 0.035 * Math.cos(a * 24)); if (i) g.lineTo(m + Math.cos(a) * d, m + Math.sin(a) * d); else g.moveTo(m + Math.cos(a) * d, m + Math.sin(a) * d); } g.closePath(); g.fill(); };
	fitting(c, { key: `${name} ${R}`, x: x - m, y: y - m, w: S, h: S, metal, seed: seed + 'mid', skin, thick: 3.2, see: rim, shape: (F, dirt) => {
		const { W, H, q, a } = F, draw = (g: Ctx) => { if (name) emblem(g, name, m, m, R * 0.47, '#000', 'HM Cinzel'); }, mark = mask(S, S, q, draw), round = blurred(mark, R * 0.045), beads = Math.round(R * 0.72), wide = 6.2832 / beads; blur(mark, 0.45);
		for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
			const n = j * W + i, dx = i / q - m, dy = j / q - m, d = Math.hypot(dx, dy) / R; if (d > 1.2) continue; let k = 0;
			// From the rim inwards: beads in a hollow, a raised ring, and a dark ground beaten with a small punch.
			if (d > 0.76 && d < 0.98) { const t = Math.atan2(dy, dx) / 6.2832 + 1, bead = Math.hypot((d - 0.87) * R, (((t * beads) % 1) - 0.5) * wide * R * 0.87) / (wide * R * 0.4), hollow = Math.exp(-(((d - 0.87) / 0.075) ** 4)); k -= 1.5 * hollow; if (bead < 1) k += Math.sqrt(1 - bead * bead) * R * 0.052; else dirt[n] = dirt[n]! + hollow * 0.4; }
			const ring = (d - 0.72) / 0.062; if (Math.abs(ring) < 1) k += Math.sqrt(1 - ring * ring) * R * 0.058;
			if (d < 0.68) { const e = mark.a[n]!, low = smooth((0.68 - d) / 0.04); k += Math.sqrt(Math.max(0, e * 1.5 - 0.5)) * 2.6 + round.a[n]! * 3.4 - low * (2 - punched(skin, i, j) * 0.45 * (1 - e)); dirt[n] = dirt[n]! + low * (1 - e) * (0.6 + 0.16 * d); }
			a[n] = a[n]! + k;
		}
		if (!name) dome(F, dirt, m, m, R * 0.42, R * 0.3, 0.2);
		for (let i = 0; i < 4; i++) dome(F, dirt, m + Math.cos(i * 1.5708) * R * 1.005, m + Math.sin(i * 1.5708) * R * 1.005, 2.6, 1.9);
	} });
}
/** The clasp: a plate on the front board with a keyhole, and a strap that goes down over the pages. */
function clasp(c: Ctx, x: number, y: number, metal: string, seed: string, skin: Tile) {
	const L = 74, w = L + SIDE + 6, h = 60, my = h / 2, Q = L + 1;
	fitting(c, { x: x - Q, y: y - my, w, h, metal, seed: seed + 'clasp', skin, thick: 2.8, line: 0.87, see: (g) => {
		const back = Q + SIDE + 2.5; g.beginPath(); g.moveTo(back, my + 13); g.lineTo(Q, my + 15); g.lineTo(Q, my + 27); g.bezierCurveTo(Q - 18, my + 27, Q - 30, my + 28, Q - 30, my + 17); g.bezierCurveTo(Q - 38, my + 16, Q - 50, my + 15, Q - 52, my + 7); g.bezierCurveTo(Q - 60, my + 6, Q - 66, my + 5, 1, my);
		g.bezierCurveTo(Q - 66, my - 5, Q - 60, my - 6, Q - 52, my - 7); g.bezierCurveTo(Q - 50, my - 15, Q - 38, my - 16, Q - 30, my - 17); g.bezierCurveTo(Q - 30, my - 28, Q - 18, my - 27, Q, my - 27); g.lineTo(Q, my - 15); g.lineTo(back, my - 13); g.quadraticCurveTo(back + 1.5, my, back, my + 13); g.closePath(); g.fill();
	}, shape: (F, dirt) => {
		const { W, H, q, a } = F;
		for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
			const n = j * W + i, u = i / q - Q, v = j / q - my; if (u > 4) a[n] = a[n]! - (u - 4) * 0.62 - (u > SIDE - 2 ? (u - SIDE + 2) ** 2 * 0.5 : 0);
			// The hinge: a pin through three knuckles.
			const b = (u - 1.5) / 4.6; if (Math.abs(b) < 1 && Math.abs(v) < 18) a[n] = Math.max(a[n]!, 3.4 + Math.sqrt(1 - b * b) * 4.8 - (Math.abs(Math.abs(v) - 6) < 0.6 ? 2.6 : 0));
			// The keyhole, with a raised lip.
			const s = u + 27, p = v + 2.5, d = Math.min(Math.hypot(s, p) - 4.2, p > 0 && p < 12.5 ? Math.abs(s) - 1.7 - p * 0.09 : 99); if (d < 0) { a[n] = a[n]! - 9; dirt[n] = 0.8; } else if (d < 2.6) a[n] = a[n]! + Math.sin((d / 2.6) * 3.14) * 1.7;
		}
		for (const [u, v] of [[-8, 20], [-8, -20], [-56, 0]] as const) dome(F, dirt, Q + u, my + v, 2.6, 1.9);
	} });
}
/** A metal frame round a picture, `T` wide. */
function rimmed(c: Ctx, x: number, y: number, w: number, h: number, T: number, metal: string, seed: string, skin: Tile) {
	const hole = (g: Ctx) => { const p = new Path2D(); p.addPath(box(1, 1, w, h, 5)); p.addPath(box(1 + T, 1 + T, w - T * 2, h - T * 2, 2)); g.fill(p, 'evenodd'); };
	fitting(c, { key: `${T}`, x: x - 1, y: y - 1, w: w + 2, h: h + 2, metal, seed: seed + 'frame', skin, thick: 2.4, see: hole, shape: (F, dirt) => {
		const { W, H, q, a } = F, gap = 5.4;
		for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
			const n = j * W + i, u = i / q - 1, v = j / q - 1, dx = Math.min(u, w - u), dy = Math.min(v, h - v), d = Math.min(dx, dy); if (d < 0 || d > T) continue;
			const b = (d - T * 0.66) / (T * 0.22); if (Math.abs(b) < 1) a[n] = a[n]! + Math.sqrt(1 - b * b) * 3; else if (d < T * 0.44) { const L = dx < dy ? v - h / 2 : u - w / 2, k = Math.hypot(d - T * 0.24, (((L / gap) % 1) + 1.5) % 1 * gap - gap / 2) / 2; if (k < 1) a[n] = a[n]! + Math.sqrt(1 - k * k) * 2; else dirt[n] = 0.35; }
		}
	} });
}

/* ---------- tooling ---------- */

/** A row of small stamps, each pressed by hand, so no two quite match. */
function roll(g: Ctx, x0: number, y0: number, x1: number, y1: number, r: Rng) {
	const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 17)), a = Math.atan2(y1 - y0, x1 - x0);
	for (let i = 0; i < n; i++) {
		const t = (i + 0.5) / n; g.save(); g.translate(x0 + (x1 - x0) * t + between(r, -0.4, 0.4), y0 + (y1 - y0) * t + between(r, -0.4, 0.4)); g.rotate(a + between(r, -0.05, 0.05)); g.globalAlpha = between(r, 0.55, 1);
		if (i % 2) flower(g, 0, 0, 7.4, 0.785); else { g.lineWidth = 1.1; g.beginPath(); g.moveTo(-8, 0); g.lineTo(0, -5.4); g.lineTo(8, 0); g.lineTo(0, 5.4); g.closePath(); g.stroke(); g.beginPath(); g.arc(0, 0, 1.7, 0, 6.29); g.fill(); }
		g.restore();
	}
}
function flower(g: Ctx, x: number, y: number, R: number, a: number, n = 4) { for (let k = 0; k < n; k++) { const t = a + (k / n) * 6.2832; leaf(g, x + Math.cos(t) * R * 0.1, y + Math.sin(t) * R * 0.1, t, R * 0.95, R * 0.3); } }
/** What a binder stamps in the middle of a plain cover: a lozenge of curls and leaves, round the emblem when there is one. */
function centrepiece(g: Ctx, x: number, y: number, R: number, name: string) {
	g.save(); g.translate(x, y); g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, R * 0.62, 0, 6.29); g.stroke(); g.lineWidth = 0.8; g.beginPath(); g.arc(0, 0, R * 0.56, 0, 6.29); g.stroke();
	for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) { g.save(); g.scale(sx, sy); curl(g, R * 0.27, R * 0.84, R * 0.17, -1.9, 1, 2.6); curl(g, R * 0.8, R * 0.23, R * 0.13, 3.4, -1, 2.2); leaf(g, R * 0.42, R * 0.6, 0.95, R * 0.26, 3.2); leaf(g, R * 0.58, R * 0.42, 0.5, R * 0.22, 3); leaf(g, R * 0.5, R * 0.52, 0.76, R * 0.34, 3.4); g.restore(); }
	for (const s of [1, -1]) { leaf(g, 0, s * R * 0.7, s * 1.5708, R * 0.62, 5); leaf(g, s * R * 0.68, 0, s > 0 ? 0 : 3.1416, R * 0.34, 4.2); }
	g.restore(); if (name) emblem(g, name, x, y, R * 0.4, '#ff0000', 'HM Cinzel'); else { flower(g, x, y, R * 0.42, 0.785); flower(g, x, y, R * 0.3, 0); }
}

const LABEL = [16.5, 15, 13.6, 12.4, 11.5];
export const book: Style = {
	id: 'book', name: 'Book cover', free: false, about: 'An old leather-bound book with a gilt title, metal corners and a clasp.',
	fields: [['title', 'pressed into the leather in gold'], ['from', 'who wrote it'], ['emblem', 'in the middle; an emblem, or one or two letters; no for none', 'emblem'], ['image', 'a picture in your vault, framed in the middle', 'picture'], ['colour', 'brown, black, red, green or blue', ['brown', 'black', 'red', 'green', 'blue']], ['metal', 'brass, iron or silver; no for plain leather without a clasp', ['brass', 'iron', 'silver', 'no']], ['clasp', 'yes, or no to leave it off', ['yes', 'no']], ['label', 'yes to put your text on a paper label; long text always goes on one', 'yes']],
	sample: { fields: { title: 'A Grimoire of Shut Doors', from: 'Ignace Tallow', emblem: 'key', colour: 'green', metal: 'brass' }, body: 'Keep it shut. Keep it locked.\n\nIf it knocks, do not answer.' },
	make(H, m): Page {
		const hide = tint(H, HIDES, 'brown'), want = f(H, 'metal', 'brass').toLowerCase(), metal = has(want) ? (Object.hasOwn(METALS, want) ? want : 'brass') : '', pic = H.pic, name = has(f(H, 'emblem')) ? f(H, 'emblem') : '', bs = body(H), z = zoom(H), title = f(H, 'title'), from = f(H, 'from');
		const plan = (w: number, size: number) => {
			const label = size > 0, inner = w - 132, T = rows(m, title, 'HM Cinzel', inner, 50 * Math.min(1.3, z), { floor: 0.56, weight: 700, lead: 1.1 }), A = rows(m, from, 'HM Cinzel', w - 190, 20 * Math.min(1.3, z), { floor: 0.75, weight: 700 });
			const L: Look = label ? look(H, { family: 'HM Fell', size, lead: size * 1.32, color: '#2a1d12', align: 'left', hFamily: 'HM Fell SC', hWeight: 400, hAlign: 'center', hSize: size * 1.3, sigFamily: 'HM Fell', sigSize: size * 1.05, para: size * 0.62 }) : look(H, { family: 'HM Crimson', size: 19, lead: 25, color: '#ff0070', weight: 700, align: 'center', hAlign: 'center', hFamily: 'HM Cinzel', hSize: 19, sigFamily: 'HM Crimson', sigSize: 18, sigAlign: 'center', para: 4, bar: '#ff0070', hi: '#000000' }); if (L.family === 'HM Runic') L.weight = 400;
			const fl = flow(m, bs, L, label ? w - 172 : inner - 12, H.seed), text = bs.length > 0, R = label ? Math.min(78, Math.max(46, 2600 / (fl.h + 10) + 40)) : 78;
			// The middle: a picture in a frame, a plate, or a stamped ornament.
			const s = pic ? Math.sqrt((label ? 30000 : 40000) / (pic.width * pic.height)) : 1, pw = pic ? Math.max(90, Math.min(w - 170, pic.width * s, (250 * pic.width) / pic.height)) : 0, ph = pic ? Math.max(80, Math.min(250, (pw * pic.height) / pic.width)) : 0, mid = pic ? ph + 26 : R * (metal ? 2.17 : 2.6);
			const top = metal ? 90 : 116, ht = title ? T.size * 0.72 + T.extra : 0, ha = from ? A.size * 0.72 + A.extra : 0, hb = text ? fl.h + (label ? 46 : 0) : 0, foot = from ? 66 + ha : metal && label ? 106 : 74, need = top + (title ? ht + 30 : 0) + mid + (text ? 30 + hb : 0) + 30 + foot, h = Math.max(w * 1.39, need);
			return { w, h, T, A, L, fl, label, text, R, pw, ph, mid, top, ht, hb, foot };
		};
		let P = plan(486, 0); const words = H.body.split(/\s+/).length;
		if (P.text && (has(f(H, 'label', 'no')) || P.fl.h > 132 * Math.max(1, z) || words > 46)) { P = plan(486, LABEL[0]!); for (const w of [486, 545, 604]) { if (P.h <= w * 1.52) break; for (const size of LABEL) { P = plan(w, size); if (P.h <= w * 1.52) break; } } }
		const { w, h } = P, G: Shape = { w, h, bands: [] }, nb = Math.max(4, Math.round(h / 170)), t0 = P.top + P.ht, low = h - P.foot;
		for (let i = 1; i <= nb; i++) G.bands.push((h * i) / (nb + 1));
		// The middle sits in the middle when the rest leaves room for it; otherwise everything is spread evenly.
		const above = P.ht ? t0 + 26 : P.top - 6, below = P.text ? P.hb + 56 : 26, spare = low - above - P.mid - below, centred = h / 2 - P.mid / 2 >= above && h / 2 + P.mid / 2 + below <= low && !P.label, ym = centred ? h / 2 : above + P.mid / 2 + Math.max(0, spare) * (P.label ? 0.3 : 0.4), yt = P.top + Math.max(0, ym - P.mid / 2 - 26 - t0) * 0.42, yb = ym + P.mid / 2 + Math.max(P.text ? 28 : 0, (low - ym - P.mid / 2 - P.hb) * 0.46);
		const long = h > w * 1.8;
		return { w: SPINE + w + SIDE + M * 2, h: h + SIDE + M * 2, ...(P.label ? { cuts: gaps({ top: M + yb + 23, f: P.fl }) } : {}), ...(long ? { note: 'This is a lot of text for the cover of a book, so the book came out tall. All of it is there, in small print.' } : {}), paint: (c, k) => {
			const X = M, Y = M, x0 = SPINE, cx = SPINE + w / 2, r = rng(H.seed + ':tool'), q = Math.min(2, Math.max(1, k), Math.sqrt(1.55e6 / ((SPINE + w) * (h + ROUND)))), skin = patch(q, H.seed), sil = new Path2D(), { fl, L, R } = P;
			sil.addPath(box(X + 8, Y + 11, SPINE + w - 10, h - 6, 8)); sil.addPath(box(X + SPINE + 20, Y + SIDE, w + SIDE - 20, h, 8)); sil.addPath(box(X + SPINE - 8, Y + 4, 20, 40));
			settle(); shade(c, sil, 15, hide.dark); sides(c, X, Y, G, hide, H.seed);
			cover(c, X, Y, G, hide, H.seed, q, skin, (g) => {
				g.lineWidth = 1.7; g.strokeRect(x0 + 47, 47, w - 94, h - 94); g.lineWidth = 0.8; g.strokeRect(x0 + 51.5, 51.5, w - 103, h - 103);
				if (!metal) for (const [a, b, sx, sy] of [[58, 58, 1, 1], [w - 58, 58, -1, 1], [58, h - 58, 1, -1], [w - 58, h - 58, -1, -1]] as const) { corner(g, x0 + a, b, 50, sx, sy, '#ff0000'); leaf(g, x0 + a + sx * 16, b + sy * 16, Math.atan2(sy, sx), 34, 4.5); }
				if (P.ht) put(g, P.T, cx, yt + P.T.size * 0.7, '#ff0000', { align: 'center' }); if (from) put(g, P.A, cx, h - 66, '#ff0000', { align: 'center', up: true });
				if (!metal && !pic) centrepiece(g, cx, ym, R, name); if (P.text && !P.label) paintFlow(g, fl, x0 + 72, yb, L);
				const n = G.bands.length; for (let i = 0; i <= n; i++) { const a = i ? G.bands[i - 1]! + 17 : 12, b = i < n ? G.bands[i]! - 17 : h - 12, y = (a + b) / 2; g.save(); g.translate(21, y + slip(21)); g.scale(0.62, 1); flower(g, 0, 0, 11, 0); flower(g, 0, 0, 8, 0.785); g.restore(); g.lineWidth = 0.9; for (const e of [a, b]) { g.beginPath(); for (let u = 6; u <= x0 - 10; u += 2) g.lineTo(u, e + slip(u)); g.stroke(); } }
			}, (g) => {
				g.lineWidth = 2; g.strokeRect(x0 + 18, 14, w - 32, h - 28); g.lineWidth = 1; g.strokeRect(x0 + 22, 18, w - 40, h - 36); g.lineWidth = 2; g.strokeRect(x0 + 42, 42, w - 84, h - 84);
				roll(g, x0 + 32, 30, x0 + w - 28, 30, r); roll(g, x0 + 32, h - 30, x0 + w - 28, h - 30, r); roll(g, x0 + 32, 42, x0 + 32, h - 42, r); roll(g, x0 + w - 30, 42, x0 + w - 30, h - 42, r);
				g.lineWidth = 1.8; for (const b of G.bands) for (const e of [-12.5, 12.5]) { g.beginPath(); for (let u = 2; u <= x0 - 9; u += 2) g.lineTo(u, b + e + slip(u)); g.stroke(); }
			});
			if (pic) framed(c, pic, X + cx - P.pw / 2, Y + ym - P.ph / 2, P.pw, P.ph, metal, H.seed, skin);
			if (P.label && P.text) label(c, X + x0 + 64, Y + yb, w - 128, P.hb, fl, L, H.seed);
			if (metal) { corners(c, X, Y, G, metal, H.seed, skin); if (!pic) centre(c, X + cx, Y + ym, R, name, metal, H.seed, skin); if (has(f(H, 'clasp', 'yes'))) clasp(c, X + x0 + w, Y + (P.label ? h / 2 : ym), metal, H.seed, skin); }
		} };
	},
};
/** A slip of paper pasted on, with the writer's words in small print. */
function label(c: Ctx, x: number, y: number, w: number, h: number, fl: Flow, L: Look, seed: string) {
	const r = rng(seed + ':label'), p = path(edge(w, h, r, { amp: 1.1, fine: 0.7, bites: 3, bite: 6 }), x, y), I = '#2a1d12';
	sheet(c, p, x, y, w, h, seed + ':label', { base: '#e6d7b2', dark: '#8a6737', light: '#fff6dc', mottle: 1, spots: 5, stains: 1, crumple: 0.12, wave: 0.35, tooth: 1.4, shadow: 3, edgeDark: 0.5, thick: 0.9 });
	c.strokeStyle = I; c.lineWidth = 1.5; c.strokeRect(x + 8, y + 8, w - 16, h - 16); c.lineWidth = 0.6; c.strokeRect(x + 11, y + 11, w - 22, h - 22); paintFlow(c, fl, x + 22, y + 23, L); settle();
}
/** The writer's picture, let into the board: under a metal frame, or in a pressed panel with a gilt edge. */
function framed(c: Ctx, pic: Pic, x: number, y: number, w: number, h: number, metal: string, seed: string, skin: Tile) {
	const s = Math.max(w / pic.width, h / pic.height), iw = pic.width * s, ih = pic.height * s, p = box(x, y, w, h, 2);
	c.save(); c.clip(p); c.fillStyle = '#e6d7b2'; c.fill(p); c.imageSmoothingQuality = 'high'; c.drawImage(pic, x + (w - iw) / 2, y + (h - ih) * 0.35, iw, ih);
	// Old varnish: yellowed, darker towards the edges.
	c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgba(226,190,122,0.42)'; c.fillRect(x, y, w, h); const g = c.createRadialGradient(x + w / 2, y + h * 0.46, Math.min(w, h) * 0.3, x + w / 2, y + h / 2, Math.hypot(w, h) * 0.56); g.addColorStop(0, 'rgba(60,34,10,0)'); g.addColorStop(1, 'rgba(48,26,8,0.55)'); c.fillStyle = g; c.fillRect(x, y, w, h); c.restore();
	sunk(c, x, y, w, h, metal ? 6 : 4, 0.8, 2); if (metal) rimmed(c, x - 12, y - 12, w + 24, h + 24, 13, metal, seed, skin); else { c.save(); c.strokeStyle = '#caa04a'; c.lineWidth = 1.6; c.stroke(box(x - 1, y - 1, w + 2, h + 2, 2)); c.restore(); }
}
void mix;
