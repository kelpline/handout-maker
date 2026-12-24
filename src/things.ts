/** Solid things that lie on a sheet or hold it: wire, gold leaf, ribbon, carved stone, wood, and the shells of machines. */
import { keep, printOf } from './keep';
import { blob, box, edge, emblem, mix, newCanvas, path, rgb, rgba, settle, shade, sheet } from './paper';
import { copyOf, field, hills, mask, ridge, soften, solid, type Field, type Matter } from './relief';
import { between, rng } from './rng';
import type { Ctx } from './text';

/** Pixels to a unit where `c` draws now. */
export const scaleOf = (c: Ctx) => { const T = c.getTransform(); return Math.hypot(T.a, T.b); };
const lay = (c: Ctx, pic: HTMLCanvasElement, x: number, y: number, w: number, h: number) => { c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(pic, x, y, w, h); c.restore(); };
const root = (v: number) => Math.sqrt(Math.max(0, v));
type Tint = readonly [number, number, number];
const blend = (a: Tint, b: Tint, t: number): Tint => { const u = t < 0 ? 0 : t > 1 ? 1 : t; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; };

/** Bent wire along a path given in the box `w` by `h` at `x`, `y`: a paper clip, a pin, string when it is dull. */
export function wire(c: Ctx, p: Path2D, x: number, y: number, w: number, h: number, thick: number, color = '#a9b0b5', o: Matter = {}) {
	settle();
	const q = Math.min(8, Math.max(3, scaleOf(c) * 1.6)), draw = (g: Ctx) => { g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = thick; g.stroke(p); }, see = mask(w, h, q, draw), F = soften(mask(w, h, q, draw), thick * 0.3);
	for (let i = 0; i < F.a.length; i++) F.a[i] = root(F.a[i]!) * thick * 0.75;
	c.save(); c.translate(x, y); const k = scaleOf(c); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = thick * 1.1 * k; c.shadowOffsetX = thick * 0.4 * k; c.shadowOffsetY = thick * 0.75 * k; c.strokeStyle = color; draw(c); c.restore();
	lay(c, solid(F, see, color, { shine: 0.9, gloss: 20, fill: 0.28, mirror: 0.45, ...o }), x, y, w, h);
}

/** Gold leaf (or another metal) pressed on wherever `paint` draws, inside the box at `x`, `y`. It keeps the folds of the paper under it. */
export function foil(c: Ctx, x: number, y: number, w: number, h: number, seed: string, paint: (g: Ctx) => void, color = '#d3a23f') {
	const q = Math.min(4, Math.max(1.5, scaleOf(c) * 1.2)), see = mask(w, h, q, paint), r = rng(seed + ':foil');
	lay(c, keep(`foil ${w} ${h} ${q} ${color} ${printOf(see.a)}`, [r], () => {
	const F = soften(copyOf(see), 0.45); for (let i = 0; i < F.a.length; i++) F.a[i] = F.a[i]! * 0.75;
	hills(F, r, 46, 7); hills(F, r, 13, 1.1); hills(F, r, 3, 0.1);
	const A = rgb(mix(color, '#5b3208', 0.32)), B = rgb(mix(color, '#fff3b8', 0.42)), worn = field(w, h, q); hills(worn, r, 9, 1); hills(worn, r, 2.6, 0.8);
	for (let i = 0; i < see.a.length; i++) if (worn.a[i]! > 0.62) see.a[i] = see.a[i]! * Math.max(0.25, 1 - (worn.a[i]! - 0.62) * 5);
	return solid(F, see, (i) => blend(A, B, 0.5 + worn.a[i]! * 0.25), { shine: 0.5, gloss: 10, fill: 0.5, mirror: 0.75, glint: '#fff6d0' });
	}), x, y, w, h);
}

/** A length of silk with a notched end, hanging from `x`, `y`. */
export function ribbon(c: Ctx, x: number, y: number, w: number, len: number, rot: number, color: string, seed: string) {
	settle();
	const S = w * 1.5, H = len + 6, q = Math.min(5, Math.max(2, scaleOf(c) * 1.2)), m = S / 2, r = rng(seed + ':silk' + rot), sway = between(r, -3, 3), p = new Path2D();
	p.moveTo(m - w / 2, 0); p.bezierCurveTo(m - w / 2 + sway, len * 0.35, m - w / 2 - sway, len * 0.7, m - w / 2, len); p.lineTo(m, len - w * 0.5); p.lineTo(m + w / 2, len); p.bezierCurveTo(m + w / 2 - sway, len * 0.7, m + w / 2 + sway, len * 0.35, m + w / 2, 0); p.closePath();
	const F = field(S, H, q); hills(F, r, w * 1.1, w * 0.55, 0.6); for (let i = 0; i < 3; i++) { const u = between(r, 0.2, 0.8) * S; ridge(F, u, -4, between(r, 0.2, 0.8) * S, H, between(r, 0.8, 1.7) * (i % 2 ? 1 : -1), w * 0.16, between(r, -3, 3), false); }
	for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) F.a[j * F.W + i] = F.a[j * F.W + i]! + (Math.sin((i / q) * 5.2) + Math.sin((j / q) * 5.2)) * 0.035;
	c.save(); c.translate(x, y); c.rotate(rot); c.translate(-m, 0); shade(c, p, w * 0.32, color); lay(c, solid(F, mask(S, H, q, (g) => g.fill(p)), color, { shine: 0.3, gloss: 7, fill: 0.34, glint: mix(color, '#ffffff', 0.6), depth: 0.9 }), 0, 0, S, H); c.restore();
}

export interface Rock { base: string; dark: string; light: string; moss?: boolean; cracks?: number; depth?: number }
/** A slab of rock in the shape of `p`, with everything `cut` draws carved into it. */
export function slab(c: Ctx, p: Path2D, x: number, y: number, w: number, h: number, seed: string, o: Rock, cut: (g: Ctx) => void) {
	settle();
	const q = Math.min(2.4, Math.max(1.2, scaleOf(c) * 1.1)), r = rng(seed + ':rock'), see = mask(w, h, q, (g) => { g.translate(-x, -y); g.fill(p); });
	const bare = keep(`rock ${q} ${JSON.stringify(o)} ${printOf(see.a)}`, [r], () => {
	const F = field(w, h, q), rim = soften(copyOf(see), 5.5), wide = soften(copyOf(see), 17); hills(F, r, 150, 11); hills(F, r, 54, 4.6); hills(F, r, 19, 2.1); hills(F, r, 7, 0.85); hills(F, r, 2.9, 0.42);
	const pits = field(w, h, q); hills(pits, r, 6.5, 1); hills(pits, r, 15, 0.6);
	const tone = field(w, h, q); hills(tone, r, 90, 0.7); hills(tone, r, 26, 0.45); hills(tone, r, 6, 0.35); hills(tone, r, 1.7, 0.4);
	for (let i = 0; i < F.a.length; i++) F.a[i] = F.a[i]! + root(rim.a[i]! * 2 - 0.86) * 9 + root(wide.a[i]!) * 7 - Math.max(0, pits.a[i]! - 0.55) * 7;
	const line = field(w, h, q);
	for (let i = 0; i < (o.cracks ?? 3); i++) {
		let u = r() < 0.5 ? 0 : w, v = r() * h, a = u ? Math.PI + between(r, -0.7, 0.7) : between(r, -0.7, 0.7); const n = Math.round(between(r, 9, 20));
		for (let s = 0; s < n; s++) { a += between(r, -0.65, 0.65); const l = between(r, 6, 20), u1 = u + Math.cos(a) * l, v1 = v + Math.sin(a) * l, deep = 1 - s / (n + 3); ridge(F, u, v, u1, v1, -4.6 * deep, 1.1, 0, true); ridge(F, u, v, u1, v1, -2.2 * deep, 5, 0, true); ridge(line, u, v, u1, v1, 1.5 * deep, 0.7, 0, true); if (r() < 0.16) { const b = a + between(r, 0.6, 1.1) * (r() < 0.5 ? 1 : -1), L = between(r, 12, 40); ridge(F, u1, v1, u1 + Math.cos(b) * L, v1 + Math.sin(b) * L, -2.6 * deep, 1, between(r, -3, 3)); ridge(line, u1, v1, u1 + Math.cos(b) * L, v1 + Math.sin(b) * L, 0.8 * deep, 0.7, 0, true); } u = u1; v = v1; }
	}
	const grow = field(w, h, q); if (o.moss) { hills(grow, r, 48, 1); hills(grow, r, 16, 0.6); hills(grow, r, 5, 0.5); hills(grow, r, 2, 0.4); }
	return { rock: F, line, tone, wide, grow };
	}, (t) => t.rock.a.length * 5), F = copyOf(bare.rock), { line, tone, wide, grow } = bare;
	// Cut with a chisel: steep sides, a rounded bottom, a lip that has crumbled a little.
	const D = o.depth ?? 1, paint = (g: Ctx) => { g.translate(-x, -y); cut(g); }, edge = mask(w, h, q, paint), bed = soften(copyOf(edge), 2.1); soften(edge, 0.75);
	for (let i = 0; i < F.a.length; i++) F.a[i] = F.a[i]! - (edge.a[i]! * 3.4 + bed.a[i]! * 2.9) * D;
	const B = rgb(o.base), K = rgb(o.dark), L = rgb(o.light), G1 = rgb('#4d6a2c'), G2 = rgb('#8ba34a');
	const green = new Float32Array(o.moss ? F.a.length : 0);
	if (o.moss) for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) { const n = j * F.W + i, low = j / F.H, near = 1 - wide.a[n]!; const g = Math.max(0, Math.min(1, (grow.a[n]! * 0.9 + near * 2.5 * (0.35 + low * 0.9) + bed.a[n]! * 0.12 - 0.86) * 3)); green[n] = g; F.a[n] = F.a[n]! + g * (1.5 + grow.a[n]! * 3.2); }
	const pic = solid(F, see, (n) => { const t = tone.a[n]!; let q3 = t > 0 ? blend(B, L, t * 0.62) : blend(B, K, -t * 0.75); q3 = blend(q3, K, edge.a[n]! * 0.72 + Math.min(0.75, line.a[n]! * 0.6)); if (green.length && green[n]!) q3 = blend(q3, blend(G1, G2, 0.5 + grow.a[n]! * 0.9), green[n] * 0.88); return q3; }, { shine: 0.1, gloss: 9, fill: 0.3, hollow: 0.16, hollowR: 6, depth: 0.92 });
	shade(c, p, 13, o.dark); c.save(); c.clip(p); c.fillStyle = o.base; c.fillRect(x, y, w, h); c.restore(); lay(c, pic, x, y, w, h);
}

/** Turns a field on its side. */
const turn = (F: Field): Field => { const T: Field = { W: F.H, H: F.W, q: F.q, a: new Float32Array(F.a.length) }; for (let y = 0; y < F.H; y++) for (let x = 0; x < F.W; x++) T.a[x * F.H + y] = F.a[y * F.W + x]!; return T; };
/** One length of planed wood with its grain along it. `cutA` and `cutB` slant its ends, for the corners of a frame. */
export function plank(c: Ctx, x: number, y: number, w: number, h: number, seed: string, o: { base?: string; dark?: string; light?: string; round?: number; miter?: boolean; side?: 'a' | 'b' } = {}) {
	const tall = h > w, long = tall ? h : w, wide = tall ? w : h, q = Math.min(3, Math.max(1.5, scaleOf(c) * 1.1)), r = rng(seed), pic = keep(`plank ${w} ${h} ${q} ${JSON.stringify(o)}`, [r], () => {
	const F = field(long, wide, q), g = field(long, wide, q), t = field(long, wide, q), base = o.base ?? '#7b4f29', B = rgb(base), K = rgb(o.dark ?? '#2f1a0a'), L = rgb(o.light ?? '#b98349');
	hills(t, r, 26, 1, 7); hills(t, r, 9, 0.4, 9); hills(g, r, 1.5, 1, 26); hills(g, r, 3.2, 0.7, 16);
	const lines = new Float32Array(F.a.length), knots = Array.from({ length: Math.round(long / 260 + r() * 0.9) }, () => [r() * long, between(r, 0.25, 0.75) * wide, between(r, 2.4, 5)] as const);
	for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) {
		const n = j * F.W + i, u = i / q, v = j / q; let s = v * 0.3 + t.a[n]! * 3.6; for (const [a, b, z] of knots) { const d = Math.hypot((u - a) / 3.2, v - b); s += Math.exp(-(d * d) / (z * z * 2)) * 7; }
		const ring = 0.5 + 0.5 * Math.sin(s * 3.4); lines[n] = ring * 0.62 + g.a[n]! * 0.55; const e = Math.min(v, wide - v) / (o.round ?? 5); F.a[n] = -ring * 0.22 + g.a[n]! * 0.32 + (e < 1 ? root(1 - (1 - e) ** 2) : 1) * (o.round ?? 5) * 0.8;
	}
	const shape = tall ? turn(F) : F, at = (i: number) => (tall ? (i % shape.W) * F.W + Math.floor(i / shape.W) : i); return solid(shape, null, (i) => { const s = lines[at(i)]!; return s > 0.45 ? blend(B, L, (s - 0.45) * 0.85) : blend(B, K, (0.45 - s) * 1.05); }, { shine: 0.2, gloss: 14, fill: 0.36, hollow: 0.35, hollowR: 2 });
	});
	c.save(); if (o.miter) { const b = o.side === 'b', s = wide; c.beginPath(); if (tall) { c.moveTo(x + (b ? w : 0), y); c.lineTo(x + (b ? 0 : w), y + s); c.lineTo(x + (b ? 0 : w), y + h - s); c.lineTo(x + (b ? w : 0), y + h); } else { c.moveTo(x, y + (b ? h : 0)); c.lineTo(x + s, y + (b ? 0 : h)); c.lineTo(x + w - s, y + (b ? 0 : h)); c.lineTo(x + w, y + (b ? h : 0)); } c.closePath(); c.clip(); }
	lay(c, pic, x, y, w, h); c.restore();
}
/** A wooden frame `F` units wide round a box. */
export function frame(c: Ctx, x: number, y: number, w: number, h: number, F: number, seed: string, o: { base?: string; dark?: string; light?: string } = {}) {
	settle(); shade(c, box(x, y, w, h, 3), 11, '#2f1a0a'); c.save(); c.fillStyle = '#2f1a0a'; c.fill(box(x, y, w, h, 3)); c.clip(box(x, y, w, h, 3));
	plank(c, x, y, w, F, seed + 't', { ...o, miter: true, side: 'a' }); plank(c, x, y + h - F, w, F, seed + 'b', { ...o, miter: true, side: 'b' }); plank(c, x, y, F, h, seed + 'l', { ...o, miter: true, side: 'a' }); plank(c, x + w - F, y, F, h, seed + 'r', { ...o, miter: true, side: 'b' });
	c.strokeStyle = 'rgba(20,9,2,0.6)'; c.lineWidth = 0.8; c.beginPath(); for (const [a, b, s, t] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]] as const) { c.moveTo(a, b); c.lineTo(a + F * s, b + F * t); } c.stroke(); c.restore();
}
/** The shade a frame throws on what lies in it: deepest along the top and the left. */
export function sunk(c: Ctx, x: number, y: number, w: number, h: number, size: number, a = 0.6, rad = 0) {
	const k = scaleOf(c), hole = box(x, y, w, h, rad); c.save(); c.clip(hole); const p = new Path2D(); p.rect(x - 60, y - 60, w + 120, h + 120); p.addPath(hole); c.shadowColor = `rgba(0,0,0,${a})`; c.shadowBlur = size * k; c.shadowOffsetX = size * 0.3 * k; c.shadowOffsetY = size * 0.42 * k; c.fillStyle = '#000'; c.fill(p, 'evenodd'); c.restore();
}

export interface Shell { base: string; round?: number; brushed?: boolean; screws?: number; inset?: number; worn?: number; matter?: Matter }
/** The body of a machine: moulded plastic or brushed metal, with a hole for its screen and screws in its corners. */
export function shell(c: Ctx, x: number, y: number, w: number, h: number, rad: number, hole: { x: number; y: number; w: number; h: number; rad: number } | null, seed: string, o: Shell) {
	settle();
	const q = Math.min(2.6, Math.max(1.4, scaleOf(c) * 1.1)), r = rng(seed + ':shell'), pic = keep(`shell ${w} ${h} ${rad} ${q} ${JSON.stringify([hole, hole && hole.x - x, hole && hole.y - y, o])}`, [r], () => {
	const out = box(0, 0, w, h, rad), R = o.round ?? 5, see = mask(w, h, q, (g) => { g.fill(out); if (hole) { g.globalCompositeOperation = 'destination-out'; g.fill(box(hole.x - x, hole.y - y, hole.w, hole.h, hole.rad)); } });
	const F = soften(mask(w, h, q, (g) => { g.fill(out); if (hole) { g.globalCompositeOperation = 'destination-out'; g.fill(box(hole.x - x, hole.y - y, hole.w, hole.h, hole.rad)); } }), R * 0.55), t = field(w, h, q);
	for (let i = 0; i < F.a.length; i++) F.a[i] = root(F.a[i]! * 1.7 - 0.62) * R;
	hills(t, r, 80, 0.8); hills(t, r, 12, 0.35); if (o.brushed) { hills(F, r, 0.9, 0.16, 60); hills(t, r, 1, 0.5, 70); } else { hills(F, r, 1.5, 0.11); hills(F, r, 3, 0.1); }
	const wear = o.worn ?? 0, sc = field(w, h, q); if (wear) { hills(sc, r, 30, 1); hills(sc, r, 7, 0.8); hills(sc, r, 2.2, 0.5); for (let i = 0; i < 26 * wear; i++) { const u = r() * w, v = r() * h, a = r() * 6.28, l = between(r, 8, 60); ridge(F, u, v, u + Math.cos(a) * l, v + Math.sin(a) * l, -0.35, 0.35, between(r, -4, 4)); } }
	if (o.screws) for (const [u, v] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) { const s = o.screws, e = (o.inset ?? 14), a = r() * 3.14, X = u > 0 ? e : w - e, Y = v > 0 ? e : h - e; for (let j = Math.max(0, Math.floor((Y - s * 1.6) * q)); j < Math.min(F.H, (Y + s * 1.6) * q); j++) for (let i = Math.max(0, Math.floor((X - s * 1.6) * q)); i < Math.min(F.W, (X + s * 1.6) * q); i++) { const dx = i / q - X, dy = j / q - Y, d = Math.hypot(dx, dy) / s; if (d > 1.35) continue; const n = j * F.W + i, slot = Math.min(Math.abs(dx * Math.cos(a) + dy * Math.sin(a)), Math.abs(-dx * Math.sin(a) + dy * Math.cos(a))); F.a[n] = R - (d > 1 ? 1.4 * (1 - (d - 1) / 0.35) : 0) + (d <= 1 ? root(1 - d * d) * s * 0.34 - (slot < s * 0.15 && d < 0.72 ? s * 0.3 : 0) : 0); } }
	const B = rgb(o.base), L = rgb(mix(o.base, '#ffffff', 0.3)), K = rgb(mix(o.base, '#000000', 0.42)), bare = rgb('#b9b6ad'); return solid(F, see, (i) => { const v = t.a[i]!, a = v > 0 ? blend(B, L, v * 0.5) : blend(B, K, -v * 0.6); if (!wear) return a; const e = sc.a[i]! * 0.8 + (R - F.a[i]!) * 0.16 - 0.92 + wear * 0.35; return e > 0 ? blend(a, bare, Math.min(0.85, e * 3)) : a; }, { shine: o.brushed ? 0.5 : 0.34, gloss: o.brushed ? 12 : 26, fill: 0.34, mirror: o.brushed ? 0.35 : 0.1, hollow: 0.35, hollowR: 2.2, ...o.matter });
	});
	const place = box(x, y, w, h, rad); shade(c, place, 12, '#000000'); lay(c, pic, x, y, w, h);
}

/** Draws in chalk: `paint` as it is, rubbed through by the grain of the board, with a little dust round it. */
export function chalk(c: Ctx, x: number, y: number, w: number, h: number, seed: string, paint: (g: Ctx) => void) {
	const k = Math.min(4, scaleOf(c)), t = newCanvas(w * k, h * k), g = t.getContext('2d')!, r = rng(seed + ':chalk'); g.save(); g.scale(k, k); g.translate(-x, -y); paint(g); g.restore();
	const q = Math.min(1.8, k), n = keep(`chalk ${w} ${h} ${q}`, [r], () => { const F = field(w, h, q); hills(F, r, 1.7, 1, 1.7); hills(F, r, 4.4, 0.8); hills(F, r, 30, 0.55); const v = newCanvas(F.W, F.H), e = v.getContext('2d')!, im = e.createImageData(F.W, F.H); for (let i = 0; i < F.a.length; i++) im.data[i * 4 + 3] = Math.max(0, Math.min(1, F.a[i]! * 1.15 + 0.02)) * 225; e.putImageData(im, 0, 0); return v; });
	g.globalCompositeOperation = 'destination-out'; g.imageSmoothingEnabled = true; g.drawImage(n, 0, 0, t.width, t.height);
	const s = newCanvas(w / 5, h / 5), z = s.getContext('2d')!; z.imageSmoothingQuality = 'high'; z.drawImage(t, 0, 0, s.width, s.height); c.save(); c.globalAlpha *= 0.32; lay(c, s, x + 0.8, y + 1, w, h); c.restore(); lay(c, t, x, y, w, h);
}

/** The light that a window throws on glass, and the dust and thumb marks on it. */
export function glass(c: Ctx, x: number, y: number, w: number, h: number, rad: number, seed: string, a = 1) {
	const r = rng(seed + ':glass'), k = scaleOf(c); c.save(); c.clip(box(x, y, w, h, rad)); c.globalCompositeOperation = 'screen';
	const g = c.createLinearGradient(x, y, x + w * 0.55, y + h * 0.75); g.addColorStop(0, `rgba(255,255,255,${0.17 * a})`); g.addColorStop(0.5, `rgba(255,255,255,${0.05 * a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w * 0.62, y); c.bezierCurveTo(x + w * 0.5, y + h * 0.4, x + w * 0.26, y + h * 0.7, x, y + h * 0.86); c.closePath(); c.fill();
	c.shadowColor = `rgba(255,255,255,${0.3 * a})`; c.shadowBlur = 5 * k; c.strokeStyle = `rgba(255,255,255,${0.16 * a})`; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x + 7, y + h * 0.62); c.quadraticCurveTo(x + 6, y + 6, x + w * 0.5, y + 5.5); c.stroke(); c.shadowColor = 'transparent';
	for (let i = 0; i < (w * h) / 2600; i++) { c.fillStyle = `rgba(255,255,255,${between(r, 0.02, 0.13) * a})`; c.beginPath(); c.arc(x + r() * w, y + r() * h, between(r, 0.2, 0.75), 0, 6.29); c.fill(); }
	for (let i = 0; i < 2; i++) { const u = x + between(r, 0.55, 0.95) * w, v = y + between(r, 0.5, 0.95) * h; c.save(); c.translate(u, v); c.rotate(between(r, -0.7, 0.7)); c.strokeStyle = `rgba(255,255,255,${0.035 * a})`; c.lineWidth = 0.8; for (let s = 2; s < 15; s += 1.9) { blob(c, 0, 0, s, r, 0.05); c.save(); c.scale(1, 1); c.stroke(); c.restore(); } c.restore(); }
	c.restore();
}
/** Light from a screen that falls on the shell round it. */
export function spill(c: Ctx, x: number, y: number, w: number, h: number, rad: number, color: string, size: number, a = 0.5) {
	const k = scaleOf(c), p = new Path2D(); p.rect(x - size * 2, y - size * 2, w + size * 4, h + size * 4); p.addPath(box(x, y, w, h, rad)); c.save(); c.clip(p, 'evenodd'); c.globalCompositeOperation = 'screen'; c.shadowColor = rgba(color, a); c.shadowBlur = size * k; c.fillStyle = color; c.fill(box(x, y, w, h, rad)); c.restore();
}

/** A photograph on glossy paper with a white border, curling a little. */
export function photo(c: Ctx, pic: HTMLCanvasElement, x: number, y: number, w: number, h: number, border: number, seed: string) {
	const X = x - border, Y = y - border, W = w + border * 2, B = h + border * 2, p = path(edge(W, B, rng(seed + 'p'), { amp: 0.4, fine: 0.25 }), X, Y);
	sheet(c, p, X, Y, W, B, seed + ':photo', { base: '#f3eddf', dark: '#a8956c', light: '#ffffff', mottle: 0.35, grain: 0.35, fibres: 0, vignette: 0.6, shadow: 6, wave: 1.1, tooth: 0.12, crumple: 0.12 });
	c.drawImage(pic, x, y, w, h); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); const g = c.createLinearGradient(x, y, x + w, y + h * 0.9); g.addColorStop(0, 'rgba(255,255,255,0.2)'); g.addColorStop(0.34, 'rgba(255,255,255,0.05)'); g.addColorStop(0.36, 'rgba(255,255,255,0)'); g.addColorStop(0.8, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.1)'); c.fillStyle = g; c.fillRect(x, y, w, h); c.restore(); settle();
}

/** An emblem cast in gold, standing up from what it lies on. */
export function medal(c: Ctx, name: string, x: number, y: number, R: number, seed: string) {
	const S = R * 2.7, m = S / 2, q = Math.min(5, scaleOf(c) * 1.4), draw = (g: Ctx) => emblem(g, name, m, m, R, '#000', 'HM Cinzel'), see = mask(S, S, q, draw), a = soften(mask(S, S, q, draw), R * 0.045), b = soften(mask(S, S, q, draw), R * 0.16), F = field(S, S, q);
	hills(F, rng(seed + 'm'), R * 0.7, R * 0.014); hills(F, rng(seed + 'n'), R * 0.16, R * 0.0022);
	for (let i = 0; i < F.a.length; i++) F.a[i] = F.a[i]! + Math.sqrt(Math.max(0, a.a[i]!)) * R * 0.12 + b.a[i]! * R * 0.32;
	const k = scaleOf(c); c.save(); c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = R * 0.3 * k; c.shadowOffsetX = R * 0.05 * k; c.shadowOffsetY = R * 0.12 * k; emblem(c, name, x, y, R, '#7a5418', 'HM Cinzel'); c.restore();
	c.save(); c.imageSmoothingQuality = 'high'; c.drawImage(solid(F, see, '#dba83f', { shine: 0.85, gloss: 16, fill: 0.3, mirror: 0.55, glint: '#fff4c8', hollow: 0.3 / (R * 0.03), hollowR: R * 0.08 }), x - m, y - m, S, S); c.restore();
}
