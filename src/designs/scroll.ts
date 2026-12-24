/** A long parchment scroll, open between two turned rollers, lying on a table and seen from above. */
import { body, f, gaps, has, ink, look, M, own, waxOf, WAXES, zoom, type Style } from '../kit';
import { dots, idOf, keep } from '../keep';
import { plain } from '../parse';
import { engraved, isFlat, mix, newCanvas, rgb, rgba, settle, shade, wax, type Pt } from '../paper';
import { field, hills, ridge, type Field } from '../relief';
import { between, rng, type Rng } from '../rng';
import { flow, font, line, paintFlow, put, rows, type Ctx, type Look } from '../text';
import { foil, scaleOf } from '../things';

type Tint = readonly [number, number, number];
const clamp = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t), smooth = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); };
const lay = (c: Ctx, pic: HTMLCanvasElement, x: number, y: number, w: number, h: number) => { c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(pic, x, y, w, h); c.restore(); };
/** Smooth noise along a line, -1 to 1, with a new value every step. */
function wander(r: Rng, n: number) {
	const v = Array.from({ length: Math.ceil(n) + 3 }, () => r() * 2 - 1);
	return (t: number) => { const i = Math.min(v.length - 2, Math.max(0, Math.floor(t))), u = smooth(t - i); return v[i]! + (v[i + 1]! - v[i]!) * u; };
}
/** The light, as in the rest of the designs: up and to the left, a little in front. */
const LX = -0.46, LY = -0.6, LZ = 0.655;

/** The light on a sheet, to be laid over it with "hard-light": the middle grey changes nothing. Shade on parchment is brown, not grey, and the bright side stays mild so that it does not bleach the ink. */
function lit(F: Field): HTMLCanvasElement {
	const { W, H, a } = F, t = newCanvas(W, H), c = t.getContext('2d')!, im = c.createImageData(W, H), d = im.data, s = F.q * 0.5;
	for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
		const gx = (a[x < W - 1 ? i + 1 : i]! - a[x ? i - 1 : i]!) * s, gy = (a[y < H - 1 ? i + W : i]! - a[y ? i - W : i]!) * s, e = Math.max(0, (-gx * LX - gy * LY + LZ) / (LZ * Math.sqrt(1 + gx * gx + gy * gy))) * 127.5, v = e > 127.5 ? 127.5 + (e - 127.5) * 0.6 : e, low = Math.max(0, 127.5 - v), o = i * 4;
		d[o] = Math.min(235, v + low * 0.24); d[o + 1] = Math.min(232, v + low * 0.05); d[o + 2] = Math.min(226, v - low * 0.1); d[o + 3] = 255;
	}
	c.putImageData(im, 0, 0); return t;
}

/* ---------- parchment ---------- */

const PW = 476; // width of the parchment
const SKIN = { base: rgb('#f2e1b8'), dark: rgb('#9b6b33'), light: rgb('#fdf4da'), back: rgb('#d8bd88'), rind: rgb('#6b431c') };

interface Sides { left: Float32Array; right: Float32Array; lift: [Float32Array, Float32Array] }
/** The two long edges for every unit of the height: how far each runs in, and how high it lifts off the table. */
function sidesOf(h: number, r: Rng): Sides {
	const n = Math.ceil(h) + 1, one = () => {
		const big = wander(r, n / 88), mid = wander(r, n / 29), fine = wander(r, n / 6), up = wander(r, n / 58), out = new Float32Array(n), z = new Float32Array(n);
		for (let i = 0; i < n; i++) { const e = Math.min(1, Math.min(i, n - i) / 60); z[i] = up(i / 58) * 5.4 * e; out[i] = 3.2 + big(i / 88) * 2.2 * e + mid(i / 29) * 0.9 + fine(i / 6) * 0.32 + Math.abs(z[i]!) * 0.14; }
		return [out, z] as const;
	};
	const [left, a] = one(), [right, b] = one();
	return { left, right, lift: [a, b] };
}
function outline(S: Sides, x: number, y: number, drop = 0): Path2D {
	const p = new Path2D(), n = S.left.length; p.moveTo(x + S.left[0]!, y);
	for (let i = 0; i < n; i += 1) { const z = drop * (S.lift[1][i]! + 3); p.lineTo(x + PW - S.right[i]! + z * 0.7, y + i + z * 0.5); }
	for (let i = n - 1; i >= 0; i -= 1) { const z = drop * (S.lift[0][i]! + 3); p.lineTo(x + S.left[i]! + z * 0.7, y + i + z * 0.5); }
	p.closePath(); return p;
}
/** The grain of the skin, in a square that is laid side by side: specks of colour, and a tooth for the light. */
function grainOf(r: Rng): [HTMLCanvasElement, HTMLCanvasElement] {
	const n = 340, t = newCanvas(n, n), g = t.getContext('2d')!, im = g.createImageData(n, n), d = im.data;
	for (let i = 0; i < d.length; i += 4) { const v = r() * 2 - 1, k = v < 0 ? SKIN.dark : SKIN.light; d[i] = k[0]; d[i + 1] = k[1]; d[i + 2] = k[2]; d[i + 3] = Math.abs(v) ** 1.7 * 58; }
	g.putImageData(im, 0, 0);
	// The pores the hair grew from, in loose rows.
	for (let i = 0; i < 600; i++) { const x = r() * n, y = r() * n, a = between(r, 0.08, 0.3); g.fillStyle = `rgba(110,70,30,${a})`; g.beginPath(); g.ellipse(x, y, between(r, 0.5, 1.1), between(r, 0.4, 0.7), 0.5, 0, 6.29); g.fill(); }
	const F = field(n / 1.5, n / 1.5, 1.5); hills(F, r, 5.5, 0.12); hills(F, r, 2.2, 0.085, 1.4);
	return [t, lit(F)];
}
/** Bare parchment: its colour now, and a function that puts the light over what has been written on it. */
function skin(c: Ctx, S: Sides, x: number, y: number, h: number, seed: string): () => void {
	const r = rng(seed + ':skin'), k = scaleOf(c), p = outline(S, x, y), qa = Math.min(0.7, k, Math.sqrt(300000 / (PW * h))), n = S.left.length - 1;
	const t = keep(`skin|${seed}|${h}|${qa}`, [r], () => {
		const A = field(PW, h, qa), G = field(PW, h, qa);
		hills(A, r, 170, 0.75); hills(A, r, 58, 0.5); hills(A, r, 21, 0.3); hills(A, r, 7.5, 0.24); hills(G, r, 40, 1); hills(G, r, 12, 0.6);
		const t = newCanvas(A.W, A.H), g = t.getContext('2d')!, im = g.createImageData(A.W, A.H), d = im.data, wx = between(r, 0.72, 1.02) * PW, wy = between(r, 0.3, 0.62) * h, wr = between(r, 60, 96);
		for (let j = 0; j < A.H; j++) {
			const v = j / qa, m = Math.min(n, Math.round(v)), l = S.left[m]!, e = PW - S.right[m]!, end = Math.min(v, h - v);
			for (let i = 0; i < A.W; i++) {
				const o = j * A.W + i, a = A.a[o]!, b = G.a[o]!, u = i / qa, near = Math.max(0, Math.min(u - l, e - u));
				let q = Math.max(0, a * 0.6 + 0.1) + Math.exp(-near / 7) * (0.42 + b * 0.35) + Math.exp(-near / 34) * (0.26 + b * 0.3) + Math.exp(-end / 40) * 0.2;
				const w = Math.hypot(u - wx, (v - wy) * 1.2) / wr + b * 0.3 + a * 0.2; if (w < 1) q += 0.05 + 0.24 * Math.exp((w - 1) * 17); else if (w < 1.02) q += 0.29 * (1 - (w - 1) * 50);
				q = Math.min(0.92, q); const hi = clamp(-a * 0.7 - 0.05 - q), deep = clamp(Math.exp(-near / 5) * 0.8 + b * 0.2);
				for (let z = 0; z < 3; z++) { const D = SKIN.dark[z]! + (SKIN.rind[z]! - SKIN.dark[z]!) * deep, B = SKIN.base[z]!; d[o * 4 + z] = B + (D - B) * q * 0.72 + (SKIN.light[z]! - B) * hi; }
				d[o * 4 + 3] = 255;
			}
		}
		g.putImageData(im, 0, 0); return t;
	});
	const [speck, tooth] = keep('skin grain', [r], () => grainOf(r), dots), tile = (pic: HTMLCanvasElement, s: number) => { const z = c.createPattern(pic, 'repeat')!; z.setTransform(new DOMMatrix([s, 0, 0, s, x, y])); c.fillStyle = z; c.fillRect(x, y, PW, h); };
	c.save(); c.clip(p); c.fillStyle = '#f2e1b8'; c.fillRect(x, y, PW, h); lay(c, t, x, y, PW, h); tile(speck, 0.62);
	// Veins and scraped places.
	c.lineCap = 'round'; for (let i = 0; i < (PW * h) / 9000; i++) { const u = x + r() * PW, v = y + r() * h, a = r() * 6.28, l = between(r, 5, 26); c.strokeStyle = r() < 0.55 ? `rgba(120,78,36,${between(r, 0.05, 0.17)})` : `rgba(255,248,224,${between(r, 0.08, 0.26)})`; c.lineWidth = between(r, 0.3, 0.9); c.beginPath(); c.moveTo(u, v); c.quadraticCurveTo(u + Math.cos(a) * l * 0.5 + between(r, -4, 4), v + Math.sin(a) * l * 0.5 + between(r, -4, 4), u + Math.cos(a) * l, v + Math.sin(a) * l); c.stroke(); }
	c.restore();
	const q = Math.min(0.9, k, Math.sqrt(400000 / (PW * h))), over = keep(`skin light|${seed}|${h}|${q}`, [], () => {
		const F = field(PW, h, q), s = rng(seed + ':shape');
		hills(F, s, 78, 7.5, 4.5); hills(F, s, 190, 6); hills(F, s, 62, 1.6); hills(F, s, 24, 0.45);
		for (let j = 0; j < F.H; j++) {
			const v = j / q, m = Math.min(n - 1, Math.floor(v)), fr = Math.min(1, v - m), at = (z: Float32Array) => z[m]! + (z[m + 1]! - z[m]!) * fr, a = at(S.lift[0]), b = at(S.lift[1]), l = at(S.left), e = PW - at(S.right), dip = -9 * Math.exp(-v / 13) - 13 * Math.exp(-(h - v) / 15);
			for (let i = 0; i < F.W; i++) { const u = i / q, o = j * F.W + i; F.a[o] = F.a[o]! + a * Math.exp(-Math.max(0, u - l) / 42) + b * Math.exp(-Math.max(0, e - u) / 42) + dip; }
		}
		return lit(F);
	});
	return () => {
		c.save(); c.clip(p); c.globalCompositeOperation = 'hard-light'; lay(c, over, x, y, PW, h); c.globalAlpha = 0.8; tile(tooth, 1 / 1.5); c.restore();
		// The cut edge of the skin catches the light on the left and hides from it on the right.
		c.save(); c.clip(p); for (const [e, col, w] of [[0, 'rgba(255,250,228,0.62)', 1.5], [1, 'rgba(70,40,14,0.5)', 1.7]] as const) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let i = 0; i <= n; i++) c.lineTo(e ? x + PW - S.right[i]! : x + S.left[i]!, y + i); c.stroke(); }
		c.restore();
	};
}

/* ---------- the rolled-up parts ---------- */

/** Slow sums, worked out once: the angle for a height on a round thing, and warm shade for a lightness from 0 to 2. */
const ANGLE = new Float32Array(1025).map((_, i) => Math.asin(i / 512 - 1));
const WARM = [0.86, 1, 1.12].map((p, z) => new Float32Array(513).map((_, i) => { const v = i / 256; return v > 1 ? 1 + (v - 1) * [0.72, 0.76, 0.95][z]! : Math.pow(v, p); }));
interface Roll { x: number; y: number; R: number; layers: number; step: number; loose: number; seed: string; up: boolean }
/** A roll of parchment. Its turns have slipped, so that at both ends each one looks out from under the one round it. `y` is its middle. */
function rolled(c: Ctx, o: Roll) {
	const q = Math.min(2.2, scaleOf(c) * 1.1), side = 26, w = PW + side * 2, h = o.R * 2.3 + 4, W = Math.ceil(w * q), HH = Math.ceil(h * q), mid = h / 2;
	lay(c, keep(`roll|${q}|${[o.R, o.layers, o.step, o.loose, o.seed, o.up].join('|')}`, [], () => {
		const r = rng(o.seed), arc = o.R * 1.15 * Math.PI;
		const U = field(w, arc, q), T = field(w, arc, q), qx = U.W; hills(U, r, 15, 1.5 * (1 + o.loose), 13); hills(U, r, 46, 2.6, 2.2); hills(U, r, 5, 0.2, 2); hills(U, r, 2.2, 0.09);
		for (let i = 0; i < 16 + o.loose * 6; i++) { const l = between(r, 30, 190), u = 30 + r() * (w - 60 - l), v = r() * arc; ridge(U, u, v, u + l, v + between(r, -5, 5), between(r, 0.25, 0.95) * (r() < 0.6 ? -1 : 1), between(r, 0.8, 3), between(r, -2, 2)); }
		hills(T, r, 64, 1.05, 2.4); hills(T, r, 20, 0.7, 1.6); hills(T, r, 5, 0.42); hills(T, r, 1.7, 0.34);
		const fat = wander(r, w / 120), slim = wander(r, w / 34), R = new Float32Array(W), n = o.layers;
		for (let i = 0; i < W; i++) R[i] = o.R * (1 + fat(i / q / 120) * (0.022 + o.loose * 0.06) + slim(i / q / 34) * (0.006 + o.loose * 0.012));
		// Where each turn ends on the left and on the right, for every row.
		const ends = [0, 1].map(() => { let push = -2.2; return Array.from({ length: n }, (_, i) => { if (i) push = Math.min(o.loose ? 13 : 10.6 + i * 0.1, push + between(r, 0.7, 3.2) * (1 + o.loose * 0.8)); const a = wander(r, 9), b = wander(r, 40), z = new Float32Array(HH), Q = o.R - i * o.step; for (let j = 0; j < HH; j++) { const s = Math.asin(Math.max(-1, Math.min(1, (j / q - mid) / Q))) / Math.PI + 0.5; z[j] = push + a(s * 9) * 0.75 + b(s * 40) * 0.12; } return z; }); });
		const t = newCanvas(W, HH), g = t.getContext('2d')!, im = g.createImageData(W, HH), d = im.data, hl = Math.hypot(LX, LY, LZ + 1), hx = LX / hl, hy = LY / hl, hz = (LZ + 1) / hl, ds = q * 0.5;
		for (let j = 0; j < HH; j++) for (let i = 0; i < W; i++) {
			const x = i / q - side, y = j / q - mid, k4 = (j * W + i) * 4; let rest = 1, cr = 0, cg = 0, cb = 0;
			for (let m = 0; m < n && rest > 0.01; m++) {
				const Q = R[i]! - m * o.step, u = y / Q, tall = (Q - Math.abs(y)) * q + 0.5; if (tall <= 0) break;
				const L0 = -ends[0]![m]![j]!, R0 = PW + ends[1]![m]![j]!, a = x - L0, b = R0 - x, wide = Math.min(a, b) * q + 0.5; if (wide <= 0) continue;
				const cov = Math.min(1, tall) * Math.min(1, wide), un = Math.max(-0.999, Math.min(0.999, u)), th = ANGLE[Math.round(un * 512) + 512]!, cs = Math.sqrt(1 - un * un), sv = Math.max(1, Math.min(U.H - 3, (th * Q + arc / 2) * q)), sj = Math.floor(sv), fr = sv - sj, at = sj * qx + i, l = i ? 1 : 0, e = i < W - 1 ? 1 : 0;
				const gx = ((U.a[at + e]! - U.a[at - l]!) * (1 - fr) + (U.a[at + qx + e]! - U.a[at + qx - l]!) * fr) * ds, ga = (U.a[at + qx]! - U.a[at]!) * q, tone = T.a[at]! * (1 - fr) + T.a[at + qx]! * fr;
				let nx = -gx, ny = un - ga * cs, nz = cs + ga * un; const s = 1 / Math.hypot(nx, ny, nz); nx *= s; ny *= s; nz *= s;
				const dif = Math.max(0, (nx * LX + ny * LY + nz * LZ + 0.2) / (LZ + 0.2)), s2 = Math.max(0, nx * hx + ny * hy + nz * hz) ** 2, s4 = s2 * s2, sp = s4 * s4 * 0.13;
				// Light thrown back by the open sheet, and the dark where the roll meets it.
				const back = o.up ? Math.max(0, ny) * 0.17 : 0, meet = o.up ? smooth((1 - un) / 0.16) : smooth((1 + un) / 0.1);
				let lum = (0.3 + 0.7 * dif + back) * (0.62 + 0.38 * meet), dirt = clamp(0.2 + tone * 0.62 + Math.exp(-Math.min(a, b) / 9) * 0.34 + (m ? 0.12 : 0)), pale = clamp(-tone * 0.8 - 0.1);
				if (m) { const over = x < PW / 2 ? -ends[0]![m - 1]![j]! - x : x - (PW + ends[1]![m - 1]![j]!); lum *= x < PW / 2 ? 1 - 0.6 * Math.exp(-Math.max(0, over) / 1.1) : 1 - 0.78 * Math.exp(-Math.max(0, over) / 2); }
				if (a < 1.1) { lum *= 1.16; pale = Math.max(pale, 0.6); dirt *= 0.6; } else if (b < 0.9) lum *= 0.8;
				const v = rest * cov, B = SKIN.back, D = SKIN.dark, P = SKIN.light;
				// Skin lets some light through, so its shade is warm.
				const lx = Math.min(512, Math.round(lum * 256)), w1 = WARM[0]![lx]!, w2 = WARM[1]![lx]!, w3 = WARM[2]![lx]!;
				cr += v * ((B[0] + (D[0] - B[0]) * dirt * 0.8 + (P[0] - B[0]) * pale * 0.6) * w1 + 255 * sp); cg += v * ((B[1] + (D[1] - B[1]) * dirt * 0.8 + (P[1] - B[1]) * pale * 0.6) * w2 + 246 * sp); cb += v * ((B[2] + (D[2] - B[2]) * dirt * 0.8 + (P[2] - B[2]) * pale * 0.6) * w3 + 222 * sp);
				rest *= 1 - cov;
			}
			const al = 1 - rest; if (al <= 0) continue;
			d[k4] = cr / al; d[k4 + 1] = cg / al; d[k4 + 2] = cb / al; d[k4 + 3] = al * 255;
		}
		g.putImageData(im, 0, 0); return t;
	}), o.x - side, o.y - mid, W / q, HH / q);
}

/* ---------- the rollers ---------- */

const N = 160;
let mirror: Float32Array | null = null;
/** What polished brass mirrors, looked up by how its surface leans: a window with a bar across it up on the left, a strip of light on the right, a pale table below, a dim room. */
function room(): Float32Array {
	if (mirror) return mirror;
	const t = new Float32Array(N * N), a = [0.888, -0.311, 0.339] as const, b = [LY * a[2] - LZ * a[1], LZ * a[0] - LX * a[2], LX * a[1] - LY * a[0]] as const;
	for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
		let x = (i / (N - 1)) * 2 - 1, y = (j / (N - 1)) * 2 - 1, d = x * x + y * y; if (d > 0.995) { const s = Math.sqrt(0.995 / d); x *= s; y *= s; d = 0.995; }
		const z = Math.sqrt(1 - d), rx = 2 * z * x, ry = 2 * z * y, rz = 2 * z * z - 1, p = rx * LX + ry * LY + rz * LZ, s = rx * 0.72 + ry * 0.5 + rz * 0.48;
		let e = 0.27 + 0.2 * smooth((-ry * 0.8 - rx * 0.6 + 0.3) / 0.9) - 0.13 * smooth((ry + 0.1) / 0.5);
		if (p > 0.05) { const u = Math.abs(rx * a[0] + ry * a[1] + rz * a[2]) / p, v = Math.abs(rx * b[0] + ry * b[1] + rz * b[2]) / p; e += 1.3 * smooth((0.52 - u) / 0.14) * smooth((0.66 - v) / 0.14) * (1 - 0.6 * smooth((0.07 - u) / 0.05)); }
		if (s > 0) e += 0.34 * Math.exp(-((1 - s) ** 2) / 0.006);
		t[j * N + i] = Math.max(0.05, e + 0.3 * Math.exp(-((1 - ry) ** 2) / 0.05));
	}
	return (mirror = t);
}
/** Shadow, body, bright and glint of the brass. */
const BRASS = [rgb('#1a0f04'), rgb('#7c5420'), rgb('#dcab50'), rgb('#fff4cf')] as const, STOPS = [0, 0.3, 0.7, 1] as const;
const brass = (v: number): Tint => { const u = clamp(v); let i = 0; while (i < 2 && u > STOPS[i + 1]!) i++; const a = BRASS[i]!, b = BRASS[i + 1]!, t = (u - STOPS[i]!) / (STOPS[i + 1]! - STOPS[i]!); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };

interface Stuff { base: Tint; dark: Tint; light: Tint; ring: number; lines: number; shine: number }
const STUFF: Record<string, Stuff> = {
	dark: { base: rgb('#5e3219'), dark: rgb('#230f06'), light: rgb('#8f5529'), ring: 3.1, lines: 1, shine: 0.36 },
	light: { base: rgb('#b67b3d'), dark: rgb('#6d4018'), light: rgb('#dfae6a'), ring: 3.4, lines: 0.8, shine: 0.32 },
	bone: { base: rgb('#e3d3ae'), dark: rgb('#a5854f'), light: rgb('#fbf3dc'), ring: 4.6, lines: 0.36, shine: 0.45 },
};
const END = 84;
/** The turned end of a roller, from the roll outwards: how thick it is at `u`, and whether that part is brass. */
function turning(u: number): [number, boolean] {
	const bead = (at: number, half: number, R: number) => { const e = Math.abs(u - at) / half; return e < 1 ? R * Math.sqrt(1 - e * e) : 0; }, ease = (a: number, b: number, p: number, q: number) => p + (q - p) * smooth((u - a) / (b - a));
	if (u < 12.5) return [8.4, false];
	if (u < 19.5) { const e = Math.abs(u - 16) / 3.5; return [14 + 5.4 * Math.sqrt(1 - e ** 4) - bead(16, 0.8, 0.9), false]; }
	if (u < 25) return [Math.max(10, bead(21, 1.5, 3.4) + 9.4, bead(23.7, 1.3, 2.2) + 8.8), true];
	if (u < 51) return [Math.max(u < 28 ? ease(25, 28, 10.4, 8.4) : u < 36 ? ease(28, 36.5, 8.4, 16.4) : ease(35.5, 49, 16.4, 7.4), bead(49.6, 1.4, 2.6) + 7), false];
	if (u < 57) return [Math.max(8, bead(52.6, 1.6, 3.6) + 7.6, bead(55.4, 1.2, 2) + 7.4), true];
	return [Math.max(bead(66.4, 9.8, 12.2) - bead(66.4, 0.7, 0.7), u > 74 ? bead(79.4, 3.4, 4.1) : 0, u > 74 && u < 79 ? 2.8 : 0), true];
}
/** Draws one end. It is a turned thing, so its shape follows from its outline. `dir` is -1 on the left. */
function handle(c: Ctx, x: number, y: number, dir: number, stuff: Stuff, near: number, seed: string) {
	const q = Math.min(4, Math.max(2, scaleOf(c) * 1.4)), inn = 26, w = END + inn + 2, h = 44, W = Math.ceil(w * q), H = Math.ceil(h * q);
	lay(c, keep(`roller|${[q, dir, idOf(stuff), near, seed].join('|')}`, [], () => {
		const r = rng(seed), rad = new Float32Array(W), gold = new Uint8Array(W), avg = new Float32Array(W), dark = new Float32Array(W), at = (i: number) => (dir > 0 ? i / q : w - i / q) - inn;
		for (let i = 0; i < W; i++) { let s = 0; for (const o of [-0.3, 0, 0.3]) s += turning(at(i) + o)[0]; rad[i] = s / 3; gold[i] = turning(at(i))[1] ? 1 : 0; }
		const reach = Math.round(2.6 * q); for (let i = 0; i < W; i++) { let s = 0; for (let j = -reach; j <= reach; j++) s += rad[Math.max(0, Math.min(W - 1, i + j))]!; avg[i] = s / (reach * 2 + 1); }
		// The light comes from the left: thick parts, and the roll itself, shade the thin ones to their right.
		for (let i = 0, top = 0; i < W; i++) { top = Math.max(top - 1.42 / q, dir > 0 && at(i) < 0 ? near : rad[i]!); dark[i] = 1 - 0.62 * smooth((top - rad[i]!) / 3.2); }
		const wx = wander(r, w / 11), wy = wander(r, w / 17), py = between(r, -16, 16), pz = between(r, -26, -15), P = field(w, 66, q), B = field(w, 66, q); hills(P, r, 0.8, 1, 11); hills(P, r, 2.2, 0.8, 9); hills(B, r, 9, 0.9); hills(B, r, 2.6, 0.4);
		const t = newCanvas(W, H), g = t.getContext('2d')!, im = g.createImageData(W, H), d = im.data, glow = room(), hl = Math.hypot(LX, LY, LZ + 1);
		for (let i = 0; i < W; i++) {
			const R = rad[i]!; if (R < 0.2) continue;
			const slope = (rad[Math.min(W - 1, i + 1)]! - rad[Math.max(0, i - 1)]!) * q * 0.5, m = 1 / Math.sqrt(1 + slope * slope), X = i / q, low = clamp((avg[i]! - R) * 0.3), sun = dark[i]!, metal = gold[i];
			for (let j = 0; j < H; j++) {
				const Y = j / q - h / 2, cov = (R - Math.abs(Y)) * q + 0.5; if (cov <= 0) continue;
				const u = Math.max(-0.998, Math.min(0.998, Y / R)), cs = Math.sqrt(1 - u * u), s = Math.min(P.H - 2, Math.max(0, Math.round((Math.asin(u) * R + 33) * q))) * W + i, b = B.a[s]!, bu = (B.a[s + W]! - b) * 0.22, bv = (B.a[Math.min(s + 1, B.a.length - 1)]! - b) * 0.22;
				const nx = -slope * m - bv, ny = u * m - bu, nz = cs * m, dif = Math.max(0, nx * LX + ny * LY + nz * LZ) / LZ, hs = Math.max(0, (nx * LX + ny * LY + nz * (LZ + 1)) / hl), gu = Math.min(N - 1.01, Math.max(0, (nx * 0.5 + 0.5) * (N - 1))), gv = Math.min(N - 1.01, Math.max(0, (ny * 0.5 + 0.5) * (N - 1))), gi = Math.floor(gu), gj = Math.floor(gv), ga = gj * N + gi, gf = gu - gi, seen = (glow[ga]! * (1 - gf) + glow[ga + 1]! * gf) * (1 - gv + gj) + (glow[ga + N]! * (1 - gf) + glow[ga + N + 1]! * gf) * (gv - gj);
				let cr: number, cg: number, cb: number;
				if (metal) { const old = Math.min(0.85, clamp(low * 1.7 + b * 0.55 - 0.05)), v = (seen * 0.92 + dif * 0.1) * (0.5 + 0.5 * Math.min(1.15, dif)) * sun * (1 - low * 0.7) * (1 + b * 0.25), a = brass(v); cr = a[0] + (40 - a[0]) * old; cg = a[1] + (27 - a[1]) * old; cb = a[2] + (12 - a[2]) * old; }
				else {
					// The rings of the tree, cut through by the shape that was turned out of it.
					const deep = Math.hypot(Y + wy(X / 17) * 3 - py, cs * R + wx(X / 11) * 1.6 - pz) / stuff.ring, no = Math.floor(deep), fr = deep - no, late = 0.35 + 0.65 * Math.abs(Math.sin(no * 12.9 + pz)), ring = (fr < 0.84 ? (fr / 0.84) ** 2.4 : 1 - (fr - 0.84) / 0.16) * late, a = clamp(ring * 0.72 * stuff.lines + P.a[s]! * 0.5 * stuff.lines + low * 0.85 + b * 0.3), l = clamp(0.42 - ring * 0.6 - P.a[s]! * 0.7 - b * 0.2), lum = (0.24 + 0.76 * dif) * sun * (1 - low * 0.75), sp = (Math.pow(hs, 46) * stuff.shine + seen * 0.1 * stuff.shine) * sun, { base, dark: D, light } = stuff, e = l * 0.7, s2 = 255 * sp;
					cr = (base[0] + (D[0] - base[0]) * a + (light[0] - base[0]) * e) * lum + s2; cg = (base[1] + (D[1] - base[1]) * a + (light[1] - base[1]) * e) * lum + s2; cb = (base[2] + (D[2] - base[2]) * a + (light[2] - base[2]) * e) * lum + s2;
				}
				const o = (j * W + i) * 4; d[o] = cr; d[o + 1] = cg; d[o + 2] = cb; d[o + 3] = Math.min(1, cov) * 255;
			}
		}
		g.putImageData(im, 0, 0); return t;
	}), dir > 0 ? x - inn : x - w + inn, y - h / 2, W / q, H / q);
}
/** The outline of one end, for its shadow. */
function handlePath(p: Path2D, x: number, y: number, dir: number) {
	for (let u = -10; u <= END; u += 0.6) { const R = turning(u)[0]; if (u === -10) p.moveTo(x + dir * u, y - R); else p.lineTo(x + dir * u, y - R); }
	for (let u = END; u >= -10; u -= 0.6) p.lineTo(x + dir * u, y + turning(u)[0]);
	p.closePath();
}

/* ---------- cord ---------- */

/** A cord of silk, two strands wound round each other. */
function cord(c: Ctx, pts: readonly Pt[], T: number, r: Rng, cols: readonly (readonly [string, string])[]) {
	let left = 0, n = 0; const gap = T * 0.46; c.save(); c.lineCap = 'round';
	for (let i = 1; i < pts.length; i++) {
		const [x0, y0] = pts[i - 1]!, [x1, y1] = pts[i]!, l = Math.hypot(x1 - x0, y1 - y0) || 1e-6, ux = (x1 - x0) / l, uy = (y1 - y0) / l;
		for (; left < l; left += gap, n++) {
			const [dark, light] = cols[Math.floor(n / 2) % cols.length]!, x = x0 + ux * left, y = y0 + uy * left, vx = -uy, vy = ux, s = -vx * 0.46 - vy * 0.6 > 0 ? 1 : -1, a = T * 0.44, ax = x + vx * a * s + ux * a * 0.7, ay = y + vy * a * s + uy * a * 0.7, bx = x - vx * a * s - ux * a * 0.7, by = y - vy * a * s - uy * a * 0.7, g = c.createLinearGradient(ax, ay, bx, by), j = between(r, 0.88, 1.06), tone = (m: number) => mix(dark, light, clamp(m * j));
			g.addColorStop(0, tone(0.55)); g.addColorStop(0.3, tone(1)); g.addColorStop(0.68, tone(0.42)); g.addColorStop(1, tone(0)); c.strokeStyle = g; c.lineWidth = T * 0.34; c.beginPath(); c.moveTo(ax, ay); c.bezierCurveTo(ax - ux * a * 0.5, ay - uy * a * 0.5, bx + ux * a * 0.5, by + uy * a * 0.5, bx, by); c.stroke();
		}
		left -= l;
	}
	c.restore();
}
/** The loose threads at the end of a cord. */
function frayed(c: Ctx, [x, y]: Pt, a: number, T: number, r: Rng, cols: readonly (readonly [string, string])[]) {
	c.save(); c.lineCap = 'round'; for (let i = 0; i < 26; i++) { const [dark, light] = cols[i % cols.length]!, t = a + between(r, -0.42, 0.42), l = between(r, 7, 13), o = between(r, -0.5, 0.5) * T * 0.8, u = x + o, dx = Math.sin(t) * l + o * 0.5, dy = Math.cos(t) * l; c.strokeStyle = mix(dark, light, between(r, 0.2, 1)); c.lineWidth = between(r, 0.4, 0.9); c.beginPath(); c.moveTo(u, y - 2); c.quadraticCurveTo(u + dx * 0.3 + between(r, -1.4, 1.4), y + dy * 0.6, u + dx, y + dy); c.stroke(); }
	c.restore();
}
const bend = (p: readonly Pt[], n = 24): Pt[] => { const out: Pt[] = []; for (let i = 0; i + 3 < p.length; i += 3) for (let j = i ? 1 : 0; j <= n; j++) { const t = j / n, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; out.push([0, 1].map((z) => w.reduce((s, v, m) => s + v * p[i + m]![z]!, 0)) as Pt); } return out; };
/** The shadow of a line of points alone, `dx` and `dy` away from it. A page to cut out has none beside the scroll. */
function under(c: Ctx, pts: readonly Pt[], T: number, dx: number, dy: number, blur: number, a: number) {
	const k = scaleOf(c); c.save(); if (isFlat()) c.globalCompositeOperation = 'source-atop'; c.shadowColor = `rgba(20,8,0,${a})`; c.shadowBlur = blur * k; c.shadowOffsetX = (4000 + dx) * k; c.shadowOffsetY = dy * k; c.lineWidth = T; c.lineCap = 'butt'; c.lineJoin = 'round'; c.beginPath(); for (const [x, y] of pts) c.lineTo(x - 4000, y); c.stroke(); c.restore();
}
/** The shadow of a shape alone. */
function cast(c: Ctx, p: Path2D, dx: number, dy: number, blur: number, a: number) {
	const k = scaleOf(c); c.save(); c.shadowColor = `rgba(26,11,2,${a})`; c.shadowBlur = blur * k; c.shadowOffsetX = (4000 + dx) * k; c.shadowOffsetY = dy * k; c.translate(-4000, 0); c.fill(p); c.restore();
}

/* ---------- pen work ---------- */

/** A curl of a fine pen, with a bud at its end. */
function tendril(g: Ctx, x: number, y: number, R: number, a0: number, dir: number, turns: number) {
	g.beginPath(); let px = 0, py = 0; for (let i = 0; i <= 44; i++) { const t = i / 44, a = a0 + dir * t * turns * 6.2832, q = R * (1 - t * 0.82); px = x + Math.cos(a) * q; py = y + Math.sin(a) * q; g.lineTo(px, py); } g.stroke(); g.beginPath(); g.arc(px, py, R * 0.13, 0, 6.29); g.fill();
}

/** Two pen strokes with curls on them, either side of a red diamond. */
function rule(g: Ctx, x: number, y: number, w: number, red: string, blue: string) {
	g.save(); g.strokeStyle = g.fillStyle = blue; g.lineWidth = 0.9; g.lineCap = 'round';
	for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 9, y); g.bezierCurveTo(x + s * w * 0.4, y - 5, x + s * w * 0.7, y + 5, x + s * w, y - 1); g.stroke(); tendril(g, x + s * (w + 1), y - 5.5, 4.6, 1.57, -s, 1.1); tendril(g, x + s * w * 0.52, y - 4.6, 3.6, 1.57, -s, 1); }
	g.fillStyle = red; g.beginPath(); g.moveTo(x, y - 4.8); g.lineTo(x + 4.8, y); g.lineTo(x, y + 4.8); g.lineTo(x - 4.8, y); g.fill(); g.restore();
}

export const scroll: Style = {
	id: 'scroll', name: 'Scroll', free: false, about: 'A long parchment scroll, open between two turned rollers, with a seal on a cord.',
	fields: [['title', 'the big line at the top'], ['from', 'the line under the title'], ['hand', 'book, uncial, gothic or cursive', ['book', 'uncial', 'gothic', 'cursive']], ['ink', 'black, brown, blue, red, green or violet', ['', 'black', 'brown', 'blue', 'red', 'green', 'violet']], ['image', 'a picture in your vault, drawn in lines', 'picture'], ['sign', 'the signature at the foot'], ['rollers', 'dark wood, light wood or bone; no for a scroll that curls round by itself', ['dark', 'light', 'bone', 'no']], ['crest', 'what is pressed into the seal: an emblem, or one or two letters; no for no seal', 'emblem'], ['wax', 'red, blue, green, black, gold, purple or white', WAXES]],
	sample: { fields: { title: 'The Oath of the Lamp', from: 'sworn under Hollow Hill by the nine who keep it', hand: 'book', sign: 'Oswin, the ninth', rollers: 'dark', crest: 'flame', wax: 'red' }, body: 'We who keep the lamp swear to watch the door beneath the hill, and to wake **no one** who sleeps behind it.\n\nEach night we shall count them by its light, write down the number, and tell it to nobody.\n\nNine were laid there. Nine have been counted, every night, for three hundred years.\n\nTonight there were ten.' },
	make(H, m) {
		const word = f(H, 'rollers', 'dark').toLowerCase().trim().split(/\s+/)[0] ?? '', stuff = Object.hasOwn(STUFF, word) ? STUFF[word]! : has(word) || !word ? STUFF.dark! : null;
		const HAND: Record<string, [string, number, number, string]> = { book: ['HM Almendra', 21.5, 29.5, 'HM Black'], uncial: ['HM Uncial', 16.6, 28, 'HM Uncial'], gothic: ['HM Pirata', 22, 29, 'HM Black'], cursive: ['HM Hand Old', 18.5, 32, 'HM Uncial'] };
		const [family, size, lead, face] = own(HAND, f(H, 'hand', 'book'), 'book');
		const bs = body(H), words = H.body.split(/\s+/).length, few = words < 15 && bs.every((b) => b.k === 'p'), small = few ? 1.4 : words > 600 ? 0.8 : words > 300 ? 0.87 : words > 160 ? 0.94 : 1, I = ink(H, 'brown') === '#3b2716' ? '#2c1a0e' : ink(H, 'brown'), red = '#94231a', blue = '#2c4a78';
		const side = stuff ? END + 1 : 15, W = PW + side * 2, pad = 54, col = PW - pad * 2, L: Look = look(H, { family, size: size * small, lead: lead * small, color: I, align: few ? 'center' : zoom(H) > 1.25 ? 'left' : 'justify', para: 13, hFamily: face, hSize: 25, hWeight: 400, hColor: red, sigFamily: 'HM Sign', sigSize: 42 });
		// The painted letter needs a paragraph of two lines or more beside it, and no word too long for the room that is left.
		const first = bs.find((b) => b.k === 'p'), start = first ? plain(first.runs) : ''; let cap = !few && !f(H, 'script') && !first?.runs[0]?.x && !first?.runs[0]?.s && /^[A-Za-z]/.test(start) ? start[0]!.toUpperCase() : '', capSize = L.lead! * 2.7;
		const [capFace, weight] = cap === 'Q' ? ['HM Almendra', 700] as const : ['HM Uncial', 400] as const; // the uncial Q looks like a small q
		m.font = font(capFace, capSize, weight); let B = m.measureText(cap); const tall = B.actualBoundingBoxAscent + B.actualBoundingBoxDescent, capH = L.lead! * 2.82; if (tall > capH - 13) { capSize *= (capH - 13) / tall; m.font = font(capFace, capSize, weight); B = m.measureText(cap); }
		const capW = Math.max(B.width + 11, L.lead! * 2), rise = (capH + B.actualBoundingBoxAscent - B.actualBoundingBoxDescent) / 2, room = col - capW - 12; m.font = font(L.family, L.size, 700);
		if (m.measureText(start).width < room * 1.25 || start.split(/\s+/).some((w) => m.measureText(w).width > room)) cap = '';
		if (cap && first) first.runs = first.runs.map((x, i) => (i === 0 ? { ...x, t: x.t.slice(1) } : x));
		const fl = flow(m, bs, L, col, H.seed, cap ? { drop: { w: capW + 12, lines: 3 } } : {});
		const shake = rng(H.seed + ':pen'); for (const l of fl.lines) {
			// A scribe would sooner leave a line short than pull its words far apart.
			if (L.align === 'justify' && !l.last) { let end = 0, back = 0; l.items.forEach((q, i) => { if (i) back += Math.max(0, q.x - end - L.size * 0.62); end = q.x + q.w; q.x -= back; }); }
			for (const q of l.items) { q.rot = between(shake, -0.005, 0.005); q.dy = between(shake, -0.018, 0.018) * q.size; q.a = between(shake, 0.94, 1); } // a steady hand, but a hand
		}
		const title = f(H, 'title'), from = f(H, 'from'), sign = f(H, 'sign'), crest = f(H, 'crest', 'star'), sealed = has(crest) && has(f(H, 'wax', 'red'));
		const T = rows(m, title, face, col, 46, { floor: 0.6, lead: 1.02 }), F = rows(m, from, 'HM Almendra', col - 10, 17.5, { floor: 0.82 }), G = rows(m, sign, 'HM Sign', 236, 52, { floor: 0.5, lead: 0.95 });
		const Ra = stuff ? 27 : 20, Rb = stuff ? 25 : 22, top = Ra * 2, p = H.pic, iw = col, ih = p ? Math.min(col * 1.15, Math.max(col * 0.42, (col * p.height) / p.width)) : 0;
		const d1 = title ? T.size * 0.78 + T.extra : 0, d2 = d1 + (from ? 27 + F.extra : 0), d3 = d2 + (title || from ? 38 : 0), d4 = d3 + (p ? ih + 26 : 0), need = 74 + d4 + fl.h + (sign ? 78 + G.extra : sealed ? 58 : 34), V = Math.max(300, need);
		const y0 = 48 + (V - need) * 0.42, y1 = y0 + d1, y2 = y0 + d2, y3 = y0 + d3, y4 = y0 + d4, foot = y4 + fl.h, yB = top + V + Rb, Rw = 33, sealY = yB + Rb + Rw + 15, h = sealed ? sealY + Rw * 1.22 + 14 : yB + Rb;
		return { w: W + M * 2, h: h + M * 2, cuts: gaps({ top: M + top + y4, f: fl }), paint: (c, k) => {
			settle(); const X = M + side, r = rng(H.seed), S = sidesOf(V + Ra + Rb, r), yA = M + Ra, YB = M + yB, yT = M + top, sheet = outline(S, X, yA), rollBox = (y: number, R: number, e: number) => { const b = new Path2D(); b.rect(X - e, y - R, PW + e * 2, R * 2); return b; }, arms = new Path2D();
			if (stuff) for (const y of [yA, YB]) { handlePath(arms, X, y, -1); handlePath(arms, X + PW, y, 1); }
			// Shadows on the table. Where an edge of the sheet lifts, its shadow runs out from under it.
			if (!isFlat()) { cast(c, outline(S, X, yA, 1), 2, 3, 8, 0.5); shade(c, sheet, 7, '#3a2410'); for (const [y, R] of [[yA, Ra], [YB, Rb]] as const) { cast(c, rollBox(y, R - 2, 5), 2.5, 4, 7, 0.55); cast(c, rollBox(y, R - 2, 5), 8, 12, 17, 0.36); } cast(c, arms, 2, 3, 5, 0.5); cast(c, arms, 6, 9, 12, 0.36); }
			const light = skin(c, S, X, yA, V + Ra + Rb, H.seed);

			const box = { x: pad - 1, y: y4 + (fl.drop ?? 0) + L.lead! * 0.12, w: capW, h: capH };
			// Everything that is written, on a layer of its own, so that the ink can run thin where the pen ran dry.
			const t = newCanvas(PW * k, V * k), g = t.getContext('2d')!; g.scale(k, k);
			const cx = PW / 2;
			g.strokeStyle = 'rgba(124,84,44,0.3)'; g.lineWidth = 0.5; g.beginPath(); for (const x of [pad - 7, pad - 3.5, PW - pad + 3.5, PW - pad + 7]) { g.moveTo(x, 26); g.lineTo(x + between(r, -1, 1), V - 16); } for (const l of fl.lines) if (l.items[0] && l.h === L.lead) { const y = y4 + l.items[0].y + 2.4; g.moveTo(pad - 7, y); g.lineTo(PW - pad + 7, y + between(r, -0.4, 0.4)); } g.stroke();
			if (title) put(g, T, cx, y0 + T.size * 0.72, I, { align: 'center' });
			if (from) put(g, F, cx, y1 + 27, red, { align: 'center' });
			if (title || from) rule(g, cx, y2 + 17, 92, red, blue);
			if (p) { const d = engraved(p, iw, ih, k, '#2c1a0e', '#ffffff'); g.drawImage(d, pad, y3, iw, ih); g.strokeStyle = I; g.lineWidth = 1.6; g.strokeRect(pad - 3, y3 - 3, iw + 6, ih + 6); g.strokeStyle = red; g.lineWidth = 0.7; g.strokeRect(pad - 6, y3 - 6, iw + 12, ih + 12); }
			if (cap) versal(g, box, Math.min(V - 40, y4 + fl.h), red, blue, r);
			paintFlow(g, fl, pad, y4, L, (e, x, y, w) => rule(e, x + w / 2, y, 70, red, blue));
			if (sign) { const w = put(g, G, PW - pad - 6, foot + 58 + G.extra, I, { align: 'right', up: true }), y = foot + 70 + G.extra; g.strokeStyle = I; g.lineWidth = 1; g.lineCap = 'round'; g.beginPath(); g.moveTo(PW - pad - w - 4, y + 2); g.bezierCurveTo(PW - pad - w * 0.6, y - 6, PW - pad - w * 0.3, y + 7, PW - pad + 4, y - 3); g.stroke(); }
			const dry = keep(`scroll ink|${V}`, [r], () => { const thin = field(PW, V, Math.min(0.7, Math.sqrt(160000 / (PW * V)))), n = newCanvas(thin.W, thin.H), nc = n.getContext('2d')!, im = nc.createImageData(thin.W, thin.H); hills(thin, r, 30, 0.7); hills(thin, r, 6, 1); for (let i = 0; i < thin.a.length; i++) im.data[i * 4 + 3] = clamp(thin.a[i]! * 0.7) * 30; nc.putImageData(im, 0, 0); return n; });
			g.save(); g.globalCompositeOperation = 'destination-out'; g.imageSmoothingQuality = 'high'; g.drawImage(dry, 0, 0, PW, V); g.restore();
			c.save(); c.globalCompositeOperation = 'multiply'; c.drawImage(t, X, yT, t.width / k, t.height / k); c.restore();
			if (cap) { c.save(); c.shadowColor = 'rgba(8,12,24,0.8)'; c.shadowBlur = 1.6 * k; line(c, cap, X + box.x + box.w / 2, yT + box.y + rise, capFace, capSize, '#5b3208', { align: 'center', weight }); c.restore(); foil(c, X + box.x, yT + box.y, box.w, box.h, H.seed + ':leaf', (e) => { e.lineWidth = 1.5; e.strokeRect(1.4, 1.4, box.w - 2.8, box.h - 2.8); line(e, cap, box.w / 2, rise, capFace, capSize, '#000', { align: 'center', weight }); }, '#dba83f'); }
			light();

			// The rolls: their shade on the sheet, then the rollers, then the parchment wound on them.
			c.save(); c.clip(sheet); const A = rollBox(yA, Ra, 3), B = rollBox(YB, Rb, 3); cast(c, A, 10, 17, 26, 0.5); cast(c, A, 3, 5, 9, 0.62); cast(c, B, 0, -3, 9, 0.55); cast(c, B, 0, -7, 26, 0.3); c.restore();
			for (const [y, R, name] of [[yA, Ra, 'a'], [YB, Rb, 'b']] as const) {
				if (stuff) for (const s of [-1, 1]) handle(c, s < 0 ? X : X + PW, y, s, stuff, R, H.seed + name + s);
				rolled(c, { x: X, y, R, layers: stuff ? 7 : 4, step: stuff ? 2.1 : 2.6, loose: stuff ? 0 : 1, seed: H.seed + ':roll' + name, up: y === yA });
			}

			if (sealed) {
				const wx = waxOf(H), sx = X + PW * 0.26, hy = YB - Rb - 34, sy = M + sealY, T1 = 4.6, cols = [[mix(wx, '#1a0a04', 0.62), mix(wx, '#ffffff', 0.18)], ['#5a3a12', '#efd08a']] as const;
				const a = bend([[sx - 11, hy], [sx - 8, hy + 10], [sx - 1.6, hy + 12], [sx - 2.4, hy + 24], [sx - 3, hy + 60], [sx - 4, sy - 40], [sx - 2.6, sy]]), b = bend([[sx + 11, hy], [sx + 9, hy + 9], [sx + 3, hy + 14], [sx + 2.4, hy + 24], [sx + 3, hy + 60], [sx + 2, sy - 40], [sx + 3.4, sy]]);
				for (const x of [sx - 11, sx + 11]) { c.fillStyle = 'rgba(40,18,4,0.8)'; c.beginPath(); c.ellipse(x, hy - 1, 3.6, 1.7, 0, 0, 6.29); c.fill(); }
				for (const q of [a, b]) { under(c, q, T1, 2, 2.6, 4, 0.6); under(c, q, T1, 6, 6, 8, 0.3); }
				const ends = [-1, 1].map((s) => bend([[sx + s * 3, sy], [sx + s * 5, sy + 16], [sx + s * 8, sy + 24], [sx + s * 10, sy + Rw * 1.24]]));
				for (const [i, q] of ends.entries()) { under(c, q, T1, 2, 2.6, 4, 0.6); frayed(c, q[q.length - 1]!, i ? 0.3 : -0.3, T1, r, cols); cord(c, q, T1, r, cols); }
				for (const q of [a, b]) cord(c, q, T1, r, cols);
				// The cord goes over the round of the roll, out of the light and down to the table.
				c.save(); c.globalCompositeOperation = 'source-atop'; const dim = c.createLinearGradient(0, YB, 0, YB + Rb + 9); dim.addColorStop(0, 'rgba(26,11,2,0)'); dim.addColorStop(0.62, 'rgba(26,11,2,0.5)'); dim.addColorStop(1, 'rgba(26,11,2,0)'); c.strokeStyle = dim; c.lineWidth = T1; for (const q of [a, b]) { c.beginPath(); for (const [u, v] of q) if (v > YB && v < sy) c.lineTo(u, v); c.stroke(); } c.restore();
				wax(c, sx, sy, Rw, wx, crest, r);
			}
		} };
	},
};

/** The first letter in gold leaf on a painted ground full of vines, with fine pen lines that run up and down the margin. */
function versal(g: Ctx, B: { x: number; y: number; w: number; h: number }, foot: number, red: string, blue: string, r: Rng) {
	const { x, y, w, h } = B; g.save(); g.lineCap = 'round'; g.fillStyle = blue; g.fillRect(x, y, w, h); g.save(); g.beginPath(); g.rect(x + 3, y + 3, w - 6, h - 6); g.clip();
	// Curls of every size, each where there is room for it.
	const set: [number, number, number][] = []; for (let i = 0; i < 420; i++) { const R = Math.max(2.6, 13 - i * 0.05), u = x + r() * w, v = y + r() * h; if (set.every(([a, b, q]) => Math.hypot(a - u, b - v) > (q + R) * 0.96)) set.push([u, v, R]); }
	g.strokeStyle = g.fillStyle = 'rgba(214,226,240,0.8)'; for (const [u, v, R] of set) { const a = r() * 6.28, dir = r() < 0.5 ? 1 : -1; g.lineWidth = 0.45 + R * 0.05; tendril(g, u, v, R, a, dir, R > 7 ? 1.7 : 1.2); if (R > 5) for (const t of [0.9, 2.1, 3.4, 4.6]) { const z = a + dir * t, q = R * (1 - (t / 6.28 / 1.7) * 0.82); g.beginPath(); g.ellipse(u + Math.cos(z) * q, v + Math.sin(z) * q, R * 0.17, R * 0.08, z + 0.7, 0, 6.29); g.fill(); } }
	g.restore(); g.strokeStyle = red; g.lineWidth = 1; g.strokeRect(x - 2.6, y - 2.6, w + 5.2, h + 5.2);
	g.strokeStyle = g.fillStyle = rgba(blue, 0.85); const end = Math.min(foot, y + h + 150);
	for (let i = 0; i < 3; i++) { const u = x - 6.5 - i * 3, e = end - i * 34; g.lineWidth = i ? 0.55 : 0.8; if (e < y + h + 12) continue; g.beginPath(); g.moveTo(u, y - 9 - i * 8); g.lineTo(u, e - 10); g.stroke(); tendril(g, u - 5.4, e - 10, 5.4, 0, 1, 1.25); tendril(g, u - 4.4, y - 9 - i * 8, 4.4, 0, -1, 1.2); }
	g.restore();
}
