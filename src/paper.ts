/** Paper, edges, folds, stains, wax and small ornaments, all drawn by code. */
import { letters, type Ctx } from './text';
import { keep, printOf } from './keep';
import { field, hills, mask, paperShape, ridge, shading, soften, solid, type Field, type Folds } from './relief';
import { between, rng, type Rng } from './rng';

export type Pt = [number, number];
let home: Document | null = null;
/** The document whose fonts and canvases are used. In Obsidian that is the main window, also for pop-outs. */
export const setHome = (doc: Document) => { home = doc; };
export function newCanvas(w: number, h: number): HTMLCanvasElement {
	if (!home) throw new Error('No document yet');
	const c = home.createElement('canvas');
	c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
	return c;
}

export function rgb(hex: string): [number, number, number] {
	const n = parseInt(hex.slice(1), 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgba = (hex: string, a: number) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
export const mix = (a: string, b: string, t: number) => {
	const x = rgb(a), y = rgb(b);
	return '#' + x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('');
};

/** Smooth noise along a line, -1 to 1, repeating after `n` steps. */
function noise1(r: Rng, n: number) {
	const v = Array.from({ length: n }, () => r() * 2 - 1);
	return (t: number) => {
		const i = Math.floor(t), f = t - i, s = f * f * (3 - 2 * f);
		const a = v[((i % n) + n) % n]!, b = v[(((i + 1) % n) + n) % n]!;
		return a + (b - a) * s;
	};
}

export interface EdgeOpt { amp?: number; fine?: number; bites?: number; bite?: number; sides?: [number, number, number, number] }
/** A closed outline round a w by h sheet with an uneven edge. `sides` scales top, right, bottom, left. */
export function edge(w: number, h: number, r: Rng, o: EdgeOpt = {}): Pt[] {
	const amp = o.amp ?? 2, fine = o.fine ?? 0.6, sides = o.sides ?? [1, 1, 1, 1];
	const per = 2 * (w + h), step = 2.2, n = Math.ceil(per / step);
	const big = noise1(r, Math.ceil(per / 46) + 1), mid = noise1(r, Math.ceil(per / 13) + 1), tiny = noise1(r, n + 1);
	const bites = Array.from({ length: o.bites ?? 0 }, () => ({ at: r() * per, w: between(r, 6, 26), d: between(r, 0.4, 1) * (o.bite ?? 10) }));
	const inset = (d: number, i: number, k: number) => {
		let q = (1 + big(d / 46)) * 0.5 * amp + (1 + mid(d / 13)) * 0.35 * amp * 0.6 + (1 + tiny(i)) * 0.5 * fine;
		for (const b of bites) { const g = Math.abs(d - b.at); if (g < b.w) q += b.d * (1 - (g / b.w) ** 2); }
		return q * k;
	};
	// Each side runs between the two sides beside it, so corners meet cleanly however deep the tears are.
	const lens = [w, h, w, h], start = [0, w, w + h, 2 * w + h];
	const side = (s: number) => { const c = Math.max(2, Math.ceil(lens[s]! / step)); return Array.from({ length: c + 1 }, (_, i) => { const al = (i / c) * lens[s]!; return [al, inset(start[s]! + al, Math.floor((start[s]! + al) / step), sides[s]!)] as Pt; }); };
	const all = [0, 1, 2, 3].map(side), pts: Pt[] = [];
	all.forEach((ps, s) => {
		const len = lens[s]!, before = all[(s + 3) % 4]!, after = all[(s + 1) % 4]!, lo = before[before.length - 1]![1], hi = len - after[0]![1];
		for (const [al, q] of ps) {
			const u = lo + (al / len) * (hi - lo);
			pts.push(s === 0 ? [u, q] : s === 1 ? [w - q, u] : s === 2 ? [w - u, h - q] : [q, h - u]);
		}
	});
	return pts;
}

export function path(pts: Pt[], ox = 0, oy = 0): Path2D {
	const p = new Path2D();
	pts.forEach(([x, y], i) => (i ? p.lineTo(ox + x, oy + y) : p.moveTo(ox + x, oy + y)));
	p.closePath();
	return p;
}
export function box(x: number, y: number, w: number, h: number, rad = 0): Path2D {
	const p = new Path2D(), r = Math.min(rad, w / 2, h / 2);
	p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r); p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
	p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); p.closePath();
	return p;
}

/** A soft cloud of one colour with random alpha, `nx` by `ny` cells, to be stretched over a sheet. */
function cloud(r: Rng, nx: number, ny: number, color: string, a: number, bias = 0): HTMLCanvasElement {
	const c = newCanvas(nx, ny), g = c.getContext('2d')!;
	const im = g.createImageData(c.width, c.height), [R, G, B] = rgb(color);
	for (let i = 0; i < im.data.length; i += 4) { im.data[i] = R; im.data[i + 1] = G; im.data[i + 2] = B; im.data[i + 3] = Math.max(0, Math.min(1, r() - bias)) * a * 255; }
	g.putImageData(im, 0, 0);
	return c;
}

function grain(r: Rng, dark: string, light: string, a: number): HTMLCanvasElement {
	const n = 190, c = newCanvas(n, n), g = c.getContext('2d')!;
	const im = g.createImageData(n, n), D = rgb(dark), L = rgb(light);
	for (let i = 0; i < im.data.length; i += 4) { const v = r() * 2 - 1, k = v < 0 ? D : L; im.data[i] = k[0]; im.data[i + 1] = k[1]; im.data[i + 2] = k[2]; im.data[i + 3] = Math.abs(v) ** 1.6 * a * 255; }
	g.putImageData(im, 0, 0);
	return c;
}

let flat = false;
/** With `on`, sheets are drawn without their drop shadow, ready to print and cut out. */
export const setFlat = (on: boolean) => { flat = on; };
export const isFlat = () => flat;

export interface Sheet {
	base: string; dark: string; light?: string; mottle?: number; grain?: number; fibres?: number; vignette?: number; edgeDark?: number; edgeColor?: string;
	folds?: Folds; rings?: number; spots?: number; shadow?: number;
	/** How crumpled it is, from 0 to about 1; how much it waves; how rough it feels; how thick its edge looks; and marks left by water. */
	crumple?: number; wave?: number; tooth?: number; thick?: number; stains?: number;
	/** How far the left side bends down into the spine of a book. */
	spine?: number;
}

let waiting: (() => void) | null = null;
/** Puts the light and shade of the last sheet over what is drawn on it. Called before anything that lies on top of the paper. */
export function settle() { const go = waiting; waiting = null; go?.(); }

/** A soft shadow under a thing: a tight one where it touches, a wide one from the room. */
export function shade(c: Ctx, p: Path2D, size: number, fill = '#000000') {
	if (flat) return;
	// Canvas shadows ignore the scale of the context, so work it out here.
	const T = c.getTransform(), k = Math.hypot(T.a, T.b);
	for (const [a, blur, down] of [[0.3, 1.25, 0.55], [0.42, 0.36, 0.16]] as const) { c.save(); c.shadowColor = `rgba(0,0,0,${a})`; c.shadowBlur = size * blur * k; c.shadowOffsetX = size * down * 0.35 * k; c.shadowOffsetY = size * down * k; c.fillStyle = fill; c.fill(p); c.restore(); }
}

export function sheet(c: Ctx, p: Path2D, x: number, y: number, w: number, h: number, seed: string, o: Sheet) {
	settle();
	const r = rng(seed + ':sheet'), T = c.getTransform(), k = Math.hypot(T.a, T.b), q = Math.min(1.6, k, Math.sqrt(3e6 / (w * h))), light = o.light ?? '#ffffff', V = o.vignette ?? 1;
	if (o.shadow !== 0) shade(c, p, o.shadow ?? 9, o.base);
	const whole = mask(w, h, q, (g) => { g.translate(-x, -y); g.fill(p); }), same = `${w} ${h} ${k} ${printOf(whole.a)} ${JSON.stringify(o)}`;
	c.save(); c.clip(p);
	c.fillStyle = o.base; c.fillRect(x - 4, y - 4, w + 8, h + 8);
	c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
	c.drawImage(keep(`age ${same}`, [r], () => age(w, h, k, r, p, x, y, o)), x, y, w, h);
	const gr = c.createPattern(keep(`grain ${o.dark} ${light} ${o.grain}`, [r], () => grain(r, o.dark, light, 0.26 * (o.grain ?? 1))), 'repeat');
	if (gr) { gr.setTransform(new DOMMatrix([0.7, 0, 0, 0.7, 0, 0])); c.fillStyle = gr; c.fillRect(x, y, w, h); }
	const nf = Math.round(((w * h) / 5200) * (o.fibres ?? 1));
	c.lineCap = 'round';
	for (let i = 0; i < nf; i++) {
		const fx = x + r() * w, fy = y + r() * h, a = r() * Math.PI, l = between(r, 3, 15);
		c.strokeStyle = rgba(r() < 0.6 ? o.dark : light, between(r, 0.06, 0.24)); c.lineWidth = between(r, 0.25, 0.7);
		c.beginPath(); c.moveTo(fx, fy); c.quadraticCurveTo(fx + Math.cos(a) * l * 0.5 + between(r, -3, 3), fy + Math.sin(a) * l * 0.5 + between(r, -3, 3), fx + Math.cos(a) * l, fy + Math.sin(a) * l); c.stroke();
	}
	for (let i = 0; i < (o.spots ?? 0) * 3; i++) {
		const sx = x + r() * w, sy = y + r() * h, R = r() < 0.3 ? between(r, 2, 5.5) : between(r, 0.6, 1.8), a = between(r, 0.18, 0.42), g = c.createRadialGradient(sx, sy, 0, sx, sy, R);
		g.addColorStop(0, rgba(o.dark, a)); g.addColorStop(0.6, rgba(o.dark, a * 0.6)); g.addColorStop(1, rgba(o.dark, 0)); c.fillStyle = g; c.fillRect(sx - R, sy - R, R * 2, R * 2);
	}
	for (let i = 0; i < (o.rings ?? 0); i++) ring(c, x + w * (r() < 0.5 ? between(r, 0.02, 0.3) : between(r, 0.7, 0.98)), y + h * between(r, 0.12, 0.92), between(r, 34, 46), o.dark, r);
	if (o.edgeDark) { c.strokeStyle = o.edgeColor ?? o.dark; c.lineJoin = 'round'; for (const [lw, a] of [[13, 0.1], [9, 0.14], [6, 0.22], [3.6, 0.34], [1.8, 0.6]] as const) { c.globalAlpha = a * o.edgeDark * V; c.lineWidth = lw; c.stroke(p); } c.globalAlpha = 1; }
	c.restore();

	const s2 = rng(seed + ':shape'), lit = keep(`lit ${same}`, [s2], () => {
		const F = field(w, h, q), edgeOf = soften(whole, 0.9), thick = (o.thick ?? 1) * 1.15;
		paperShape(F, w, h, s2, { ...(o.folds ? { folds: o.folds } : {}), crumple: o.crumple ?? 0, wave: o.wave ?? 1, tooth: o.tooth ?? 1 });
		if (o.spine) for (let j = 0; j < F.H; j++) for (let i = 0; i < Math.min(F.W, 130 * q); i++) { const n = j * F.W + i; F.a[n] = F.a[n]! - 21 * o.spine * Math.exp(-(i / q) / 26); }
		for (let i = 0; i < F.a.length; i++) F.a[i] = F.a[i]! + edgeOf.a[i]! * thick;
		return shading(F);
	});
	const on = (u: number, v: number) => (whole.a[Math.min(whole.H - 1, Math.max(0, Math.round((v - y) * q))) * whole.W + Math.min(whole.W - 1, Math.max(0, Math.round((u - x) * q)))] ?? 0) > 0.6;
	waiting = () => {
		c.save(); c.setTransform(T); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
		// Along a fold the surface, and the ink on it, has rubbed off.
		for (const [v, list] of [[true, o.folds?.v], [false, o.folds?.h]] as const) for (const t of list ?? []) {
			const len = v ? h : w, at = (v ? x : y) + t * (v ? w : h); c.lineCap = 'round';
			for (let d = 0; d < len; d += between(s2, 1.2, 5)) { const j = between(s2, -0.7, 0.7), l = between(s2, 0.6, 3.4); const a = between(s2, 0.12, 0.62) * (o.folds?.a ?? 1), lw = between(s2, 0.3, 1.1), [x0, y0, x1, y1] = v ? [at + j, y + d, at + j * 0.6, y + d + l] : [x + d, at + j, x + d + l, at + j * 0.6]; if (d + l > len || !on(x0, y0) || !on(x1, y1)) continue; c.strokeStyle = rgba(light, a); c.lineWidth = lw; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } // a clip round all of them takes seconds on a long sheet
		}
		c.clip(p); c.globalCompositeOperation = 'hard-light'; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(lit, x, y, w, h);
		c.restore();
	};
}

/** What the years did to its colour: clouds, darker edges, dirt along the folds, and tide lines left by water. */
function age(w: number, h: number, k: number, r: Rng, p: Path2D, x: number, y: number, o: Sheet): HTMLCanvasElement {
	const q = Math.min(1, k, Math.sqrt(1.5e6 / (w * h))), m = o.mottle ?? 1, V = o.vignette ?? 1, F = field(w, h, q), G = field(w, h, q), D = rgb(o.dark), E = rgb(o.edgeColor ?? o.dark), L = rgb(o.light ?? '#ffffff');
	hills(F, r, 170, 0.62); hills(F, r, 58, 0.42); hills(F, r, 21, 0.26); hills(F, r, 7.5, 0.2); hills(G, r, 44, 1); hills(G, r, 13, 0.5);
	const near = soften(mask(w, h, q, (g) => { g.translate(-x, -y); g.fill(p); }), 24), rim = soften(mask(w, h, q, (g) => { g.translate(-x, -y); g.fill(p); }), 5);
	const wet = Array.from({ length: o.stains ?? 0 }, () => { const s = Math.floor(r() * 4), t = r(), R = between(r, 46, 120); return { x: s === 0 ? 0 : s === 1 ? w : t * w, y: s === 2 ? 0 : s === 3 ? h : t * h, R, a: between(r, 0.6, 1), k: between(r, 0.22, 0.4) }; });
	const t = newCanvas(F.W, F.H), c = t.getContext('2d')!, im = c.createImageData(F.W, F.H), d = im.data;
	const lines = [...(o.folds?.v ?? []).map((v) => [1, v * w] as const), ...(o.folds?.h ?? []).map((v) => [0, v * h] as const)], fa = o.folds?.a ?? 1;
	for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) {
		const n = j * F.W + i, v = F.a[n]!, g = G.a[n]!, u = i / q, z = j / q;
		let a = Math.max(0, v * 0.62 + 0.1) * m;
		for (const [vert, at] of lines) { const e = Math.abs((vert ? u : z) - at); if (e < 26) a += 0.17 * fa * Math.exp(-e / 6) * (0.75 + g); }
		for (const s of wet) {
			const e = Math.hypot(u - s.x, z - s.y) / s.R + g * s.k + v * 0.2;
			if (e < 1) a += (0.075 + 0.4 * Math.exp((e - 1) * 16) + 0.1 * Math.exp((e - 1) * 4)) * s.a; else if (e < 1.02) a += 0.475 * s.a * (1 - (e - 1) * 50);
		}
		a = Math.min(0.86, a);
		// Handled and faded edges: a wide soft band and a narrow one.
		const b = Math.min(0.9, (Math.max(0, 1.9 - near.a[n]! * 1.9) * 0.3 * (0.8 + g * 0.8) + Math.max(0, 1.7 - rim.a[n]! * 1.7) * 0.26 * (0.75 + v)) * V);
		const all = 1 - (1 - a) * (1 - Math.max(0, b)), hi = Math.max(0, -v * 0.55 - 0.06) * m, f = all > 0 ? Math.max(0, b) / (a + Math.max(0, b) + 1e-4) : 0, o4 = n * 4;
		if (hi > all) { d[o4] = L[0]; d[o4 + 1] = L[1]; d[o4 + 2] = L[2]; d[o4 + 3] = (hi - all) * 255; } else { d[o4] = D[0] + (E[0] - D[0]) * f; d[o4 + 1] = D[1] + (E[1] - D[1]) * f; d[o4 + 2] = D[2] + (E[2] - D[2]) * f; d[o4 + 3] = (all - hi) * 255; }
	}
	c.putImageData(im, 0, 0);
	return t;
}

/** The ring a wet mug leaves. */
export function ring(c: Ctx, x: number, y: number, R: number, color: string, r: Rng) {
	const start = r() * 6.28;
	for (let i = 0; i < 5; i++) {
		c.strokeStyle = rgba(color, between(r, 0.08, 0.2)); c.lineWidth = between(r, 0.8, 3.6);
		c.beginPath(); c.ellipse(x + between(r, -1.2, 1.2), y + between(r, -1.2, 1.2), R + between(r, -1.5, 1.5), R + between(r, -1.5, 1.5), 0, start + between(r, -0.4, 0.4), start + between(r, 4.4, 6.2)); c.stroke();
	}
}

/** Splashes: a few big drops and many small ones. They dry from the edge, so the rim is darkest. */
export function splat(c: Ctx, x: number, y: number, R: number, color: string, r: Rng, a = 0.85) {
	c.save(); const p: Path2D[] = [], drop = (px: number, py: number, q: number, long: number, t: number) => { const d = new Path2D(), n = noise1(r, 7), m = 26; for (let i = 0; i <= m; i++) { const u = (i / m) * 6.2832, s = q * (1 + n((i / m) * 7) * (q > R * 0.5 ? 0.24 : 0.12)), X = Math.cos(u) * s * long, Y = Math.sin(u) * s, A = px + X * Math.cos(t) - Y * Math.sin(t), B = py + X * Math.sin(t) + Y * Math.cos(t); if (i) d.lineTo(A, B); else d.moveTo(A, B); } d.closePath(); p.push(d); };
	drop(x, y, R, 1.05, r() * 6.28);
	for (let i = 0; i < 7; i++) { const t = r() * 6.28, d = R * between(r, 0.82, 1.12); drop(x + Math.cos(t) * d, y + Math.sin(t) * d, R * between(r, 0.1, 0.3), between(r, 1.2, 2.2), t); }
	for (let i = 0; i < 34; i++) { const t = r() * 6.28, d = R * (1.1 + Math.pow(r(), 1.6) * 3), q = R * between(r, 0.015, 0.12) * Math.max(0.3, 1.4 - d / (R * 4)); drop(x + Math.cos(t) * d, y + Math.sin(t) * d, q, between(r, 1, 2.4), t); }
	// Thin in the middle and dark at the rim, all drops as one.
	const S = R * 8.6, T = c.getTransform(), q = Math.min(4, Math.max(1, Math.hypot(T.a, T.b))), all = (g: Ctx) => { g.translate(S / 2 - x, S / 2 - y); for (const d of p) g.fill(d); }, see = mask(S, S, q, all), near = soften(mask(S, S, q, all), R * 0.05), far = soften(mask(S, S, q, all), R * 0.17), tone = field(S, S, q); hills(tone, r, R * 0.5, 0.5); hills(tone, r, R * 0.12, 0.25);
	const cv = newCanvas(see.W, see.H), g = cv.getContext('2d')!, im = g.createImageData(see.W, see.H), A = rgb(color), K = rgb(mix(color, '#000000', 0.62));
	for (let i = 0; i < see.a.length; i++) { const v = see.a[i]!; if (!v) continue; const rim = Math.min(1, Math.max(0, (1 - near.a[i]!) * 1.15 + (1 - far.a[i]!) * 0.35 + tone.a[i]! * 0.22)), o = i * 4; im.data[o] = A[0] + (K[0] - A[0]) * rim; im.data[o + 1] = A[1] + (K[1] - A[1]) * rim; im.data[o + 2] = A[2] + (K[2] - A[2]) * rim; im.data[o + 3] = 255 * v * a * Math.min(1, 0.84 + rim * 0.22); }
	g.putImageData(im, 0, 0); c.imageSmoothingQuality = 'high'; c.drawImage(cv, x - S / 2, y - S / 2, S, S);
	c.restore();
}

export function blob(c: Ctx, x: number, y: number, R: number, r: Rng, rough = 0.12, n = 40) {
	const f = noise1(r, 9), g = noise1(r, 17);
	c.beginPath();
	for (let i = 0; i <= n; i++) { const t = i / n, q = R * (1 + f(t * 9) * rough + g(t * 17) * rough * 0.35), a = t * Math.PI * 2; if (i) c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else c.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
	c.closePath();
}

/** Emblems drawn in a -1 to 1 square. */
export const EMBLEMS: Record<string, (p: Path2D) => void> = {
	star: (p) => poly(p, Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 0.4 : 0.95; return [Math.cos(a) * q, Math.sin(a) * q]; })),
	crown: (p) => { poly(p, [[-0.85, 0.35], [-0.95, -0.5], [-0.45, -0.02], [0, -0.8], [0.45, -0.02], [0.95, -0.5], [0.85, 0.35]]); poly(p, [[-0.85, 0.47], [0.85, 0.47], [0.85, 0.72], [-0.85, 0.72]]); for (const [x, y] of [[-0.95, -0.6], [0, -0.9], [0.95, -0.6]] as Pt[]) dot(p, x, y, 0.12); },
	skull: (p) => {
		p.moveTo(-0.72, -0.12); p.bezierCurveTo(-0.8, -1.12, 0.8, -1.12, 0.72, -0.12); p.bezierCurveTo(0.72, 0.18, 0.5, 0.26, 0.44, 0.38); p.lineTo(0.42, 0.8); p.lineTo(-0.42, 0.8); p.lineTo(-0.44, 0.38); p.bezierCurveTo(-0.5, 0.26, -0.72, 0.18, -0.72, -0.12); p.closePath();
		hole(p, -0.32, -0.12, 0.2); hole(p, 0.32, -0.12, 0.2); poly(p, [[0, 0.12], [-0.1, 0.34], [0.1, 0.34]].reverse());
		for (const x of [-0.2, 0, 0.2]) poly(p, [[x - 0.02, 0.52], [x - 0.02, 0.8], [x + 0.02, 0.8], [x + 0.02, 0.52]]);
	},
	key: (p) => { dot(p, 0, -0.55, 0.38); hole(p, 0, -0.55, 0.19); poly(p, [[-0.09, -0.2], [0.09, -0.2], [0.09, 0.92], [-0.09, 0.92]]); poly(p, [[0.09, 0.45], [0.42, 0.45], [0.42, 0.6], [0.09, 0.6]]); poly(p, [[0.09, 0.72], [0.34, 0.72], [0.34, 0.88], [0.09, 0.88]]); },
	moon: (p) => { p.arc(0, 0, 0.88, 0.9, 5.4); p.arc(0.42, -0.1, 0.72, 4.75, 1.35, true); p.closePath(); },
	flame: (p) => { p.moveTo(0, 0.92); p.bezierCurveTo(-0.95, 0.8, -0.72, -0.05, -0.3, -0.35); p.bezierCurveTo(-0.3, 0, -0.1, 0.02, -0.08, -0.12); p.bezierCurveTo(-0.05, -0.5, 0.02, -0.75, 0.22, -0.98); p.bezierCurveTo(0.2, -0.5, 0.75, -0.2, 0.7, 0.3); p.bezierCurveTo(0.66, 0.72, 0.4, 0.9, 0, 0.92); p.closePath(); },
	sword: (p) => { poly(p, [[0, -1], [0.11, -0.8], [0.11, 0.36], [-0.11, 0.36], [-0.11, -0.8]]); poly(p, [[-0.48, 0.36], [0.48, 0.36], [0.48, 0.5], [-0.48, 0.5]]); poly(p, [[-0.07, 0.5], [0.07, 0.5], [0.07, 0.82], [-0.07, 0.82]]); dot(p, 0, 0.9, 0.12); },
	eye: (p) => { p.moveTo(-0.98, 0); p.quadraticCurveTo(0, -1, 0.98, 0); p.quadraticCurveTo(0, 1, -0.98, 0); p.closePath(); hole(p, 0, 0, 0.38); dot(p, 0, 0, 0.2); },
	tree: (p) => { dot(p, 0, -0.45, 0.48); dot(p, -0.42, -0.12, 0.38); dot(p, 0.42, -0.12, 0.38); poly(p, [[-0.1, 0], [0.1, 0], [0.16, 0.75], [0.4, 0.92], [-0.4, 0.92], [-0.16, 0.75]]); },
	anchor: (p) => { dot(p, 0, -0.76, 0.2); hole(p, 0, -0.76, 0.1); poly(p, [[-0.08, -0.6], [0.08, -0.6], [0.08, 0.8], [-0.08, 0.8]]); poly(p, [[-0.42, -0.42], [0.42, -0.42], [0.42, -0.28], [-0.42, -0.28]]); p.moveTo(-0.86, 0.12); p.quadraticCurveTo(-0.7, 0.94, 0, 0.96); p.quadraticCurveTo(0.7, 0.94, 0.86, 0.12); p.lineTo(0.62, 0.32); p.quadraticCurveTo(0.5, 0.74, 0, 0.76); p.quadraticCurveTo(-0.5, 0.74, -0.62, 0.32); p.closePath(); },
};
function poly(p: Path2D, pts: readonly (readonly number[])[]) { pts.forEach((q, i) => (i ? p.lineTo(q[0]!, q[1]!) : p.moveTo(q[0]!, q[1]!))); p.closePath(); }
function dot(p: Path2D, x: number, y: number, r: number) { p.moveTo(x + r, y); p.arc(x, y, r, 0, Math.PI * 2); p.closePath(); }
function hole(p: Path2D, x: number, y: number, r: number) { p.moveTo(x + r, y); p.arc(x, y, r, 0, Math.PI * 2, true); p.closePath(); }

/** Fills an emblem by name, or the first letters of the name when no emblem has it. */
export function emblem(c: Ctx, name: string, x: number, y: number, R: number, color: string, letterFont = 'HM Fell SC') {
	const id = name.toLowerCase().trim().replace(/^(yes|true)$/, 'star'), f = Object.hasOwn(EMBLEMS, id) ? EMBLEMS[id] : undefined;
	c.save(); c.translate(x, y); c.fillStyle = color;
	if (f) { c.scale(R, R); const p = new Path2D(); f(p); c.fill(p); }
	else {
		const t = name.trim().slice(0, 2).toUpperCase() || '\u2726';
		c.font = `400 ${R * (t.length > 1 ? 1.35 : 1.9)}px "${letterFont}", Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(t, 0, R * (t.length > 1 ? 0.46 : 0.62));
	}
	c.restore();
}

export const WAX: Record<string, string> = { red: '#9c1b1b', blue: '#22407c', green: '#23603a', black: '#2a2527', gold: '#b3862a', purple: '#5b2a72', white: '#cfc6b4' };

/** A blob of wax with a seal pressed into it. */
export function wax(c: Ctx, x: number, y: number, R: number, color: string, mark: string, r: Rng) {
	settle();
	const T = c.getTransform(), k = Math.hypot(T.a, T.b), S = R * 2.9, q = Math.min(5, Math.max(2, k * 1.1)), m = S / 2;
	const f = noise1(r, 7), g = noise1(r, 16), dent = noise1(r, 5), rim = (t: number) => R * (1.1 + f(t * 7) * 0.13 + g(t * 16) * 0.035), px = between(r, -0.05, 0.05) * R, py = between(r, -0.04, 0.04) * R, press = R * 0.8;
	const outer = new Path2D(); for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * 6.2832, d = rim(t); if (i) outer.lineTo(m + Math.cos(a) * d, m + Math.sin(a) * d); else outer.moveTo(m + Math.cos(a) * d, m + Math.sin(a) * d); } outer.closePath();
	const pic = keep(`wax ${R} ${q} ${color} ${mark} ${px} ${py}`, [r], () => {
		const see = mask(S, S, q, (t) => t.fill(outer)), F = field(S, S, q), cut = soften(mask(S, S, q, (t) => { emblem(t, mark, m + px, m + py, R * 0.46, '#000'); t.lineWidth = R * 0.045; t.beginPath(); t.arc(m + px, m + py, R * 0.68, 0, 6.29); t.stroke(); }), R * 0.016);
		hills(F, r, R * 0.55, R * 0.05); hills(F, r, R * 0.16, R * 0.012);
		for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) {
			const n = j * F.W + i; if (!see.a[n]) continue;
			const u = i / q - m, v = j / q - m, a = Math.atan2(v, u) / 6.2832 + (v < 0 ? 1 : 0), d = Math.hypot(u, v), e = Math.min(1, d / rim(a)), pd = Math.hypot(u - px, v - py) / press;
			// The rim is a roll of wax pushed out by the seal; inside it the wax is flat, with the picture standing up.
			let z = Math.sqrt(Math.max(0, 1 - Math.pow(e, 5))) * R * (0.36 + dent(a * 5) * 0.035);
			const sink = pd < 0.93 ? 1 : pd < 1.07 ? 0.5 - 0.5 * Math.sin(((pd - 1) / 0.07) * 1.5708) : 0;
			z = z * (1 - sink) + (R * 0.2 + cut.a[n]! * R * 0.085) * sink; F.a[n] = F.a[n]! * (1 - sink * 0.75) + z;
		}
		soften(F, R * 0.012);
		const A = rgb(mix(color, '#000000', 0.1)), B = rgb(mix(color, '#ff9a70', 0.14)); return solid(F, see, (n) => { const t = Math.max(0, Math.min(1, F.a[n]! / (R * 0.4))); return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]; }, { shine: 0.62, gloss: 26, fill: 0.34, hollow: 0.55 / (R * 0.06), hollowR: R * 0.1, depth: 1.15 });
	});
	c.save(); c.translate(x - m, y - m); if (!flat) shade(c, outer, R * 0.2, mix(color, '#000000', 0.5)); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(pic, 0, 0, S, S); c.restore();
}

/** An iron nail or a brass pin, seen from above. */
export function nail(c: Ctx, x: number, y: number, R: number, color = '#5d5851') {
	settle();
	const S = R * 2.6, m = S / 2, q = Math.min(8, Math.max(4, Math.hypot(c.getTransform().a, c.getTransform().b) * 2)), F = field(S, S, q), r = rng('nail' + x), round = new Path2D(); round.arc(m, m, R, 0, 6.29);
	hills(F, r, R * 0.7, R * 0.16); hills(F, r, R * 0.25, R * 0.04);
	for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) { const e = Math.min(1, Math.hypot(i / q - m, j / q - m) / R); F.a[j * F.W + i] = F.a[j * F.W + i]! + Math.sqrt(1 - e * e * 0.98) * R * 0.62; }
	const pic = solid(F, mask(S, S, q, (t) => t.fill(round)), color, { shine: 0.75, gloss: 18, fill: 0.22, glint: '#fff4e0' });
	c.save(); c.translate(x - m, y - m); shade(c, round, R * 0.8); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(pic, 0, 0, S, S); c.restore();
}

/** Lines, dots and a diamond: a printer's rule. */
export function flourish(c: Ctx, x: number, y: number, w: number, color: string, lw = 1) {
	c.save(); c.strokeStyle = color; c.fillStyle = color; c.lineWidth = lw; const m = x + w / 2, d = 4.4 * Math.sqrt(lw);
	c.beginPath(); c.moveTo(x, y); c.lineTo(m - d * 3, y); c.moveTo(m + d * 3, y); c.lineTo(x + w, y); c.stroke();
	c.beginPath(); c.moveTo(m, y - d); c.lineTo(m + d, y); c.lineTo(m, y + d); c.lineTo(m - d, y); c.closePath(); c.fill();
	for (const s of [-1, 1]) { c.beginPath(); c.arc(m + s * d * 2.05, y, d * 0.32, 0, 6.29); c.fill(); }
	c.restore();
}

export function corner(c: Ctx, x: number, y: number, s: number, fx: number, fy: number, color: string) {
	c.save(); c.translate(x, y); c.scale(fx * s, fy * s); c.strokeStyle = color; c.fillStyle = color; c.lineWidth = 0.055; c.lineCap = 'round';
	c.beginPath(); c.moveTo(0, 1); c.bezierCurveTo(0, 0.4, 0.4, 0, 1, 0); c.moveTo(0.1, 0.1); c.bezierCurveTo(0.5, 0.1, 0.62, 0.42, 0.42, 0.52); c.bezierCurveTo(0.28, 0.58, 0.22, 0.4, 0.34, 0.36);
	c.moveTo(0.1, 0.1); c.bezierCurveTo(0.1, 0.5, 0.42, 0.62, 0.52, 0.42); c.moveTo(0, 0.72); c.bezierCurveTo(0.14, 0.72, 0.2, 0.62, 0.14, 0.54); c.moveTo(0.72, 0); c.bezierCurveTo(0.72, 0.14, 0.62, 0.2, 0.54, 0.14); c.stroke();
	c.beginPath(); c.arc(0.1, 0.1, 0.08, 0, 6.29); c.fill(); c.restore();
}

/** An old rubber stamp, worn in places. */
export function stamp(c: Ctx, text: string, x: number, y: number, size: number, rot: number, color: string, r: Rng, family = 'HM Gothic') {
	const k = Math.min(4, c.getTransform().a), pad = size * 0.32;
	c.save(); c.font = `400 ${size}px "${family}", Impact, sans-serif`; const tr = size * 0.06, ls = letters(text), w = ls.reduce((a, ch) => a + c.measureText(ch).width + tr, -tr), up = Math.max(0, c.measureText(text).actualBoundingBoxAscent - size * 0.76); c.restore();
	const W = w + pad * 2 + 8, H = size * 1.24 + 8 + up, t = newCanvas(W * k, H * k), g = t.getContext('2d')!;
	g.scale(k, k); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = size * 0.085; g.stroke(box(5, 5, W - 10, H - 10, size * 0.1));
	g.lineWidth = size * 0.03; g.stroke(box(5 + size * 0.11, 5 + size * 0.11, W - 10 - size * 0.22, H - 10 - size * 0.22, size * 0.05));
	g.font = `400 ${size}px "${family}", Impact, sans-serif`; let at = pad + 4; for (const ch of ls) { g.fillText(ch, at, (H + up) / 2 + size * 0.36); at += g.measureText(ch).width + tr; }
	g.globalCompositeOperation = 'destination-out'; g.imageSmoothingEnabled = true;
	g.drawImage(cloud(r, Math.max(4, Math.round(W / 20)), Math.max(3, Math.round(H / 20)), '#000000', 0.75, 0.35), 0, 0, W, H); g.drawImage(cloud(r, Math.round(W / 2), Math.round(H / 2), '#000000', 0.85, 0.35), 0, 0, W, H);
	c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = 0.86; c.globalCompositeOperation = 'multiply'; c.drawImage(t, -W / 2, -H / 2, W, H); c.restore();
}

export type Pic = HTMLCanvasElement | HTMLImageElement | ImageBitmap;
/** A picture cropped to w by h and turned to one ink on paper. `dots` prints it like an old newspaper. */
export function duotone(img: Pic, w: number, h: number, k: number, dark: string, light: string, dots = 0): HTMLCanvasElement {
	const W = Math.round(w * k), H = Math.round(h * k), t = newCanvas(W, H), g = t.getContext('2d')!;
	const s = Math.max(W / img.width, H / img.height), iw = img.width * s, ih = img.height * s;
	g.imageSmoothingQuality = 'high'; g.drawImage(img, (W - iw) / 2, (H - ih) * 0.3, iw, ih);
	const d = g.getImageData(0, 0, W, H), a = d.data, D = rgb(dark), L = rgb(light), lum = new Float32Array(W * H);
	let lo = 1, hi = 0;
	for (let i = 0; i < lum.length; i++) { const o = i * 4, al = a[o + 3]! / 255, v = ((a[o]! * 0.3 + a[o + 1]! * 0.59 + a[o + 2]! * 0.11) / 255) * al + (1 - al); lum[i] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
	const span = Math.max(0.2, hi - lo), cell = dots * k, cos = Math.SQRT1_2;
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const i = y * W + x, o = i * 4; let v = (lum[i]! - lo) / span;
		if (dots) { const u = ((x + y) * cos) / cell, q = ((x - y) * cos) / cell, z = (Math.cos(u * 6.2832) + Math.cos(q * 6.2832)) / 4 + 0.5; v = Math.max(0, Math.min(1, (v * 1.12 + 0.04 - z) * cell * 0.8 + 0.5)); }
		else v = Math.pow(v, 0.9);
		a[o] = D[0] + (L[0] - D[0]) * v; a[o + 1] = D[1] + (L[1] - D[1]) * v; a[o + 2] = D[2] + (L[2] - D[2]) * v; a[o + 3] = 255;
	}
	g.putImageData(d, 0, 0);
	return t;
}

/** A picture cut in lines, as on old banknotes and posters: the darker it is, the thicker the lines, and they bend round the shapes. */
export function engraved(img: Pic, w: number, h: number, k: number, dark: string, light: string): HTMLCanvasElement {
	const q = Math.min(4, Math.max(2.4, k)), t = duotone(img, w, h, q, '#000000', '#ffffff'), g = t.getContext('2d')!, W = t.width, H = t.height, d = g.getImageData(0, 0, W, H), a = d.data, D = rgb(dark), L = rgb(light);
	const S: Field = { W, H, q, a: new Float32Array(W * H) }, V = S.a.slice(); for (let i = 0; i < V.length; i++) V[i] = S.a[i] = a[i * 4]! / 255;
	soften(S, 3.2); const pitch = 2.5 * q, wide = 0.95;
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const i = y * W + x, soft = S.a[i]!, v = Math.max(0, Math.min(1, (V[i]! - 0.5) * 1.12 + 0.5)), bend = soft * 7.5 * q;
		const saw = (u: number) => Math.abs((((u / pitch) % 1) + 1) % 1 - 0.5) * 2, one = saw(y * 0.94 + x * 0.22 - bend), two = saw(y * 0.5 - x * 0.86 + bend * 0.7);
		// One set of lines for the light parts, a second across it in the shadows.
		const need = 1 - v, e = (pitch * wide) / 2; let ink = Math.max(0, Math.min(1, (need * 1.18 - 0.08 - one) * e + 0.5)); if (need > 0.52) ink = Math.max(ink, Math.min(1, Math.max(0, ((need - 0.52) * 1.7 - two) * e + 0.5)));
		const o = i * 4; a[o] = L[0] + (D[0] - L[0]) * ink; a[o + 1] = L[1] + (D[1] - L[1]) * ink; a[o + 2] = L[2] + (D[2] - L[2]) * ink; a[o + 3] = 255;
	}
	g.putImageData(d, 0, 0);
	return t;
}

/** Stands in for a portrait when the note gives no picture: a hooded figure, lit from one side. */
export const hooded = (w: number, h: number) => keep(`hooded ${w} ${h}`, [], () => stranger(w, h));
function stranger(w: number, h: number): HTMLCanvasElement {
	const Q = 200, hh = (Q * h) / w, q = Math.min(3, w / Q), F = field(Q, hh, q), r = rng('hooded'), t = newCanvas(w, h), c = t.getContext('2d')!;
	const X = (x: number) => Q / 2 + x * Q * 0.46, Y = (y: number) => hh + 3 + y * Q * 0.46;
	const cloak = new Path2D(); cloak.moveTo(X(-1.02), Y(0.1)); cloak.bezierCurveTo(X(-0.98), Y(-0.6), X(-0.72), Y(-0.86), X(-0.46), Y(-1.0)); cloak.bezierCurveTo(X(-0.62), Y(-1.62), X(-0.34), Y(-2.06), X(0.04), Y(-2.14)); cloak.bezierCurveTo(X(0.4), Y(-2.04), X(0.6), Y(-1.58), X(0.46), Y(-1.0)); cloak.bezierCurveTo(X(0.7), Y(-0.84), X(0.98), Y(-0.6), X(1.02), Y(0.1)); cloak.closePath();
	const gap = new Path2D(); gap.moveTo(X(0.01), Y(-1.86)); gap.bezierCurveTo(X(-0.36), Y(-1.76), X(-0.4), Y(-1.28), X(-0.24), Y(-0.94)); gap.bezierCurveTo(X(-0.1), Y(-0.78), X(0.12), Y(-0.78), X(0.25), Y(-0.94)); gap.bezierCurveTo(X(0.4), Y(-1.28), X(0.35), Y(-1.76), X(0.01), Y(-1.86)); gap.closePath();
	const see = mask(Q, hh, q, (g) => g.fill(cloak)), open = mask(Q, hh, q, (g) => g.fill(gap)), round = soften(mask(Q, hh, q, (g) => g.fill(cloak)), 15), deep = soften(mask(Q, hh, q, (g) => g.fill(gap)), 3.4);
	for (let i = 0; i < F.a.length; i++) F.a[i] = Math.sqrt(Math.max(0, round.a[i]!)) * 46 - deep.a[i]! * 13;
	// Folds of the cloth: from the clasp outwards, and round the hood.
	for (let i = 0; i < 17; i++) { const s = i % 2 ? 1 : -1, x = s * between(r, 0.05, 0.95); ridge(F, X(x * 0.3), Y(-0.82 + Math.abs(x) * 0.08), X(x * 1.12), Y(0.16), between(r, 2.2, 5) * (i % 3 ? 1 : -1), between(r, 3, 8), s * between(r, 4, 16)); }
	for (const s of [-1, 1]) for (let i = 0; i < 4; i++) ridge(F, X(s * (0.02 + i * 0.05)), Y(-2.1 + i * 0.03), X(s * (0.34 + i * 0.05)), Y(-0.98), 2.2 * (i % 2 ? -1 : 1), 3.6, -s * (24 + i * 4));
	hills(F, r, 26, 2.2); hills(F, r, 3, 0.12); soften(F, 0.5);
	const sky = c.createRadialGradient(w * 0.42, h * 0.36, w * 0.08, w / 2, h * 0.5, w * 0.86); sky.addColorStop(0, '#fbfbfb'); sky.addColorStop(0.55, '#d2d2d2'); sky.addColorStop(1, '#8d8d8d'); c.fillStyle = sky; c.fillRect(0, 0, w, h);
	c.imageSmoothingQuality = 'high'; c.drawImage(solid(F, see, '#5c5c5c', { shine: 0.1, gloss: 8, fill: 0.16, hollow: 0.05, hollowR: 9 }), 0, 0, w, h);
	// Inside the hood: dark at the top, and the lower half of a face that catches a little light.
	const A = field(Q, hh, q), face = new Path2D(); face.moveTo(X(-0.2), Y(-1.42)); face.bezierCurveTo(X(-0.22), Y(-1.12), X(-0.13), Y(-0.92), X(0.01), Y(-0.86)); face.bezierCurveTo(X(0.15), Y(-0.92), X(0.23), Y(-1.12), X(0.21), Y(-1.42)); face.closePath();
	const fm = soften(mask(Q, hh, q, (g) => g.fill(face)), 2.4), bump = (x: number, y: number, rx: number, ry: number, z: number) => { for (let j = Math.max(0, Math.floor((Y(y) - ry * 3) * q)); j < Math.min(A.H, (Y(y) + ry * 3) * q); j++) for (let i = Math.max(0, Math.floor((X(x) - rx * 3) * q)); i < Math.min(A.W, (X(x) + rx * 3) * q); i++) { const u = (i / q - X(x)) / rx, v = (j / q - Y(y)) / ry; A.a[j * A.W + i] = A.a[j * A.W + i]! + z * Math.exp(-(u * u + v * v)); } };
	for (let i = 0; i < A.a.length; i++) A.a[i] = Math.sqrt(Math.max(0, fm.a[i]!)) * 17;
	bump(0.005, -1.3, 3.2, 13, 6); bump(0.005, -1.235, 5, 3.4, 3.4); bump(0.005, -1.115, 8, 2, 2.4); bump(0.005, -1.092, 9.5, 0.8, -2.2); bump(0.005, -1.062, 6.6, 2, 2.2); bump(0.005, -0.955, 6.5, 4.6, 3.6); bump(-0.12, -1.27, 6, 8, 2.6); bump(0.13, -1.27, 6, 8, 2.6);
	const lit = solid(A, fm, '#c4c4c4', { shine: 0.06, fill: 0.12, hollow: 0.12, hollowR: 3 }), g2 = newCanvas(w, h), s = g2.getContext('2d')!; s.drawImage(lit, 0, 0, w, h);
	s.globalCompositeOperation = 'source-atop'; const dk = s.createLinearGradient(0, (Y(-1.46) / hh) * h, 0, (Y(-1.12) / hh) * h); dk.addColorStop(0, 'rgba(6,6,6,1)'); dk.addColorStop(0.45, 'rgba(6,6,6,0.82)'); dk.addColorStop(1, 'rgba(6,6,6,0.12)'); s.fillStyle = dk; s.fillRect(0, 0, w, h);
	const inn = newCanvas(w, h), n = inn.getContext('2d')!; n.drawImage(solid(field(Q, hh, q), open, '#0a0a0a', { shine: 0 }), 0, 0, w, h); n.globalCompositeOperation = 'source-atop'; n.drawImage(g2, 0, 0); c.drawImage(inn, 0, 0);
	// The clasp.
	const R = Q * 0.05, clasp = field(R * 2.4, R * 2.4, q * 2), cm = mask(R * 2.4, R * 2.4, q * 2, (g) => { g.beginPath(); g.arc(R * 1.2, R * 1.2, R, 0, 6.29); g.fill(); });
	for (let j = 0; j < clasp.H; j++) for (let i = 0; i < clasp.W; i++) { const d = Math.hypot(i / clasp.q - R * 1.2, j / clasp.q - R * 1.2) / R; clasp.a[j * clasp.W + i] = (d < 0.62 ? 0.5 + 0.35 * Math.sqrt(1 - (d / 0.62) ** 2) : 0.62 * Math.sqrt(Math.max(0, 1 - ((d - 0.82) / 0.2) ** 2))) * R; }
	const sc = w / Q; c.drawImage(solid(clasp, cm, '#b9b9b9', { shine: 0.8, gloss: 24, fill: 0.2 }), (X(0.01) - R * 1.2) * sc, (Y(-0.72) - R * 1.2) * sc, R * 2.4 * sc, R * 2.4 * sc);
	return t;
}
