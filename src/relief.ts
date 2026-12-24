/**
 * Things with a shape: a height for every point, lit from the top left. Paper is a very flat one, with folds, creases
 * and a tooth; wax, metal, wood and stone are deeper. Heights and lengths are in units of 1/96 inch.
 */
import { newCanvas, rgb } from './paper';
import { between, type Rng } from './rng';

/** Heights on a grid of `W` by `H` points, `q` points to a unit. */
export interface Field { W: number; H: number; q: number; a: Float32Array }
export function field(w: number, h: number, q: number): Field {
	const W = Math.max(2, Math.ceil(w * q)), H = Math.max(2, Math.ceil(h * q));
	return { W, H, q, a: new Float32Array(W * H) };
}

/** Adds rolling noise with hills about `cell` units across. */
export function hills(F: Field, r: Rng, cell: number, amp: number, stretch = 1) {
	const { W, H, q, a } = F, cx = cell * q * stretch, cy = cell * q, nx = Math.ceil(W / cx) + 2, ny = Math.ceil(H / cy) + 2;
	const gx = new Float32Array(nx * ny), gy = new Float32Array(nx * ny);
	for (let i = 0; i < gx.length; i++) { const t = r() * 6.2832; gx[i] = Math.cos(t); gy[i] = Math.sin(t); }
	const fx = new Float32Array(W), sx = new Float32Array(W), ends: number[] = [], smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
	for (let x = 0; x < W; x++) { const t = x / cx, i = Math.floor(t); fx[x] = t - i; sx[x] = smooth(t - i); while (ends.length < i) ends.push(x); } ends.push(W);
	for (let y = 0; y < H; y++) {
		const t = y / cy, j = Math.floor(t), v = t - j, w = v - 1, s = smooth(v), o = y * W;
		// Along one row, each cell of the grid comes down to four numbers.
		for (let i = 0, x = 0, k = j * nx; i < ends.length; i++, k++) {
			const m = k + nx, A = gx[k]! + (gx[m]! - gx[k]!) * s, B = gy[k]! * v + (gy[m]! * w - gy[k]! * v) * s, C = gx[k + 1]! + (gx[m + 1]! - gx[k + 1]!) * s, D = gy[k + 1]! * v + (gy[m + 1]! * w - gy[k + 1]! * v) * s - C;
			for (const end = ends[i]!; x < end; x++) { const u = fx[x]!, p = A * u + B; a[o + x] = a[o + x]! + (p + (C * u + D - p) * sx[x]!) * amp; }
		}
	}
}

/** How a slope dies away, from 0 to 3.4 times its width. */
const FALL = Float32Array.from({ length: 1026 }, (_, i) => Math.exp((-i * 3.4) / 1024) - 0.0334);
/** Adds a ridge (or, with a negative height, a valley) along a line: sharp at the line, dying away over `R` units. */
export function ridge(F: Field, x0: number, y0: number, x1: number, y1: number, amp: number, R: number, bend = 0, ends = true) {
	const { W, H, q, a } = F, L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L, reach = R * 3.4 + Math.abs(bend), fine = 1024 / (3.4 * R);
	const lo = Math.max(0, Math.floor((Math.min(y0, y1) - reach) * q)), hi = Math.min(H - 1, Math.ceil((Math.max(y0, y1) + reach) * q));
	const left = Math.max(0, Math.floor((Math.min(x0, x1) - reach) * q)), right = Math.min(W - 1, Math.ceil((Math.max(x0, x1) + reach) * q));
	for (let y = lo; y <= hi; y++) {
		// The stretch of this row that is near the line, so long creases stay cheap.
		const py = y / q - y0; let from = left, to = right;
		if (Math.abs(uy) > 0.05) { const mid = x0 + (py * ux) / uy, half = reach / Math.abs(uy); from = Math.max(left, Math.floor((mid - half) * q)); to = Math.min(right, Math.ceil((mid + half) * q)); }
		for (let x = from, o = y * W; x <= to; x++) {
			const px = x / q - x0, along = (px * ux + py * uy) / L;
			if (ends && (along <= 0 || along >= 1)) continue;
			const d = Math.abs(px * uy - py * ux + bend * 4 * along * (1 - along));
			if (d > R * 3.4) continue;
			const t = d * fine, i = Math.floor(t), v = FALL[i]!;
			a[o + x] = a[o + x]! + amp * (v + (FALL[i + 1]! - v) * (t - i)) * (ends ? Math.min(1, 5 * along * (1 - along)) : 1);
		}
	}
}

/** Blurs a grid in place: three passes of a box, close to a soft round brush of `R` units. */
export function soften(F: Field, R: number): Field {
	const { W, H, q, a } = F, n = Math.max(1, Math.round(R * q * 0.62)), part = 1 / (2 * n + 1), b = new Float32Array(a.length), sum = new Float64Array(W);
	for (let k = 0; k < 3; k++) {
		for (let y = 0; y < H; y++) {
			const o = y * W, first = a[o]!, last = a[o + W - 1]!; let s = first * (n + 1);
			for (let i = 1; i <= n; i++) s += i < W ? a[o + i]! : last;
			for (let i = 0; i < W; i++) { b[o + i] = s * part; s += (i + n + 1 < W ? a[o + i + n + 1]! : last) - (i > n ? a[o + i - n]! : first); }
		}
		// Down the columns, but a row at a time, which is much kinder to the memory.
		for (let x = 0; x < W; x++) sum[x] = b[x]! * (n + 1);
		for (let i = 1; i <= n; i++) { const o = Math.min(i, H - 1) * W; for (let x = 0; x < W; x++) sum[x] = sum[x]! + b[o + x]!; }
		for (let y = 0; y < H; y++) { const o = y * W, u = Math.min(y + n + 1, H - 1) * W, v = Math.max(y - n, 0) * W; for (let x = 0; x < W; x++) { const s = sum[x]!; a[o + x] = s * part; sum[x] = s + b[u + x]! - b[v + x]!; } }
	}
	return F;
}
export const copyOf = (F: Field): Field => ({ ...F, a: F.a.slice() });

/** What `paint` covers, as a grid from 0 to 1. */
export function mask(w: number, h: number, q: number, paint: (c: CanvasRenderingContext2D) => void): Field {
	const F = field(w, h, q), t = newCanvas(F.W, F.H), c = t.getContext('2d', { willReadFrequently: true })!;
	c.scale(q, q); c.fillStyle = '#000'; c.strokeStyle = '#000'; paint(c);
	const d = c.getImageData(0, 0, F.W, F.H).data;
	for (let i = 0; i < F.a.length; i++) F.a[i] = d[i * 4 + 3]! / 255;
	return F;
}

/** Where the light comes from: up and to the left, a little in front. */
const LX = -0.46, LY = -0.6, LZ = 0.655;

/** The light on a sheet as greys: the middle one changes nothing, darker ones shade and lighter ones shine (with "hard-light"). */
export function shading(F: Field, depth = 1): HTMLCanvasElement {
	const { W, H, a } = F, t = newCanvas(W, H), c = t.getContext('2d')!, im = c.createImageData(W, H), d = im.data, s = F.q * 0.5 * depth;
	for (let y = 0; y < H; y++) {
		const o = y * W, u = y ? o - W : o, b = y < H - 1 ? o + W : o;
		for (let x = 0; x < W; x++) {
			const l = x ? x - 1 : x, r = x < W - 1 ? x + 1 : x, gx = (a[o + r]! - a[o + l]!) * s, gy = (a[b + x]! - a[u + x]!) * s;
			const v = (-gx * LX - gy * LY + LZ) / (LZ * Math.sqrt(1 + gx * gx + gy * gy)), g = v <= 0 ? 0 : Math.min(235, v * 127.5), i = (o + x) * 4;
			d[i] = d[i + 1] = d[i + 2] = g; d[i + 3] = 255;
		}
	}
	c.putImageData(im, 0, 0);
	return t;
}

export interface Matter {
	/** How strong and how small the bright spot is. */
	shine?: number; gloss?: number;
	/** Colour of the shine; its own colour for metal, white for wax and enamel. */
	glint?: string;
	/** Light that reaches the shaded side, 0 to 1. */
	fill?: number;
	/** How dark hollows get, and how wide the shade in them is. */
	hollow?: number; hollowR?: number;
	/** Light from the room, mirrored: 0 for a dull thing, 1 for polished metal. */
	mirror?: number;
	depth?: number;
}
/** Lights a solid thing. `see` is how much of each point is there, `tint` its colour. */
export function solid(F: Field, see: Field | null, tint: string | ((i: number, x: number, y: number) => readonly [number, number, number]), m: Matter = {}): HTMLCanvasElement {
	const { W, H, a, q } = F, t = newCanvas(W, H), c = t.getContext('2d')!, im = c.createImageData(W, H), d = im.data, s = q * 0.5 * (m.depth ?? 1);
	const shine = m.shine ?? 0.5, gloss = m.gloss ?? 30, fill = m.fill ?? 0.35, G = rgb(m.glint ?? '#ffffff'), hollow = m.hollow ?? 0, mirror = m.mirror ?? 0, one = typeof tint === 'string' ? rgb(tint) : null;
	const soft = hollow ? soften(copyOf(F), m.hollowR ?? 4) : null;
	// Half way between the light and the eye, which looks straight down.
	const hl = Math.hypot(LX, LY, LZ + 1), hx = LX / hl, hy = LY / hl, hz = (LZ + 1) / hl;
	for (let y = 0; y < H; y++) {
		const o = y * W, u = y ? o - W : o, b = y < H - 1 ? o + W : o;
		for (let x = 0; x < W; x++) {
			const i = o + x, al = see ? see.a[i]! : 1;
			if (al <= 0) continue;
			const l = x ? x - 1 : x, r = x < W - 1 ? x + 1 : x, gx = (a[o + r]! - a[o + l]!) * s, gy = (a[b + x]! - a[u + x]!) * s, n = 1 / Math.sqrt(1 + gx * gx + gy * gy);
			const nx = -gx * n, ny = -gy * n, nz = n, dif = Math.max(0, nx * LX + ny * LY + nz * LZ), sp = Math.pow(Math.max(0, nx * hx + ny * hy + nz * hz), gloss) * shine;
			let lum = fill + (1 - fill) * (dif / LZ);
			if (soft) lum *= Math.max(0.25, 1 - Math.max(0, soft.a[i]! - a[i]!) * hollow);
			// A window above and a dark floor below, as polished things show them.
			if (mirror) { const up = -ny * 1.6 - nx * 0.7, band = Math.sin(up * 4.2 + 0.7) * 0.5 + 0.5; lum *= 1 - mirror * 0.55 + mirror * 1.1 * band; }
			const col = one ?? (tint as (i: number, x: number, y: number) => readonly [number, number, number])(i, x / q, y / q), j = i * 4;
			d[j] = Math.min(255, col[0] * lum + G[0] * sp); d[j + 1] = Math.min(255, col[1] * lum + G[1] * sp); d[j + 2] = Math.min(255, col[2] * lum + G[2] * sp); d[j + 3] = al * 255;
		}
	}
	c.putImageData(im, 0, 0);
	return t;
}

export interface Folds { v?: number[]; h?: number[]; a?: number }
/** The shape of a sheet of paper that has been carried, folded and flattened again. */
export function paperShape(F: Field, w: number, h: number, r: Rng, o: { folds?: Folds; crumple?: number; wave?: number; tooth?: number }) {
	const wave = o.wave ?? 1, size = Math.max(w, h);
	if (wave) { hills(F, r, size * 0.42, 5.2 * wave); hills(F, r, 92, 1.5 * wave); hills(F, r, 34, 0.32 * wave); }
	if (o.folds) {
		const A = o.folds.a ?? 1; let up = r() < 0.5 ? 1 : -1;
		const put = (v: boolean, t: number) => {
			const at = t * (v ? w : h), sway = between(r, -1.4, 1.4), R = between(r, 11, 17), amp = 3.1 * A * up;
			if (v) ridge(F, at + sway, -4, at - sway, h + 4, amp, R, between(r, -0.8, 0.8), false); else ridge(F, -4, at + sway, w + 4, at - sway, amp, R, between(r, -0.8, 0.8), false);
			// A second, wider bend: folded paper never lies flat again.
			if (v) ridge(F, at, -4, at, h + 4, amp * 1.1, 60, 0, false); else ridge(F, -4, at, w + 4, at, amp * 1.1, 60, 0, false);
			up = -up;
		};
		for (const t of o.folds.v ?? []) put(true, t);
		for (const t of o.folds.h ?? []) put(false, t);
	}
	// Creases run into each other: a scatter of corners, each joined to a few of its neighbours.
	const cr = o.crumple ?? 0;
	if (cr) {
		const gap = 74 / Math.sqrt(0.35 + cr * 0.65), nx = Math.max(2, Math.round(w / gap)), ny = Math.max(2, Math.round(h / gap)), pt = Array.from({ length: (nx + 1) * (ny + 1) }, (_, i) => [((i % (nx + 1)) + between(r, -0.42, 0.42)) * (w / nx), (Math.floor(i / (nx + 1)) + between(r, -0.42, 0.42)) * (h / ny)] as const);
		const join = (i: number, j: number, p: number) => { const A = pt[i], B = pt[j]; if (!A || !B || r() > p * (0.45 + cr * 0.5)) return; const R = between(r, 6, 24), dx = B[0] - A[0], dy = B[1] - A[1], e = 0.12; ridge(F, A[0] - dx * e, A[1] - dy * e, B[0] + dx * e, B[1] + dy * e, between(r, 0.35, 1) * (r() < 0.5 ? 1 : -1) * Math.min(3, R * 0.2) * Math.min(1, 0.5 + cr * 0.6), R, between(r, -4, 4)); };
		for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { const i = y * (nx + 1) + x; if (x < nx) join(i, i + 1, 0.8); if (y < ny) join(i, i + nx + 1, 0.8); if (x < nx && y < ny) { if (r() < 0.5) join(i, i + nx + 2, 0.9); else join(i + 1, i + nx + 1, 0.9); } }
	}
	const tooth = o.tooth ?? 1;
	if (tooth) { hills(F, r, 5.5, 0.085 * tooth); hills(F, r, 2.3, 0.062 * tooth, 1.5); }
}
