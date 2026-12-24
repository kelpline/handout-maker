/** A metal plaque, screwed to whatever it names: brushed, handled, and dark where no cloth can reach. */
import { body, f, gaps, has, look, M, own, zoom, type Page, type Style } from '../kit';
import { keep } from '../keep';
import { emblem, engraved, flourish, newCanvas, rgb, settle, shade, type Pic } from '../paper';
import { field, hills, mask, type Field } from '../relief';
import { between, rng, type Rng } from '../rng';
import { flow, paintFlow, put, rows, type Ctx, type Flow, type Look, type Rows } from '../text';
import { scaleOf } from '../things';

/* ---------- light ---------- */

/** The light, as in the rest of the designs: up and to the left, a little in front. */
const LX = -0.46, LY = -0.6, LZ = 0.655, N = 256;
/** Quicker than Math.hypot, which matters a million times over. */
const len = (x: number, y: number) => Math.sqrt(x * x + y * y);
const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** A bar from `a` to `b` with soft sides. */
const bar = (t: number, a: number, b: number, s: number) => smooth((t - a) / s + 0.5) * smooth((b - t) / s + 0.5);
const rooms = new Map<number, Float32Array>();
/** What the metal mirrors, looked up by how it leans: a window up on the left, a strip of light on the right, tall pale panes straight ahead, a dim room round them. `dull` blurs it all. */
function room(dull: number): Float32Array {
	const old = rooms.get(dull); if (old) return old;
	const t = new Float32Array(N * N), a = [0.888, -0.311, 0.339] as const, b = [LY * a[2] - LZ * a[1], LZ * a[0] - LX * a[2], LX * a[1] - LY * a[0]] as const;
	for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
		let x = (i / (N - 1)) * 2 - 1, y = (j / (N - 1)) * 2 - 1, d = x * x + y * y; if (d > 0.995) { const s = Math.sqrt(0.995 / d); x *= s; y *= s; d = 0.995; }
		const z = Math.sqrt(1 - d), rx = 2 * z * x, ry = 2 * z * y, rz = 2 * z * z - 1, p = rx * LX + ry * LY + rz * LZ, near = Math.exp(-d * 5);
		let e = 0.27 + 0.13 * (-ry * 0.7 - rx * 0.5) + (rz < 0 ? 0.1 * rz : 0.09 * rz);
		if (p > 0.05) { const u = (rx * a[0] + ry * a[1] + rz * a[2]) / p, v = (rx * b[0] + ry * b[1] + rz * b[2]) / p, pane = 1 - 0.75 * bar(u, -0.035, 0.035, 0.03 + dull * 0.5) * (1 - dull) - 0.6 * bar(v, -0.03, 0.03, 0.03 + dull * 0.5) * (1 - dull); e += 1.15 * bar(u, -0.42, 0.42, dull) * bar(v, -0.58, 0.58, dull) * (1 - dull * 0.3) * Math.max(0.2, pane); }
		const s = rx * 0.86 + ry * 0.12 + rz * 0.5; if (s > 0) e += 0.4 * Math.exp(-((1 - s) * (1 - s)) / (0.004 + dull * 0.05));
		e += 0.16 * Math.exp(-((1 - ry) * (1 - ry)) / 0.12) + 0.13 * Math.exp(-((1 - rx) * (1 - rx)) / 0.2);
		// What lies straight ahead shows large on the flat of the plate, so it gets its own shapes.
		const g = x * 0.94 + y * 0.34 + Math.sin(y * 9) * 0.006, w = 0.02 + dull * 0.05;
		e += near * (0.2 + 0.3 * Math.exp(-((x + 0.15) ** 2 + (y + 0.17) ** 2) / 0.026) + 0.13 * bar(g, 0.02, 0.075, w) + 0.1 * bar(g, 0.105, 0.128, w) - 0.15 * bar(g, -0.075, -0.02, w * 1.6) - 0.1 * smooth((x + y * 1.3 - 0.08) / 0.3));
		t[j * N + i] = Math.max(0.03, e);
	}
	rooms.set(dull, t); return t;
}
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

/* ---------- fields ---------- */

/** Blurs a grid in place with a soft brush of `n` points, row by row in both directions, which is quick on a big grid. */
function blur(W: number, H: number, a: Float32Array, n: number): Float32Array {
	const w = 1 / (2 * n + 1), t = new Float32Array(W * H), sum = new Float64Array(W);
	for (let k = 0; k < 2; k++) {
		for (let y = 0; y < H; y++) { const o = y * W, end = o + W - 1; let s = a[o]! * (n + 1); for (let i = 1; i <= n; i++) s += a[Math.min(end, o + i)]!; for (let x = o; x <= end; x++) { t[x] = s * w; s += a[x + n + 1 > end ? end : x + n + 1]! - a[x - n < o ? o : x - n]!; } }
		for (let x = 0; x < W; x++) { let s = t[x]! * (n + 1); for (let i = 1; i <= n; i++) s += t[Math.min(H - 1, i) * W + x]!; sum[x] = s; }
		for (let y = 0; y < H; y++) { const o = y * W, on = Math.min(H - 1, y + n + 1) * W, off = Math.max(0, y - n) * W; for (let x = 0; x < W; x++) { a[o + x] = sum[x]! * w; sum[x] = sum[x]! + t[on + x]! - t[off + x]!; } }
	}
	return a;
}
/** Stretches a coarse grid of `s` points to a unit over a fine one. */
function stretch(G: Field, W: number, H: number, q: number): Float32Array {
	const out = new Float32Array(W * H), k = G.q / q, a = G.a, at = new Int32Array(W), fx = new Float32Array(W);
	for (let x = 0; x < W; x++) { at[x] = Math.min(G.W - 2, Math.floor(x * k)); fx[x] = x * k - at[x]!; }
	for (let y = 0; y < H; y++) { const v = y * k, j = Math.min(G.H - 2, Math.floor(v)), fy = v - j, o = j * G.W, e = y * W; for (let x = 0; x < W; x++) { const n = o + at[x]!, u = fx[x]!, p = a[n]! + (a[n + 1]! - a[n]!) * u, m = n + G.W; out[e + x] = p + (a[m]! + (a[m + 1]! - a[m]!) * u - p) * fy; } }
	return out;
}
/** Rolling noise worked out on a coarse grid: cheap, for anything wider than a few units. */
function drift(W: number, H: number, q: number, r: Rng, list: readonly (readonly [cell: number, amp: number, wide?: number])[]): Float32Array {
	const s = Math.min(q, 5 / Math.min(...list.map((l) => l[0] * Math.min(1, l[2] ?? 1)))), G = field(W / q + 3 / s, H / q + 3 / s, s);
	for (const [cell, amp, wide] of list) hills(G, r, cell, amp, wide);
	return stretch(G, W, H, q);
}

/* ---------- shape ---------- */

type Shape = 'straight' | 'cut' | 'round' | 'scooped' | 'oval';
/** How far a point is inside the outline, from the middle of a plate `2a` by `2b`. */
function inside(shape: Shape, a: number, b: number): (x: number, y: number) => number {
	if (shape === 'oval') return (x, y) => { const u = x / a, v = y / b, k = len(u, v), g = len(u / a, v / b); return g < 1e-9 ? Math.min(a, b) : (k * (1 - k)) / g; };
	const R = shape === 'round' ? Math.min(28, a * 0.4, b * 0.4) : 3;
	const flat = (x: number, y: number) => { const u = Math.abs(x) - a + R, v = Math.abs(y) - b + R; return R - len(Math.max(u, 0), Math.max(v, 0)) - Math.min(Math.max(u, v), 0); };
	if (shape === 'cut') return (x, y) => Math.min(flat(x, y), (a + b - 27 - Math.abs(x) - Math.abs(y)) * Math.SQRT1_2);
	if (shape === 'scooped') return (x, y) => Math.min(flat(x, y), len(a - Math.abs(x), b - Math.abs(y)) - 22);
	return flat;
}
/** The same outline to fill, its middle at `x`, `y`. */
function outline(shape: Shape, a: number, b: number, x: number, y: number): Path2D {
	const p = new Path2D();
	if (shape === 'oval') { p.ellipse(x, y, a, b, 0, 0, 6.2832); return p; }
	const R = shape === 'round' ? Math.min(28, a * 0.4, b * 0.4) : shape === 'cut' ? 27 : shape === 'scooped' ? 22 : 3;
	for (const [i, [sx, sy]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) {
		const X = x + sx * a, Y = y + sy * b, t = (i * Math.PI) / 2, from = i % 2 ? [X - sx * R, Y] : [X, Y - sy * R], to = i % 2 ? [X, Y - sy * R] : [X - sx * R, Y];
		if (i) p.lineTo(from[0]!, from[1]!); else p.moveTo(from[0]!, from[1]!);
		if (shape === 'cut') p.lineTo(to[0]!, to[1]!); else if (shape === 'scooped') p.arc(X, Y, R, t + Math.PI / 2, t, true); else p.arc(X - sx * R, Y - sy * R, R, t + Math.PI, t + Math.PI * 1.5);
	}
	p.closePath(); return p;
}

/* ---------- metal ---------- */

/** `tones` from dark to bright, `film` what the air turns it to, `crust` what grows in the hollows when it is left alone, `fill` what the letters are filled with. */
interface Metal { tones: readonly string[]; film: string; crust: string; crust2: string; fill: string; dull: number; brush: number; rough: number }
const METALS: Record<string, Metal> = {
	brass: { tones: ['#100a04', '#4c3514', '#9b7434', '#cda75c', '#f2dc9f', '#fffaea'], film: '#3f2a14', crust: '#4d6b58', crust2: '#a3bba2', fill: '#120d08', dull: 0.42, brush: 1, rough: 0 },
	bronze: { tones: ['#0e0704', '#47291a', '#8e5d39', '#c4915f', '#efcfa3', '#fff6e6'], film: '#2e1a10', crust: '#47695a', crust2: '#a4bfa9', fill: '#0e0806', dull: 0.55, brush: 0.35, rough: 0.35 },
	iron: { tones: ['#080808', '#36332f', '#7b7771', '#aca79f', '#dcd8cf', '#fbf9f3'], film: '#2a2320', crust: '#3c1f13', crust2: '#8a4c26', fill: '#0c0b0a', dull: 0.6, brush: 0.2, rough: 1 },
	silver: { tones: ['#090b0e', '#474d54', '#8e959b', '#c5cbce', '#eff2f2', '#ffffff'], film: '#3d372f', crust: '#1d1b1d', crust2: '#4a4442', fill: '#0c0d10', dull: 0.32, brush: 0.6, rough: 0 },
};
/** 512 colours from dark to bright. */
function ramp(tones: readonly string[]): Float32Array {
	const s = tones.map(rgb), at = [0, 0.24, 0.5, 0.72, 0.9, 1], t = new Float32Array(512 * 3);
	for (let i = 0; i < 512; i++) { const v = i / 511; let k = 0; while (k < 4 && v > at[k + 1]!) k++; const u = (v - at[k]!) / (at[k + 1]! - at[k]!); for (let c = 0; c < 3; c++) t[i * 3 + c] = s[k]![c]! + (s[k + 1]![c]! - s[k]![c]!) * u; }
	return t;
}

interface Plate {
	shape: Shape; w: number; h: number; metal: Metal; age: number; green: boolean; raised: boolean; fix: 'screws' | 'bolts' | 'studs' | 'no'; seed: string;
	/** Draws the words. */
	write: (g: Ctx) => void;
	badge?: { x: number; y: number; R: number; name: string }; panel?: { x: number; y: number; w: number; h: number; pic: Pic };
}
/** Where the screws go: as near the corners as the outline allows. */
function holes(shape: Shape, w: number, h: number): (readonly [number, number])[] {
	const a = w / 2, b = h / 2, D = inside(shape, a, b);
	if (shape === 'oval') return [[-a + 30, 0], [a - 30, 0]];
	let s = 29; while (D(a - s, b - s) < 28 && s < 60) s += 0.5;
	return [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => [x! * (a - s), y! * (b - s)] as const);
}

function plate(c: Ctx, X: number, Y: number, P: Plate) {
	settle();
	const { w, h, metal: Q, age } = P, q = Math.min(3, scaleOf(c), Math.sqrt(1.8e6 / (w * h))), r = rng(P.seed + ':metal'), F = field(w, h, q), { W, H, a } = F, a2 = w / 2, b2 = h / 2, D = inside(P.shape, a2, b2), at = P.fix === 'no' ? [] : holes(P.shape, w, h);
	// Smoothed, because a mirror shows every corner in what it stands on.
	const rot = P.green ? 1 : Q.rough >= 1 ? age * 0.6 : age > 0.8 ? 0.4 : 0, { lie, tone, spots, grain, rain } = keep(`plaque|${[P.seed, W, H, q, Q.rough, Q.brush, P.raised, rot].join('|')}`, [r], () => {
		const lie = blur(W, H, drift(W, H, q, r, [[150, 1.1], [52, 0.42], [17, 0.1 + Q.rough * 0.28]]), Math.max(1, Math.round(2.4 * q))), tone = drift(W, H, q, r, [[120, 0.6], [37, 0.5], [11, 0.35]]), spots = drift(W, H, q, r, [[13, 0.7], [5, 0.7]]);
		const grain = field(w, h, q), rain = rot ? drift(W, H, q, r, [[70, 0.8, 0.22], [24, 0.5, 0.5], [3.2, 0.42], [1.9, 0.42]]) : null; if (!P.raised) hills(grain, r, 0.9, Q.brush, 70); if (Q.rough || P.raised) hills(grain, r, 2.2, P.raised ? 0.75 : 0.6 * Q.rough);
		return { lie, tone, spots, grain, rain };
	}, () => W * H * (rot ? 5 : 4));

	// Words in the red, scratches in the green, lines that are cut whatever the letters are in the blue.
	const t = newCanvas(W, H), g = t.getContext('2d', { willReadFrequently: true })!; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.scale(q, q); P.write(g);
	if (P.panel) { const { x, y, w: pw, h: ph, pic } = P.panel; g.drawImage(engraved(pic, pw, ph, 2, '#0000ff', '#000000'), x + a2, y + b2, pw, ph); }
	g.lineCap = 'round';
	for (let i = 0, n = Math.round((w * h) / 300); i < n; i++) {
		const x = r() * w, y = r() * h, long = r() < 0.05, L = long ? between(r, 40, 150) : between(r, 4, 30), z = r() < 0.7 ? between(r, -0.45, 0.3) : r() * 6.28, bend = between(r, -0.05, 0.05) * L;
		g.strokeStyle = `rgba(0,255,0,${(long ? between(r, 0.25, 0.7) : r() ** 2 * 0.65) * (0.3 + age * 0.7)})`; g.lineWidth = Math.max(0.42, 1.1 / q); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(z) * L * 0.5 - Math.sin(z) * bend, y + Math.sin(z) * L * 0.5 + Math.cos(z) * bend, x + Math.cos(z) * L, y + Math.sin(z) * L); g.stroke();
	}
	const ink = g.getImageData(0, 0, W, H).data, cut = new Float32Array(W * H), up = new Float32Array(P.raised ? W * H : 0), soft = new Float32Array(W * H), dirt = new Float32Array(W * H), gloss = new Float32Array(W * H);
	for (let i = 0; i < cut.length; i++) { const R = Math.min(1, ink[i * 4]! / 200), B = ink[i * 4 + 2]! / 255, v = P.raised ? B : R > B ? R : B; cut[i] = v; soft[i] = P.raised && R > v ? R : v; if (P.raised) up[i] = R; }
	const worn = blur(W, H, soft.slice(), Math.max(1, Math.round(0.45 * q))), wide = blur(W, H, soft, Math.max(2, Math.round(2.6 * q)));

	// The plate itself: a rounded side, a raised rim, the flat of the field, and a line that runs round inside and steps back from the screws.
	const line = P.raised ? 13 : 20, edgeCut = 1 / q, rim = 12.5, hole = at[0], B = P.badge, V = P.panel;
	const calm = (x: number, y: number) => (B && len(x - B.x, y - B.y) < B.R) || (V && x > V.x - 6 && x < V.x + V.w + 6 && y > V.y - 6 && y < V.y + V.h + 6);
	for (let j = 0; j < H; j++) {
		const y = j / q - b2, far = Math.abs(y) < b2 - 60;
		for (let i = 0, n = j * W; i < W; i++, n++) {
			const x = i / q - a2; let k = lie[n]!, dy = 0, sand = 1;
			if (P.shape === 'oval' || !far || Math.abs(x) > a2 - 60) {
				const d = D(x, y); if (d < -1) continue;
				const e = Math.min(1, Math.max(0, d) / 3.4), side = Math.sqrt(1 - (1 - e) * (1 - e)) * 4.4;
				const p = Math.min(d - line, hole ? len(Math.abs(x) - Math.abs(hole[0]), Math.abs(y) - Math.abs(hole[1])) - 18.5 : 99);
				if (P.raised) { const low = smooth(p / 2.4); sand = smooth((p - 1) / 2.5); k += side - low * 3; gloss[n] = 1 - 0.8 * smooth((p + 1.6) / 1.6) - 0.2 * low; dirt[n] = low * (0.95 + 0.4 * Math.exp(-p * 0.35)); }
				else {
					const low = smooth((d - rim + 4) / 4.2); k += side + (d < rim ? 0.4 * Math.sin((d / rim) * 3.14) : 0) - low * 3; gloss[n] = 1 - low; dirt[n] = 0.75 * Math.exp(-(((d - rim) / 1.7) ** 2)) + (d > rim ? 0.3 * Math.exp((rim - d) / 4) + 0.56 * (1 - smooth((d - rim) / 47)) : 0);
					// The line, and a finer one inside it.
					for (const [m, wd] of [[0, 0.62], [4, 0.3]] as const) { const s = Math.min(1, Math.max(0, (wd - Math.abs(p - m)) * q + 0.5)); if (s > dy) dy = s; }
					if (dy) cut[n] = Math.max(cut[n]!, dy);
				}
			} else if (P.raised) { k += 1.4; dirt[n] = 0.95; } else k += 1.4;
			const s = cut[n]!, z = Math.max(worn[n]!, dy);
			if (P.raised) { const v = up[n]!; k += v * edgeCut * 1.1 + worn[n]! * 0.45; if (v) { gloss[n] = Math.max(gloss[n]!, smooth(v * 1.6 - 0.4)); dirt[n] = dirt[n]! * (1 - v); } }
			a[n] = k - (P.raised ? s : s * 0.75 + z * 0.4) * edgeCut * 1.6 + (P.raised ? (sand <= 0 || calm(x, y) ? 0 : grain.a[n]! * sand * (1 - up[n]!) * 0.5) : grain.a[n]! * (0.02 + Q.rough * 0.05));
		}
	}
	// Knocks: a few shallow ones on the face, more and smaller along the edges.
	const knock = (x: number, y: number, R: number, deep: number) => { const z = r() * 3.14, C = Math.cos(z), S = Math.sin(z), thin = between(r, 1.2, 2.6); round(F, x, y, R * 2.2, (m, dx, dy) => { const u = (dx * C + dy * S) / R, v = ((dy * C - dx * S) / R) * thin; a[m] = a[m]! - deep * Math.exp(-(u * u + v * v) * 1.6); }); };
	for (let i = 0, n = Math.round(((w * h) / 11000) * (0.2 + age) * (1 + Q.rough * 2)); i < n; i++) { const R = between(r, 3, 11 + Q.rough * 9); knock(r() * w, r() * h, R, R * between(r, 0.008, 0.032)); }
	for (let i = 0, n = Math.round(((w + h) / 30) * age); i < n; i++) { const s = r() * 4, u = r(), v = between(r, 0, 8), R = between(r, 0.8, 3.4); knock(s < 1 ? v : s < 2 ? w - v : u * w, s < 2 ? u * h : s < 3 ? v : h - v, R, R * between(r, 0.06, 0.2)); }
	if (P.badge) roundel(F, dirt, gloss, P.badge, a2, b2, P.seed);
	if (P.panel) moulding(F, dirt, gloss, P.panel.x + a2, P.panel.y + b2, P.panel.w, P.panel.h);
	for (const [u, v] of at) fixing(F, dirt, gloss, u + a2, v + b2, P.fix, r);

	if (P.raised) for (let i = 0; i < a.length; i++) a[i] = a[i]! + up[i]! * 1.3; // the light sees letters as high as they are, the eye only their edges
	const sun = thrown(F, 1.1); if (P.raised) for (let i = 0; i < a.length; i++) a[i] = a[i]! - up[i]! * 1.3;
	const scratch = 0.24 / q, dull = room(Q.dull), keen = room(0.14), col = ramp(Q.tones), film = rgb(Q.film), fill = rgb(Q.fill), C1 = rgb(Q.crust), C2 = rgb(Q.crust2), view = 0.37 / Math.max(w, h), S = q * 0.5, out = newCanvas(W, H), e2 = out.getContext('2d')!, im = e2.createImageData(W, H), px = im.data;
	const see = (T: Float32Array, nx: number, ny: number) => { const u = nx * 127.5 + 127.5, v = ny * 127.5 + 127.5, i = u < 0 ? 0 : u > 253 ? 253 : u | 0, j = v < 0 ? 0 : v > 253 ? 253 : v | 0, fx = u - i, fy = v - j, o = j * N + i, p = T[o]! + (T[o + 1]! - T[o]!) * fx; return p + (T[o + N]! + (T[o + N + 1]! - T[o + N]!) * fx - p) * fy; };
	for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
		const n = j * W + i, x = i / q - a2, y = j / q - b2, m4 = n * 4, edge = P.shape === 'oval' || Math.abs(x) > a2 - 32 || Math.abs(y) > b2 - 32, al = edge ? Math.min(1, D(x, y) * q + 0.5) : 1; if (al <= 0) continue;
		const l = i ? n - 1 : n, R = i < W - 1 ? n + 1 : n, u = j ? n - W : n, b = j < H - 1 ? n + W : n, s0 = ink[m4 + 1]!;
		let gx = (a[R]! - a[l]!) * S, gy = (a[b]! - a[u]!) * S; if (s0 || ink[R * 4 + 1]! || ink[b * 4 + 1]!) { gx -= ((ink[R * 4 + 1]! - ink[l * 4 + 1]!) / 255) * scratch * S; gy -= ((ink[b * 4 + 1]! - ink[u * 4 + 1]!) / 255) * scratch * S; }
		const m = 1 / Math.sqrt(1 + gx * gx + gy * gy), nx = -gx * m + x * view, ny = -gy * m + y * view, G = gloss[n]!, gr = grain.a[n]!, T = tone[n]!;
		let e = G >= 1 ? see(keen, nx, ny) : G <= 0 ? see(dull, nx, ny) : see(dull, nx, ny) * (1 - G) + see(keen, nx, ny) * G;
		e = (e + (s0 / 255) * e * 0.2) * (0.42 + 0.58 * sun[n]!) * (1 + gr * 0.13 * (1 - G * 0.6) + T * 0.1) * (1 - Q.rough * 0.09);
		// Air and hands: a film that lies thick by the letters and the rim, thin where the cloth goes.
		const old = Math.min(0.94, Math.max(0, (dirt[n]! + wide[n]! * 0.3 + T * 0.44 + spots[n]! * 0.16 - 0.03) * (0.45 + age * 0.6) * (1 - G * 0.75)));
		e *= 1 - old * 0.42; if (P.raised) e = e * (1 - old * 0.5) + up[n]! * 0.16; if (e > 0.68) e = 0.68 + 0.32 * (1 - Math.exp((0.68 - e) / 0.4)); const o = Math.min(511, Math.max(0, (e * 511) | 0)) * 3, f1 = old * (P.raised ? 0.75 : 0.55);
		let c0 = col[o]! * (1 - f1) + film[0] * f1 * (0.5 + e), c1 = col[o + 1]! * (1 - f1) + film[1] * f1 * (0.5 + e), c2 = col[o + 2]! * (1 - f1) + film[2] * f1 * (0.5 + e);
		if (rain) {
			// What the weather leaves: a dark ring first, then a chalky crust that breaks up at its edge. It keeps off the words a little, so they can be read.
			const w0 = (P.raised ? dirt[n]! * 0.3 : dirt[n]! * 0.7 - wide[n]! * 0.3) + T * 0.95 + rain[n]! + spots[n]! * 0.3 + (y / h) * 0.35 - 0.34 / rot, ring = Math.min(0.55, Math.max(0, w0 + 0.3)) * (1 - G * 0.8), w2 = Math.min(0.93, Math.max(0, w0 * 2.6)) * (1 - G * 0.8);
			c0 *= 1 - ring; c1 *= 1 - ring; c2 *= 1 - ring * 0.9;
			if (w2 > 0) { const v = Math.min(1, Math.max(0, 0.25 + w0 * 0.6 + spots[n]! * 0.4 + gr * 0.3)), li = 0.5 + e * 0.8; c0 += ((C1[0] + (C2[0] - C1[0]) * v) * li - c0) * w2; c1 += ((C1[1] + (C2[1] - C1[1]) * v) * li - c1) * w2; c2 += ((C1[2] + (C2[2] - C1[2]) * v) * li - c2) * w2; }
		}
		const k = cut[n]!; if (k > 0.2) { const v = Math.min(1, (k - 0.2) * 1.6) * (0.97 - Math.max(0, spots[n]! - 0.3) * age * 0.9), li = 0.75 + e * 0.5; c0 += (fill[0] * li + e * 9 - c0) * v; c1 += (fill[1] * li + e * 9 - c1) * v; c2 += (fill[2] * li + e * 9 - c2) * v; }
		px[m4] = c0; px[m4 + 1] = c1; px[m4 + 2] = c2; px[m4 + 3] = al * 255;
	}
	e2.putImageData(im, 0, 0);
	const o = outline(P.shape, a2 - 0.6, b2 - 0.6, X + a2, Y + b2); shade(c, o, 9, '#000000');
	c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(out, X, Y, W / q, H / q);
	// A big plate is lit on a coarser grid, so its letters are filled once more in full sharpness.
	const k = Math.min(3, scaleOf(c)); if (q < k * 0.95 && !P.raised) { const s = newCanvas(w * k, h * k), v = s.getContext('2d')!; v.save(); v.scale(k, k); P.write(v); v.restore(); v.globalCompositeOperation = 'source-in'; v.fillStyle = Q.fill; v.fillRect(0, 0, s.width, s.height); c.globalAlpha = 0.72; c.drawImage(s, X, Y, w, h); }
	c.restore();
}

/** Calls `at` for every point of the grid nearer than `R` to `x`, `y`. */
function round(F: Field, x: number, y: number, R: number, at: (n: number, dx: number, dy: number, d: number) => void) {
	const { W, H, q } = F;
	for (let j = Math.max(0, Math.floor((y - R) * q)); j < Math.min(H, (y + R) * q); j++) for (let i = Math.max(0, Math.floor((x - R) * q)); i < Math.min(W, (x + R) * q); i++) { const dx = i / q - x, dy = j / q - y, d = len(dx, dy); if (d < R) at(j * W + i, dx, dy, d); }
}
/** A screw, a bolt or a stud, with the dirt that gathers round it. */
function fixing(F: Field, dirt: Float32Array, gloss: Float32Array, x: number, y: number, kind: Plate['fix'], r: Rng) {
	const { a } = F, turn = r() * 3.14, C = Math.cos(turn), S = Math.sin(turn), base = a[Math.round(y * F.q) * F.W + Math.round(x * F.q)]!;
	if (kind === 'screws') round(F, x, y, 16, (n, dx, dy, d) => {
		const R = 11.5, t = d / R, slot = Math.abs(dx * C + dy * S);
		if (t < 1) { const e = 1 - Math.sqrt(Math.max(0, 1 - t * t)), s = smooth((1.35 - slot) * 1.6 + 0.5) * smooth((0.97 - t) * 12); a[n] = base + 1.9 - e * 2.3 - s * 2.6 + Math.sin(d * 5) * 0.012; gloss[n] = 1 - s; dirt[n] = s * 0.95; }
		else { const e = Math.exp(-(((d - R - 0.7) / 0.75) ** 2)); a[n] = a[n]! - e * 1.6; dirt[n] = Math.min(1, dirt[n]! + e * 0.8 + 0.5 * Math.exp(-(d - R) / 1.9)); gloss[n] = gloss[n]! * (1 - e); }
	});
	else if (kind === 'bolts') round(F, x, y, 17, (n, dx, dy, d) => {
		const u = dx * C + dy * S, v = -dx * S + dy * C, hex = Math.max(Math.abs(u), Math.abs(u) * 0.5 + Math.abs(v) * 0.866), R = 8.6, top = 10.5;
		if (hex < R) { a[n] = base + 1.3 + Math.min(4.6, (R - hex) * 2.3, 4.6 + (top - 1.4 - d) * 0.55) - 0.25 * Math.exp(-((d / 4) ** 2)); gloss[n] = 0.5; dirt[n] = 0.1; }
		else if (d < 13.6) { a[n] = base + 1.3 * Math.sqrt(Math.min(1, (13.6 - d) * 1.1)); gloss[n] = 0.5; dirt[n] = 0.25 + 0.6 * Math.exp((R - hex) / 1.1); }
		else dirt[n] = Math.min(1, dirt[n]! + 0.75 * Math.exp((13.6 - d) / 1.7));
	});
	else round(F, x, y, 16, (n, _x, _y, d) => {
		const R = 9.4; if (d < R) { a[n] = base + 0.9 + Math.sqrt(1 - (d / R) ** 2 * 0.97) * 5; gloss[n] = 1; dirt[n] = 0; }
		else if (d < 12.4) { a[n] = base + Math.sin(((d - R) / 3) * 3.1416) * 1.3; gloss[n] = 0.8; dirt[n] = 0.75 * Math.exp(-(((d - R) / 0.8) ** 2)); }
		else dirt[n] = Math.min(1, dirt[n]! + 0.7 * Math.exp((12.4 - d) / 1.7));
	});
}
/** An emblem cast in a round recess with a moulding round it. */
function roundel(F: Field, dirt: Float32Array, gloss: Float32Array, B: { x: number; y: number; R: number; name: string }, a2: number, b2: number, seed: string) {
	const { a, q } = F, { R } = B, S = R * 2, up = mask(S, S, q, (g) => emblem(g, B.name, R, R, R * 0.63, '#000', 'HM Cinzel')), puff = blur(up.W, up.H, up.a.slice(), Math.max(1, Math.round(R * 0.035 * q))), lift = blur(up.W, up.H, up.a.slice(), Math.max(1, Math.round(R * 0.09 * q))), sand = field(S, S, q), x0 = Math.round((B.x + a2 - R) * q), y0 = Math.round((B.y + b2 - R) * q); hills(sand, rng(seed + ':sand'), 2.6, 1);
	round(F, x0 / q + R, y0 / q + R, R - 0.5, (n, _x, _y, d) => {
		const i = (n % F.W) - x0, j = Math.floor(n / F.W) - y0, o = j * up.W + i, t = d / R;
		if (t > 0.86) { const u = (t - 0.86) / 0.14; a[n] = a[n]! + Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2)) * 1.9; gloss[n] = 0.9; dirt[n] = 0.5 * Math.exp(-u * 9) + 0.4 * Math.exp((u - 1) * 9); return; }
		const p = puff[o]!, low = smooth((0.86 - t) * 16), k = Math.sqrt(Math.max(0, p * 1.15 - 0.15)); a[n] = a[n]! - low * 2 + k * 2 + lift[o]! * 2.4 + (1 - smooth(k * 2)) * Math.abs(sand.a[o]!) * 1.5; gloss[n] = smooth(k * 1.6) * 0.85; dirt[n] = (1 - smooth(k * 1.4)) * 0.95 + 0.3 * Math.exp((t - 0.86) * 20);
	});
}
/** A small moulding round a picture. */
function moulding(F: Field, dirt: Float32Array, gloss: Float32Array, x: number, y: number, w: number, h: number) {
	const { a, W, H, q } = F, T = 6;
	for (let j = Math.max(0, Math.floor((y - T - 3) * q)); j < Math.min(H, (y + h + T + 3) * q); j++) for (let i = Math.max(0, Math.floor((x - T - 3) * q)); i < Math.min(W, (x + w + T + 3) * q); i++) {
		const n = j * W + i, d = Math.max(x - i / q, i / q - x - w, y - j / q, j / q - y - h);
		if (d <= 0) { a[n] = a[n]! - 0.8 * smooth(-d / 1.5); dirt[n] = 0.15 + 0.5 * Math.exp(d / 3); }
		else if (d < T) { a[n] = a[n]! + Math.sin((d / T) * 3.1416) * 1.7; gloss[n] = 0.85; dirt[n] = 0.5 * Math.exp(-d) + 0.5 * Math.exp(d - T); }
		else dirt[n] = Math.min(1, dirt[n]! + 0.6 * Math.exp((T - d) / 1.4));
	}
}

/* ---------- words ---------- */

/** Something in the middle of the plate: how high it is, how far it reaches to the sides at each height, and how to draw it. */
interface Part { h: number; gap: number; half: (readonly [number, number])[]; draw?: (g: Ctx, y: number) => void; badge?: number; pic?: readonly [number, number]; text?: Flow }
const RED = '#ff0000';
/** Room between the edge and the words. */
const PX = 50, MAX = 674;

export const plaque: Style = {
	id: 'plaque', name: 'Metal plaque', free: false, about: 'An engraved plate of brass, bronze, iron or silver, for a bench, a tomb, a ship or a door.',
	fields: [['title', 'cut largest'], ['caption', 'a small line above the title'], ['date', 'under the title'], ['from', 'who put it up, at the foot'], ['metal', 'brass, bronze, iron or silver', ['brass', 'bronze', 'iron', 'silver']], ['shape', 'straight, cut, round, scooped or oval', ['straight', 'cut', 'round', 'scooped', 'oval']], ['letters', 'cut into the metal, or raised from it', ['cut', 'raised']], ['emblem', 'cast at the top; an emblem, or one or two letters', 'emblem'], ['image', 'a picture in your vault, engraved at the top', 'picture'], ['age', 'worn, new, old or green', ['worn', 'new', 'old', 'green']], ['screws', 'screws, bolts or studs; no for none', ['screws', 'bolts', 'studs', 'no']]],
	sample: { fields: { caption: 'In loving memory of', title: 'Edith Marrow', date: '1868 to 1931', emblem: 'anchor', metal: 'brass', shape: 'scooped' }, body: 'She sat here every evening and watched the tide.\n\nPlease leave her the left side.' },
	make(H, m): Page {
		const metal = own(METALS, f(H, 'metal', 'brass'), 'brass'), age = own({ worn: 0.6, new: 0.12, old: 1, green: 0.9 }, f(H, 'age', 'worn'), 'worn'), green = /^green$/i.test(f(H, 'age').trim()), raised = /^raise/i.test(f(H, 'letters')), z = zoom(H), bs = body(H), sole = !f(H, 'title') && !f(H, 'caption') && !f(H, 'date'), count = bs.reduce((q, b) => q + b.runs.reduce((v, u) => v + u.t.length, 0), 0), big = !sole ? 1 : count <= 26 ? 1.9 : count <= 60 ? 1.5 : count <= 120 ? 1.2 : 1, name = has(f(H, 'emblem')) ? f(H, 'emblem') : '';
		let shape = own<Shape>({ straight: 'straight', cut: 'cut', round: 'round', scooped: 'scooped', oval: 'oval' }, f(H, 'shape', 'straight'), 'straight');
		const usual = metal === METALS.iron ? 'bolts' : 'screws', fixed = f(H, 'screws', usual), fix = has(fixed) ? own<Plate['fix']>({ screws: 'screws', bolts: 'bolts', studs: 'studs' }, fixed, usual) : 'no';
		const wideOf = (R: Rows) => { m.font = `${R.weight} ${R.size}px "${R.family}"`; return R.rows.map((t, i) => [R.size * 0.36 + i * R.lead, (m.measureText(t).width + Math.max(0, t.length - 1) * R.track * R.size) / 2] as const); };
		const L0 = look(H, { family: big > 1.4 ? 'HM Cinzel' : 'HM Crimson', size: 20 * big, lead: 28 * big, color: RED, weight: 700, align: 'center', hAlign: 'center', sigAlign: 'center', sigFamily: 'HM Hand Formal', sigSize: 25, hFamily: 'HM Cinzel', hSize: 25, para: 13, hi: '#700000', bar: RED });
		const plan = (tw: number, s: number): { parts: Part[]; h: number; head: number } => {
			const parts: Part[] = []; let head = 1; const L: Look = { ...L0, size: L0.size * s, lead: L0.lead! * s, para: L0.para! * s, hSize: L0.hSize! * s, sigSize: L0.sigSize! * s }, add = (t: string, gap: number, family: string, max: number, o: Parameters<typeof rows>[5]) => { if (!t) return; const R = rows(m, t, family, tw, max * z, o); if (max > 40) head = R.size / (max * z); parts.push({ h: R.size * 0.72 + R.extra, gap: gap + (parts[parts.length - 1]?.pic ? 9 : 0), half: wideOf(R), draw: (g, y) => put(g, R, 0, y + R.size * 0.72, RED, { align: 'center' }) }); };
			if (H.pic) { const k = Math.sqrt(30000 / (H.pic.width * H.pic.height)), pw = Math.min(tw, H.pic.width * k, (230 * H.pic.width) / H.pic.height), ph = Math.min(230, (pw * H.pic.height) / H.pic.width); parts.push({ h: ph, gap: 0, half: [[4, pw / 2], [ph - 4, pw / 2]], pic: [pw, ph] }); }
			else if (name) { const R = 37 * Math.sqrt(z); parts.push({ h: R * 2, gap: 0, half: [[R * 0.3, R * 0.8], [R, R]], badge: R }); }
			add(f(H, 'caption'), 17, 'HM Hand Formal', 23, { floor: 0.8, lead: 1.35 });
			add(f(H, 'title'), 17, 'HM Cinzel', 47, { floor: 0.5, weight: 700, track: 0.03, lead: 1.14 });
			add(f(H, 'date'), 15, 'HM Cinzel', 16.5, { floor: 0.8, weight: 700, track: 0.12, lead: 1.4 });
			if (parts.some((p) => p.draw) && bs.length) parts.push({ h: 8, gap: 15, half: [[4, 90]], draw: (g, y) => flourish(g, -Math.min(105, tw * 0.3), y + 4, Math.min(210, tw * 0.6), RED, 0.9) });
			if (bs.length) {
				let fl = flow(m, bs, L, tw, H.seed);
				// Short texts get lines of even length, so that no word stands alone.
				if (fl.lines.length < 13) { let lo = tw * 0.5, hi = tw; for (let i = 0; i < 5; i++) { const mid = (lo + hi) / 2, g = flow(m, bs, L, mid, H.seed); if (g.lines.length <= fl.lines.length) { hi = mid; fl = g; } else lo = mid; } }
				const x0 = fl.w / 2;
			 parts.push({ h: fl.h, gap: parts.length ? 10 : 0, half: fl.lines.map((l) => [l.y + l.h / 2, l.items.length ? Math.max(...l.items.map((i) => Math.max(x0 - i.x, i.x + i.w - x0))) : x0 * 0.5] as const), draw: (g, y) => paintFlow(g, fl, -x0, y, L, (e, x, v, wd) => flourish(e, x + wd * 0.25, v, wd * 0.5, RED, 0.9)), text: fl });
			}
			add(f(H, 'from'), 20, 'HM Cinzel', 13.5, { floor: 0.85, weight: 700, track: 0.08, lead: 1.45 });
			if (parts[0]) parts[0].gap = 0;
			return { parts, h: parts.reduce((q, p) => q + p.h + p.gap, 0), head };
		};
		const load = (count + (['caption', 'date', 'from'] as const).reduce((q, k) => q + f(H, k).length, 0) + f(H, 'title').length * 3) * z * z; // how much room the words want, in letters
		let w = 0, h = 0, got = plan(MAX - PX * 2, 1), note = '';
		// Wide lines at the top or the foot keep clear of the screws in the corners.
		const tall = (g: typeof got, W: number) => { const a = g.parts[0], b = g.parts[g.parts.length - 1]; return g.h + (a && b && fix !== 'no' && Math.max(a.half[0]?.[1] ?? 0, b.half[b.half.length - 1]?.[1] ?? 0) > W / 2 - 66 ? (300 + holes(shape, W, 600)[0]![1] + 26) * 2 : 88); };
		if (shape === 'oval') {
			// The smallest oval that holds every line, with room for the screws at its sides.
			const O = 38, ratios = [1.62, 1.5, 1.38, 1.24, 1.1, 0.95, 0.84]; let best = Infinity;
			if (load < 780) for (const s of [1, 0.88]) {
				for (let tw = 200; tw <= 530; tw += 55) {
					const g = plan(tw, s), pts: (readonly [number, number])[] = []; let y = -g.h / 2; for (const p of g.parts) { y += p.gap; for (const [v, u] of p.half) pts.push([Math.abs(y + v) + 9, u + 4]); y += p.h; }
					for (const k of ratios) { if (k < 1.2 && load < 300) break; const fits = (b: number) => pts.every(([v, u]) => (u / (b * k - O)) ** 2 + (v / (b - O)) ** 2 <= 1 && (v > 34 || u < b * k - 62)); let lo = 100, hi = MAX / 2 / k; if (!fits(hi)) continue; for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; } const cost = hi * hi * k * (1 + Math.abs(k - 1.45) * 0.9) * (1.6 - g.head * 0.6); if (cost < best) { best = cost; got = g; w = Math.round(hi * k * 2); h = Math.round(hi * 2); } }
				}
				if (w) break;
			}
			if (!w) { shape = 'round'; note = 'This is too much text for an oval, so the plaque has round corners.'; }
		}
		if (shape !== 'oval') {
			const lines = (g: typeof got) => g.parts.find((p) => p.text)?.text?.lines.length ?? 0, few = lines(got);
			for (const W of [360, 430, 500, 570, 640, MAX]) { if (W < MAX && load * 210 > (W - 100) * (W * 0.74 - 90)) continue; got = plan(W - PX * 2, 1); if (big > 1 && lines(got) > few) continue; w = W; h = Math.max(W * 0.43, tall(got, W)); if (h <= W * 0.74) break; }
			for (let s = 0.95; h > 900 && s > 0.78; s -= 0.05) { got = plan(MAX - PX * 2, s); h = tall(got, MAX); }
		}
		const { parts } = got, tops: number[] = []; let y = -got.h / 2; for (const p of parts) { y += p.gap; tops.push(y); y += p.h; }
		const text = parts.findIndex((p) => p.text), badge = parts.findIndex((p) => p.badge), pic = parts.findIndex((p) => p.pic), pw = parts[pic]?.pic, at = pw && H.pic ? { x: -pw[0] / 2, y: tops[pic]!, w: pw[0], h: pw[1], pic: H.pic } : undefined;
		return { w: w + M * 2, h: h + M * 2, ...(note ? { note } : {}), ...(text < 0 ? {} : { cuts: gaps({ top: M + h / 2 + tops[text]!, f: parts[text]!.text! }) }), paint: (c) => plate(c, M, M, {
			shape, w, h, metal, age, green, raised, fix, seed: H.seed, ...(badge < 0 ? {} : { badge: { x: 0, y: tops[badge]! + parts[badge]!.badge!, R: parts[badge]!.badge!, name } }), ...(at ? { panel: at } : {}),
			write: (g) => { g.save(); g.translate(w / 2, h / 2); parts.forEach((p, i) => p.draw?.(g, tops[i]!)); g.restore(); },
		}) };
	},
};
