/** An old picture postcard, seen from its written side: message, address, stamp and postmark, with the picture side of a second one behind it. */
import { idOf, keep } from '../keep';
import { body, f, gaps, hand, has, ink, look, M, own, tint, up, type Handout, type Style } from '../kit';
import { emblem, EMBLEMS, isFlat, mix, newCanvas, path, rgb, rgba, shade, type Pic, type Pt } from '../paper';
import { inline } from '../parse';
import { field, hills, mask, ridge, shading, soften, solid } from '../relief';
import { between, hash, rng, type Rng } from '../rng';
import { fit, flow, font, letters, line, paintItem, put, rows, type Ctx, type Flow, type Look, type Rows } from '../text';
import { scaleOf } from '../things';

type Tone = readonly [number, number, number];
const clamp = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const blend = (a: Tone, b: Tone, t: number): Tone => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const lay = (c: Ctx, pic: HTMLCanvasElement, x: number, y: number, w: number, h: number, mode: GlobalCompositeOperation = 'source-over', q: ImageSmoothingQuality = 'high') => { c.save(); c.globalCompositeOperation = mode; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = q; c.drawImage(pic, x, y, w, h); c.restore(); };
/** Fills a canvas point by point: `ink` gives red, green and blue from 0 to 255 and how much of it there is, from 0 to 1. */
function points(W: number, H: number, ink: (n: number, i: number, j: number, out: number[]) => void): HTMLCanvasElement {
	const t = newCanvas(W, H), c = t.getContext('2d')!, im = c.createImageData(W, H), d = im.data, o = [0, 0, 0, 0];
	for (let j = 0, n = 0; j < H; j++) for (let i = 0; i < W; i++, n++) { o[3] = 0; ink(n, i, j, o); const p = n * 4; d[p] = o[0]!; d[p + 1] = o[1]!; d[p + 2] = o[2]!; d[p + 3] = o[3] * 255; }
	c.putImageData(im, 0, 0); return t;
}
/** Specks of random strength, `cell` units apart, to be stretched over a box. */
const specks = (r: Rng, w: number, h: number, cell: number, a: number, bias: number, color = '#000000') => { const [R, G, B] = rgb(color); return points(Math.max(2, Math.round(w / cell)), Math.max(2, Math.round(h / cell)), (_, __, ___, o) => { o[0] = R; o[1] = G; o[2] = B; o[3] = clamp(r() - bias) * a; }); };

/* ---------- the card ---------- */

const W = 576, HIGH = 384, COL = 250, LEFT = 24, RIGHT = 302;

/** The outline of a card whose corners have gone round and soft. */
function worn(w: number, h: number, r: Rng): Pt[] {
	const pts: Pt[] = [], j = (a: number) => between(r, -a, a);
	for (const [cx, cy, a0] of [[1, 0, -Math.PI / 2], [1, 1, 0], [0, 1, Math.PI / 2], [0, 0, Math.PI]] as const) {
		const R = between(r, 6, 11), sx = cx ? w - R : R, sy = cy ? h - R : R;
		for (let i = 0; i <= 9; i++) { const a = a0 + (i / 9) * (Math.PI / 2), q = R + j(0.55); pts.push([sx + Math.cos(a) * q, sy + Math.sin(a) * q]); }
		// Down the side to the next corner, not quite straight.
		const level = cx === cy, len = level ? w : h, n = Math.round(len / 9);
		for (let i = 2; i < n - 1; i++) { const at = (i / n) * len, off = j(0.22); pts.push(level ? [cx ? w - at : at, cy ? h - 0.25 + off : 0.25 + off] : [cx ? w - 0.25 + off : 0.25 + off, cx ? at : h - at]); }
	}
	return pts;
}

/** `fine` is how closely its surface is worked out, `age` how yellow and handled it is. */
interface Board { base: string; dark: string; tooth: number; age: number; fine: number; stain?: boolean; crease?: boolean; bow?: number; under?: () => void }
/** A piece of thick card, its top left at 0, 0. `print` draws what is on it, before light and wear go over everything. */
function board(c: Ctx, w: number, h: number, seed: string, o: Board, print: () => void): Path2D {
	const r = rng(seed + ':card'), p = path(worn(w, h, r)), k = scaleOf(c), D = rgb(o.dark), T = rgb(mix(o.dark, '#d9a656', 0.55)), rim = (u: number, v: number) => { const a = Math.min(u, w - u), b = Math.min(v, h - v); return a < 9 && b < 9 ? 9 - Math.hypot(9 - a, 9 - b) : Math.min(a, b); };
	if (o.under) o.under(); else shade(c, p, 10);
	// The thickness of the card, seen on the sides away from the light.
	c.save(); c.translate(0.75, 1.5); c.fillStyle = mix(o.base, '#2c1c0c', 0.62); c.fill(p); c.translate(-0.3, -0.65); c.fillStyle = mix(o.base, '#5a4020', 0.3); c.fill(p); c.restore();
	c.save(); c.clip(p); c.fillStyle = o.base; c.fillRect(-2, -2, w + 4, h + 4);
	const z = Math.min(0.8, Math.sqrt(4.2e5 / (w * h))), size = `${w} ${h} ${o.base} ${o.dark} ${o.tooth} ${o.age} ${o.stain} ${o.crease} ${o.bow}`;
	lay(c, keep(`card colour ${size}`, [r], () => {
		const F = field(w, h, z), G = field(w, h, z); hills(F, r, 180, 0.7); hills(F, r, 62, 0.45); hills(F, r, 22, 0.28); hills(F, r, 8, 0.22); hills(G, r, 38, 1); hills(G, r, 9, 0.6);
		const wet = { x: between(r, 0.12, 0.4) * w, y: h + 26, R: between(r, 84, 110) }; return points(F.W, F.H, (n, i, j, q) => {
			const u = i / z, v = j / z, e = rim(u, v), g = G.a[n]!, m = F.a[n]!; let a = clamp(m * 0.3 + 0.05) * o.age; const b = clamp(0.34 * Math.exp(-e / 2.2) * (1 + g) + (0.17 * Math.exp(-e / 11) * (0.8 + g * 1.2 + m) + 0.07 * Math.exp(-e / 46)) * o.age);
			if (o.stain) { const d = Math.hypot(u - wet.x, (v - wet.y) * 1.15) / wet.R + g * 0.14 + m * 0.16; if (d < 1) a += 0.05 + 0.24 * Math.exp((d - 1) * 24) + 0.07 * Math.exp((d - 1) * 6); else if (d < 1.03) a += 0.36 * (1 - (d - 1) / 0.03); }
			const all = 1 - (1 - a) * (1 - b), t = all > 0 ? b / (a + b + 1e-4) : 0; q[0] = T[0] + (D[0] - T[0]) * t; q[1] = T[1] + (D[1] - T[1]) * t; q[2] = T[2] + (D[2] - T[2]) * t; q[3] = all;
		});
	}), 0, 0, w, h, 'multiply', 'low');
	const tile = (cell: number, a: number, color: string) => { const pt = c.createPattern(keep(`card specks ${a} ${color}`, [r], () => specks(r, 180, 180, 1, a, 0.45, color)), 'repeat'); if (pt) { pt.setTransform(new DOMMatrix([cell, 0, 0, cell, 0, 0])); c.save(); c.fillStyle = pt; c.fillRect(0, 0, w, h); c.restore(); } };
	tile(0.7, 0.24, o.dark); tile(0.6, 0.34, '#fffaf0');
	for (let i = 0; i < (w * h) / 4200; i++) { const x = r() * w, y = r() * h, a = r() * 3.14, l = between(r, 2, 9); c.strokeStyle = rgba(r() < 0.6 ? o.dark : '#ffffff', between(r, 0.08, 0.26)); c.lineWidth = between(r, 0.2, 0.55); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + between(r, -2, 2), y + Math.sin(a) * l * 0.5 + between(r, -2, 2), x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
	// Foxing: small rusty spots, most of them in clouds.
	if (o.stain) for (let i = 0; i < 4; i++) { const X = r() * w, Y = r() * h, S = between(r, 14, 40); for (let s = 0; s < 7; s++) { const x = X + between(r, -1, 1) * S, y = Y + between(r, -1, 1) * S, R = between(r, 0.5, 2.1), g = c.createRadialGradient(x, y, 0, x, y, R * 1.6); g.addColorStop(0, `rgba(134,84,36,${between(r, 0.16, 0.42)})`); g.addColorStop(1, 'rgba(134,84,36,0)'); c.fillStyle = g; c.fillRect(x - R * 2, y - R * 2, R * 4, R * 4); } }
	print();
	// Its shape: a slight bow, a tooth, a few dents and a corner that has been bent.
	const q = Math.min(o.fine, k, Math.sqrt(1.1e6 / (w * h))), cx = w - between(r, 38, 50), cy = h - between(r, 30, 38), tilt = Math.hypot(w - cx, h - cy);
	lay(c, keep(`card light ${size} ${q}`, [r], () => {
		const S = field(w, h, q); hills(S, r, 190, 3.2); hills(S, r, 58, 0.55); hills(S, r, 5, 0.075 * o.tooth); hills(S, r, 2.1, 0.06 * o.tooth, 1.4);
		for (let i = 0; i < 4; i++) { const x = r() * w, y = r() * h, a = r() * 6.28, l = between(r, 12, 46); ridge(S, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, between(r, -0.4, 0.4), between(r, 1, 3), between(r, -4, 4)); }
		if (o.crease) { ridge(S, w, cy, cx, h, 0.42, 1.2, 0, false); }
		const bow = o.bow ?? 1; for (let j = 0, n = 0; j < S.H; j++) for (let i = 0; i < S.W; i++, n++) {
			const u = i / q, v = j / q, e = rim(u, v), x = u / w - 0.5; let a = S.a[n]! - bow * 7 * x * x; if (e < 1.7) a -= 0.6 * (1 - e / 1.7) ** 2;
			if (o.crease && u > cx - 8 && v > cy - 8) { const d = ((u - cx) * (h - cy) + (v - h) * (w - cx)) / tilt; if (d > 0) a -= d * 0.007; }
			S.a[n] = a;
		}
		return shading(S);
	}), 0, 0, w, h, 'hard-light');
	if (o.crease) { // Along the bend the surface has cracked and shows its white inside.
		const n = 40; for (let i = 0; i < n; i++) { const t = (i + r()) / n, x = w + (cx - w) * t + 0.6 * Math.sin(t * 9), y = cy + (h - cy) * t + between(r, -0.35, 0.35), l = between(r, 0.6, 2.6), a = Math.atan2(h - cy, cx - w); c.strokeStyle = r() < 0.72 ? `rgba(255,250,236,${between(r, 0.15, 0.7)})` : `rgba(70,46,22,${between(r, 0.15, 0.4)})`; c.lineWidth = between(r, 0.25, 0.75); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
	}
	// At the corners the top layer has rubbed away and the soft inside shows.
	const B = 30, m = Math.min(3, k), raw = rgb(mix(o.base, '#ffffff', 0.55)), dirt = rgb(mix(o.dark, '#000000', 0.2));
	for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
		const pic = keep(`card corner ${m} ${o.base} ${o.dark}`, [r], () => {
			const N = field(B, B, m), R = between(r, 5, 10); hills(N, r, 9, 1); hills(N, r, 3.2, 0.7); hills(N, r, 1.3, 0.4, 2);
			return points(N.W, N.H, (n, i, j, t) => { const u = i / m, v = j / m, d = u + v < R * 3 ? R * 0.9 + 6 - Math.hypot(u - R * 0.2, v - R * 0.2) + N.a[n]! * 4.4 - 6.5 : -1; if (d <= 0) { t[3] = d > -0.9 ? 0.2 * (1 + d / 0.9) : 0; t[0] = dirt[0]; t[1] = dirt[1]; t[2] = dirt[2]; return; } const s = clamp(0.24 - N.a[n]! * 0.34 + 0.4 * Math.exp(-d / 0.8), 0, 0.7); for (let x = 0; x < 3; x++) t[x] = raw[x]! + (dirt[x]! - raw[x]!) * s; t[3] = clamp(d * 0.7) * 0.8; });
		});
		c.save(); c.translate(sx > 0 ? 0 : w, sy > 0 ? 0 : h); c.scale(sx, sy); lay(c, pic, 0, 0, B, B); c.restore();
	}
	c.restore();
	return p;
}

/** Ink on card: what `paint` draws, thin in places, with a breath of it drawn into the fibres round it. */
function inked(c: Ctx, w: number, h: number, seed: string, o: { dry: number; fine: number; bleed: number; a: number; wet?: number }, paint: (g: Ctx) => void) {
	const k = Math.min(4, scaleOf(c)), t = newCanvas(w * k, h * k), g = t.getContext('2d')!, r = rng(seed + ':ink');
	g.save(); g.scale(k, k); paint(g); g.restore(); g.globalCompositeOperation = 'destination-out'; g.imageSmoothingEnabled = true;
	g.drawImage(keep(`ink dry ${w} ${h} ${o.dry}`, [r], () => specks(r, w, h, 17, o.dry, 0.35)), 0, 0, t.width, t.height); const pt = g.createPattern(keep(`ink specks ${o.fine}`, [r], () => specks(r, 200, 200, 1, o.fine, 0.35)), 'repeat'); if (pt) { pt.setTransform(new DOMMatrix([1.5 * k, 0, 0, 1.5 * k, 0, 0])); g.fillStyle = pt; g.fillRect(0, 0, t.width, t.height); }
	if (o.bleed) { const s = newCanvas((w * k) / 3, (h * k) / 3), z = s.getContext('2d')!; z.drawImage(t, 0, 0, s.width, s.height); c.save(); c.globalAlpha = o.bleed; c.globalCompositeOperation = 'multiply'; c.drawImage(s, 0, 0, w, h); c.restore(); }
	if (o.wet) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = o.wet; g.drawImage(t, 0, 0); }
	c.save(); c.globalAlpha = o.a; c.globalCompositeOperation = 'multiply'; c.drawImage(t, 0, 0, w, h); c.restore();
}

/** Writes a flow by hand: each line climbs a little, and the ink runs thin until the pen is dipped again. */
function write(g: Ctx, fl: Flow, ox: number, oy: number, L: Look, r: Rng) {
	let dip = r() * 0.4;
	for (const ln of fl.lines) {
		const y = oy + ln.y + ln.h * 0.6; g.save(); g.translate(ox, y); g.rotate(-0.0045 + between(r, -0.004, 0.004)); g.translate(-ox, -y);
		if (ln.rule) { g.strokeStyle = L.color; g.lineWidth = 1.1; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 24; i++) { const x = ox + fl.w * (0.22 + (i / 24) * 0.5), v = oy + ln.y + Math.sin(i * 1.3) * 1.3; if (i) g.lineTo(x, v); else g.moveTo(x, v); } g.stroke(); g.restore(); continue; }
		let from: number | null = null, to = 0, size = 0; const under = () => { if (from === null) return; const a = ox + from, b = ox + to, v = oy + ln.y + ln.h * 0.5 + size * 0.5; g.strokeStyle = L.color; g.lineCap = 'round'; g.lineWidth = Math.max(0.8, size * 0.062); g.beginPath(); g.moveTo(a - 1, v + between(r, -0.6, 0.8)); g.quadraticCurveTo((a + b) / 2, v + between(r, -1.4, 1.2), b + 1.5, v - between(r, 0, 1.4)); g.stroke(); from = null; };
		for (const it of ln.items) {
			dip += it.t.length * 0.017; if (dip > 1) dip = 0;
			paintItem(g, { ...it, a: 1 - 0.26 * dip * dip, run: { ...it.run, u: false } }, ox, oy, L);
			if (it.run.u) { from ??= it.x; to = it.x + it.w; size = it.size; } else under();
		}
		under(); g.restore();
	}
}

/* ---------- the picture side ---------- */

type Paint = (u: number, v: number, n: number) => Tone;
type Shapes = (g: Ctx, r: Rng, poly: (fill: string | CanvasGradient, ...p: number[]) => void, side: (a: number, b: number, ...s: string[]) => CanvasGradient) => void;
interface Air { air: Float32Array; sea: Float32Array; land: Float32Array; wide: number; q: number }
/** A view printed long ago in a few soft colours, `w` by `h` units: a place name to go with it, its colours point by point, and what is drawn on top. */
interface View { name: string; paint: (a: Air) => Paint; shapes: Shapes }
const WARM: Tone = [255, 226, 190], GRASS: Tone = [116, 118, 62], DUSK: Tone = [56, 64, 42];
/** An evening sky with clouds that are lit from the left. `s` goes from 0 at the top to 1 at the horizon. */
function sky({ air, wide, q }: Air, u: number, s: number, n: number, sun: number): Tone {
	const back = Math.round(5 * q) + Math.round(3 * q) * wide, glow = Math.exp(-(((u - sun) / 190) ** 2)) * Math.pow(s, 2.4), a = air[n]!, lit = clamp(0.45 + (a - air[Math.max(0, n - back)]!) * 1.5 - (a - 0.3) * 0.35);
	const c = blend(s < 0.55 ? blend([70, 112, 126], [158, 178, 166], s / 0.55) : blend([158, 178, 166], [246, 205, 152], step(0.55, 1, s)), [255, 226, 170], glow * 0.75);
	return blend(c, blend([122, 124, 138], WARM, lit), step(-0.02 + 0.12 * (1 - s), 0.62, a + 0.12) * (0.92 - 0.3 * s));
}

const HOR = 101;
/** Evening at a lighthouse on a cliff. */
const lighthouse: View = {
	name: 'Gannet Head',
	paint: (a) => {
		const LOW: Tone = [246, 205, 152], GLOW: Tone = [255, 226, 170], DEEP: Tone = [44, 84, 96], SEA: Tone = [112, 146, 146], FAR: Tone = [124, 132, 142], ROCK: Tone = [196, 160, 120], PIT: Tone = [74, 60, 58], crest = (u: number) => 142 - 24 * step(318, 440, u) - 6 * step(440, 548, u) + 1.2 * Math.sin(u * 0.13) + 0.8 * Math.sin(u * 0.31);
		return (u, v, n) => {
			let c: Tone; const m = a.land[n]!, y = crest(u), bank = 318 - Math.max(0, v - 142) * 0.3 + m * 9;
			if (u > bank && v > y) {
				const face = clamp((u - bank) / (13 + m * 16)), low = clamp((v - y) / 160); c = blend(blend(ROCK, PIT, clamp(0.35 + face * 0.5 - m * 1.15)), blend(GRASS, DUSK, clamp(0.3 + low * 0.7 - m * 0.95 + 0.2 * step(6, 0, v - y))), step(0.55, 1, face + m * 0.3));
				return v - y < 1.6 ? blend(c, WARM, 0.3) : c;
			}
			if (v < HOR) { const hill = HOR - 7 * step(190, 40, u) * (0.75 + 0.5 * Math.sin(u * 0.05 + 1) + 0.12 * Math.sin(u * 0.23)); c = sky(a, u, v / HOR, n, 175); return v > hill ? blend(c, FAR, 0.8) : c; }
			const s = (v - HOR) / 120, rip = a.sea[n]! * (0.35 + Math.min(1, s * 3)), glint = Math.exp(-(((u - 175) / (60 + s * 60)) ** 2)); c = blend(blend(SEA, LOW, 0.55 * Math.exp(-s * 7)), DEEP, clamp(s * 1.5)); c = blend(c, GLOW, clamp(glint * (0.35 + rip * 1.3) * (1 - s * 0.4))); return rip < 0 ? blend(c, DEEP, -rip * 0.4) : c;
		};
	},
	shapes: (g, r, poly, side) => {
		// A steamer on the horizon.
		poly('#5d5a62', 236, HOR + 1, 262, HOR + 1, 260, HOR + 4, 238, HOR + 4); poly('#6f6a6c', 243, HOR - 2, 256, HOR - 2, 256, HOR + 1, 243, HOR + 1); poly('#8a4038', 248, HOR - 6, 250.6, HOR - 6, 250.6, HOR - 2, 248, HOR - 2);
		for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(96,92,100,${0.17 * (1 - i / 17)})`; g.beginPath(); g.ellipse(250 + i * 3 + between(r, -1, 1), HOR - 8 - i * 0.7 + between(r, -1, 1), 2 + i * 0.42, 1.2 + i * 0.2, 0, 0, 6.29); g.fill(); }
		const X = 414, Y = 124, topY = Y - 74, a = 13.5, b = 8.4;
		// The keeper's house and its wall.
		poly(side(X + 14, X + 66, '#efe3cc', '#c9bca8'), X + 16, Y - 14, X + 62, Y - 14, X + 62, Y - 1, X + 16, Y); poly(side(X + 14, X + 66, '#7c6a68', '#4e484f'), X + 12, Y - 13, X + 19, Y - 23, X + 59, Y - 23, X + 66, Y - 13); g.strokeStyle = 'rgba(255,230,200,0.4)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(X + 19, Y - 23); g.lineTo(X + 59, Y - 23); g.stroke();
		for (const u of [25, 51]) { poly('#a4584a', X + u, Y - 29, X + u + 4.5, Y - 29, X + u + 4.5, Y - 21, X + u, Y - 21); poly('#6d3a34', X + u + 3, Y - 29, X + u + 4.5, Y - 29, X + u + 4.5, Y - 21, X + u + 3, Y - 21); }
		for (const u of [22, 32, 50]) { poly('#ffca6c', X + u, Y - 10.5, X + u + 4.4, Y - 10.5, X + u + 4.4, Y - 5, X + u, Y - 5); g.strokeStyle = '#6b5140'; g.lineWidth = 0.5; g.strokeRect(X + u, Y - 10.5, 4.4, 5.5); g.beginPath(); g.moveTo(X + u + 2.2, Y - 10.5); g.lineTo(X + u + 2.2, Y - 5); g.stroke(); } poly('#4d5a4c', X + 41.5, Y - 10, X + 46, Y - 10, X + 46, Y - 0.6, X + 41.5, Y - 0.6);
		poly(side(X - 46, X + 100, '#eadfca', '#b3a797'), X - 44, Y + 2.5, X - 12, Y, X + 70, Y, X + 134, Y - 4, X + 134, Y, X + 70, Y + 4.4, X - 12, Y + 4.4, X - 44, Y + 6); g.strokeStyle = 'rgba(50,46,34,0.55)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(X - 44, Y + 6.3); g.lineTo(X - 12, Y + 4.8); g.lineTo(X + 70, Y + 4.8); g.lineTo(X + 134, Y + 0.4); g.stroke();
		// The tower.
		const trunk = new Path2D(); trunk.moveTo(X - a, Y + 1); trunk.quadraticCurveTo(X - b - 1.4, Y - 38, X - b, topY); trunk.lineTo(X + b, topY); trunk.quadraticCurveTo(X + b + 1.4, Y - 38, X + a, Y + 1); trunk.quadraticCurveTo(X, Y + 4, X - a, Y + 1); trunk.closePath();
		g.save(); g.fillStyle = side(X - a, X + a, '#d9cdb9', '#fff8ea', '#efe4d2', '#a49c9c', '#77737a'); g.fill(trunk); g.clip(trunk); for (const [v, l] of [[-64, 15], [-34, 16]] as const) { g.fillStyle = side(X - a, X + a, '#a8443a', '#cf5f4e', '#b84c40', '#7c342f', '#582a2a'); g.beginPath(); g.moveTo(X - 20, Y + v); g.quadraticCurveTo(X, Y + v + 3, X + 20, Y + v); g.lineTo(X + 20, Y + v + l); g.quadraticCurveTo(X, Y + v + l + 3, X - 20, Y + v + l); g.closePath(); g.fill(); }
		g.fillStyle = 'rgba(50,40,42,0.4)'; g.fillRect(X - 20, topY, 40, 3); g.restore();
		for (const [u, v] of [[-1.6, -57], [1.2, -27], [-0.5, -10]] as const) poly('#3a3234', X + u, Y + v, X + u + 2.8, Y + v, X + u + 2.8, Y + v + 5.4, X + u, Y + v + 5.4);
		poly(side(X - 12, X + 12, '#cbbfad', '#efe4d0', '#6f6a70'), X - b, topY + 0.6, X - 12.5, topY - 3.4, X + 12.5, topY - 3.4, X + b, topY + 0.6); poly('#4a4146', X - 13.4, topY - 4.6, X + 13.4, topY - 4.6, X + 13.4, topY - 3.2, X - 13.4, topY - 3.2);
		const lamp = topY - 12.5; g.fillStyle = side(X - 6, X + 6, '#ffe9ae', '#fffdf0', '#ffd98a'); g.fillRect(X - 6, topY - 18, 12, 13.6);
		g.strokeStyle = '#4c3f40'; g.lineWidth = 0.7; g.beginPath(); for (const u of [-6, -3, 3, 6]) { g.moveTo(X + u, topY - 18); g.lineTo(X + u, topY - 4.6); } g.moveTo(X - 6, topY - 11); g.lineTo(X + 6, topY - 11); g.stroke();
		g.lineWidth = 0.55; g.beginPath(); for (let u = -13; u <= 13; u += 2.6) { g.moveTo(X + u, topY - 4.6); g.lineTo(X + u, topY - 9.6); } g.moveTo(X - 13.2, topY - 9.6); g.lineTo(X + 13.2, topY - 9.6); g.moveTo(X - 13.2, topY - 7.2); g.lineTo(X + 13.2, topY - 7.2); g.stroke();
		g.fillStyle = side(X - 8, X + 8, '#b04c40', '#d8705c', '#7e352f', '#4d2526'); g.beginPath(); g.moveTo(X - 8, topY - 17.6); g.quadraticCurveTo(X - 6, topY - 25, X, topY - 26); g.quadraticCurveTo(X + 6, topY - 25, X + 8, topY - 17.6); g.closePath(); g.fill(); g.fillRect(X - 1.1, topY - 28.4, 2.2, 3); g.fillRect(X - 0.4, topY - 34, 0.8, 7);
		// Its beam, soft because it is laid on in many thin layers, and the glow round the lamp.
		g.save(); g.globalCompositeOperation = 'screen'; for (const [s, long, rise] of [[-1, 270, -14], [1, 150, -5]] as const) for (let i = 1; i <= 7; i++) { const e = g.createLinearGradient(X, 0, X + s * long, 0); e.addColorStop(0, 'rgba(255,236,180,0.17)'); e.addColorStop(1, 'rgba(255,236,180,0)'); poly(e, X, lamp - 0.35 * i, X + s * long, lamp + rise - 2.6 * i, X + s * long, lamp + rise + 2.6 * i, X, lamp + 0.35 * i); }
		const e = g.createRadialGradient(X, lamp, 1, X, lamp, 40); e.addColorStop(0, 'rgba(255,240,196,0.95)'); e.addColorStop(0.2, 'rgba(255,222,150,0.5)'); e.addColorStop(0.5, 'rgba(255,206,130,0.14)'); e.addColorStop(1, 'rgba(255,206,130,0)'); g.fillStyle = e; g.fillRect(X - 42, lamp - 42, 84, 84); g.restore();
		g.strokeStyle = 'rgba(64,60,66,0.75)'; g.lineCap = 'round'; g.lineWidth = 0.8; for (let i = 0; i < 6; i++) { const x = between(r, 285, 372), y = between(r, 52, 112), s = between(r, 2, 4); g.beginPath(); g.moveTo(x - s, y - s * 0.3); g.quadraticCurveTo(x - s * 0.4, y - s * 0.7, x, y); g.quadraticCurveTo(x + s * 0.4, y - s * 0.7, x + s, y - s * 0.25); g.stroke(); }
	},
};

const SHORE = 116, PEAKS = [[40, 78, 0.6], [128, 62, 0.72], [205, 70, 0.8], [292, 20, 0.86], [352, 52, 0.9], [418, 40, 0.8], [500, 30, 0.78], [566, 58, 0.7]] as const;
/** A grand hotel under the mountains, beside a lake. */
const mountains: View = {
	name: 'Hollen Pass',
	paint: (a) => {
		const { wide, q } = a, SNOW: Tone = [255, 236, 212], COLD: Tone = [98, 122, 150], ROCK: Tone = [186, 148, 126], PIT: Tone = [58, 64, 88], HAZE: Tone = [226, 200, 172], PINE: Tone = [44, 62, 54], NEAR: Tone = [96, 112, 74];
		const world = (u: number, v: number, n: number): Tone => {
			const m = a.land[n]!, k = a.air[n]!, wood = 108 - 15 * step(300, 400, u) - 4 * Math.abs(Math.sin(u * 0.9 + Math.sin(u * 0.31) * 2)) - 3 * Math.abs(Math.sin(u * 0.47)) + 2.5 * Math.sin(u * 0.043);
			if (v > wood) return blend(PINE, NEAR, clamp(0.25 + m * 0.9 + (v - wood) * 0.012 - 0.35 * Math.abs(Math.sin(u * 0.9 + v * 0.16)) + 0.2 * step(5, 0, v - wood)));
			let best = 999, at = 0, top = 0; for (const [x, y, slope] of PEAKS) { const e = Math.abs(u + m * 11 + k * 6 - x), d = y + e * slope * (1.12 - Math.min(0.3, e * 0.004)) + m * 8; if (d < best) { best = d; at = x; top = y; } }
			if (v < best) return sky(a, u, v / SHORE, n, 90);
			// Each peak has a lit side and a side in the shade, divided by a ragged ridge, with smaller ridges down both.
			const deep = v - top, lean = u - at - m * (5 + deep * 0.75) - k * deep * 0.3, lit = clamp(step(3, -3, lean) * 0.86 + 0.1 - Math.max(0, m) * 0.5 * step(4, 24, deep) + Math.max(0, -m) * 0.4), snow = step(14, -10, deep - 34 + m * 38 + Math.abs(lean) * 0.12 + (lit < 0.5 ? 5 : 0));
			return blend(blend(blend(PIT, ROCK, lit), blend(COLD, SNOW, lit), snow), HAZE, 0.05 + 0.34 * step(46, SHORE, v));
		};
		return (u, v, n) => {
			const land = 128 - 9 * step(326, 372, u) + 1.4 * Math.sin(u * 0.11), bank = 322 + (v - SHORE) * -1.1 + a.land[n]! * 5;
			if (u > bank && v > Math.min(land, 128)) return blend(GRASS, DUSK, clamp(0.12 + (v - land) * 0.006 - a.land[n]! * 0.8));
			if (v < SHORE) return world(u, v, n);
			// The lake shows it all again, upside down and shaken.
			const deep = v - SHORE, y = SHORE - deep * 1.05 + a.sea[n]! * (0.8 + deep * 0.06), j = clamp(Math.round(y * q), 0, Math.round(SHORE * q) - 1), c = blend(world(u + a.sea[n]! * 1.6, y, j * wide + (n % wide)), [58, 92, 104], 0.3 + clamp(deep / 260) * 0.5); return deep < 1.5 ? blend(c, WARM, 0.35) : a.sea[n]! > 0.42 ? blend(c, WARM, 0.16) : c;
		};
	},
	shapes: (g, r, poly, side) => {
		const Y = 129, pine = (x: number, y: number, z: number) => { const tone = between(r, 0, 1); for (let i = 0; i < 6; i++) { const a = y - z * (1 - i * 0.15), b = a + z * 0.3, w = z * (0.07 + i * 0.045); poly(side(x - w, x + w, tone > 0.5 ? '#5d7650' : '#526b4c', '#34483a', '#1f2e2a'), x, a, x + w, b, x + w * 0.4, b - z * 0.03, x, b + z * 0.02, x - w * 0.4, b - z * 0.03, x - w, b); } };
		for (let i = 0; i < 13; i++) pine(336 + i * 16.5 + between(r, -5, 5), Y - 6 + between(r, -2, 3), between(r, 24, 36));
		const wall = (x: number, w: number, h: number) => { poly(side(x, x + w, '#fbf0d8', '#ecdcc0', '#c3b19f'), x, Y - h, x + w, Y - h, x + w, Y, x, Y); poly('rgba(96,74,66,0.32)', x, Y - h, x + w, Y - h, x + w, Y - h + 1.8, x, Y - h + 1.8); }, panes = (x: number, w: number, h: number, n: number, floors: number) => { for (let f0 = 0; f0 < floors; f0++) for (let i = 0; i < n; i++) { const a = x + ((i + 0.5) * w) / n, b = Y - h + 4.6 + (f0 * (h - 5)) / floors, lit = r() < 0.16; poly(lit ? '#ffcf74' : '#5d666e', a - 1.35, b, a + 1.35, b, a + 1.35, b + 4.3, a - 1.35, b + 4.3); poly('rgba(255,250,235,0.7)', a - 1.9, b + 4.4, a + 1.9, b + 4.4, a + 1.9, b + 5, a - 1.9, b + 5); } };
		const roof = (x: number, w: number, y: number, up0: number, cut: number) => { poly(side(x, x + w, '#a5574a', '#8a453d', '#5a3032'), x - 1.6, y, x + cut, y - up0, x + w - cut, y - up0, x + w + 1.6, y); poly('rgba(255,226,190,0.35)', x + cut, y - up0, x + w - cut, y - up0, x + w - cut, y - up0 + 0.7, x + cut, y - up0 + 0.7); };
		wall(372, 82, 38); panes(372, 82, 38, 13, 5); roof(372, 82, Y - 38, 10, 5); for (let i = 0; i < 7; i++) { const x = 381 + i * 10.6; poly('#e9dabe', x, Y - 40, x, Y - 44.5, x + 2, Y - 46.6, x + 4, Y - 44.5, x + 4, Y - 40); poly(i === 5 ? '#ffd98a' : '#4e565e', x + 1, Y - 40.6, x + 1, Y - 44, x + 3, Y - 44, x + 3, Y - 40.6); }
		for (const x of [388, 418, 440]) poly(side(x, x + 3.4, '#b06a58', '#6d3d36'), x, Y - 53, x + 3.4, Y - 53, x + 3.4, Y - 46, x, Y - 46);
		for (const x of [356, 450]) { wall(x, 17, 47); panes(x, 17, 47, 3, 6); poly(side(x, x + 17, '#a5574a', '#8a453d', '#4d292c'), x - 1.8, Y - 47, x + 8.5, Y - 69, x + 18.8, Y - 47); g.strokeStyle = '#5a4a48'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x + 8.5, Y - 69); g.lineTo(x + 8.5, Y - 77); g.stroke(); } poly('#b84a3e', 364.7, Y - 77, 372, Y - 76, 371, Y - 74.4, 372, Y - 72.6, 364.7, Y - 73.4);
		// A terrace with a glass roof, a landing stage and a boat nobody has taken out.
		poly(side(384, 442, '#f3e6cc', '#c9b8a4'), 386, Y - 9, 440, Y - 9, 444, Y + 1, 382, Y + 1); g.strokeStyle = 'rgba(80,72,70,0.75)'; g.lineWidth = 0.55; g.beginPath(); for (let x = 386; x <= 440; x += 4.5) { g.moveTo(x, Y - 8); g.lineTo(x, Y); } g.moveTo(385, Y - 5); g.lineTo(441, Y - 5); g.stroke();
		poly('rgba(44,48,34,0.4)', 352, Y, 474, Y, 480, Y + 3, 350, Y + 3); for (const [x, y, z] of [[346, 136, 40], [484, 134, 46], [500, 139, 52], [526, 142, 60]] as const) pine(x, y, z);
		poly('#6a5546', 286, SHORE + 12, 326, SHORE + 10, 326, SHORE + 12, 286, SHORE + 14); for (const x of [289, 299, 309]) poly('#4c3e38', x, SHORE + 13, x + 1, SHORE + 13, x + 1, SHORE + 18, x, SHORE + 18); g.fillStyle = side(262, 282, '#b84a3e', '#6d2f2c'); g.beginPath(); g.moveTo(260, SHORE + 11); g.quadraticCurveTo(271, SHORE + 18, 283, SHORE + 11); g.quadraticCurveTo(271, SHORE + 13.4, 260, SHORE + 11); g.fill();
	},
};
const VIEWS: Record<string, View> = { lighthouse, mountains };

function scene(view: View, w: number, h: number, k: number, seed: string): HTMLCanvasElement {
	const q = 1.25, r = rng(seed + ':view'), air = field(w, h, q), sea = field(w, h, q), land = field(w, h, q), t = newCanvas(w * k, h * k), g = t.getContext('2d')!;
	hills(air, r, 74, 1, 2.6); hills(air, r, 30, 0.6, 1.9); hills(air, r, 12, 0.34, 1.4); hills(air, r, 5, 0.18); hills(sea, r, 2, 1, 8); hills(sea, r, 5, 0.9, 7); hills(land, r, 26, 0.7); hills(land, r, 8, 0.55, 0.7); hills(land, r, 2.6, 0.5, 0.75);
	const paint = view.paint({ air: air.a, sea: sea.a, land: land.a, wide: air.W, q }), under = points(air.W, air.H, (n, i, j, o) => { const c = paint(i / q, j / q, n); o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; o[3] = 1; });
	g.imageSmoothingQuality = 'high'; g.drawImage(under, 0, 0, t.width, t.height); g.scale(k, k);
	view.shapes(g, r, (fill, ...p) => { g.fillStyle = fill; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!); g.closePath(); g.fill(); }, (a, b, ...c) => { const e = g.createLinearGradient(a, 0, b, 0); c.forEach((x, i) => e.addColorStop(i / (c.length - 1), x)); return e; });
	return t;
}

/** The writer's picture, moved up so that its best part is not behind the written card. */
function theirs(p: Pic, w: number, h: number, k: number): HTMLCanvasElement {
	const t = newCanvas(w * k, h * k), g = t.getContext('2d')!, s = Math.max(w / p.width, h / p.height) * 1.12, a = p.width * s, b = p.height * s; g.scale(k, k); g.fillStyle = '#e9dfc8'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(p, (w - a) / 2, Math.max(h - b, -b * 0.1), a, b); return t;
}

/** Turns a picture into an old colour print: faded, a little brown, made of fine dots. */
function printed(t: HTMLCanvasElement, w: number, h: number, k: number, seed: string, mine: boolean) {
	const g = t.getContext('2d')!, r = rng(seed + ':dots'), fill = (mode: GlobalCompositeOperation, s: string | CanvasPattern, a = 1) => { g.globalCompositeOperation = mode; g.globalAlpha = a; g.fillStyle = s; g.fillRect(0, 0, t.width, t.height); };
	g.setTransform(1, 0, 0, 1, 0, 0); fill('color', '#a98a5c', mine ? 0.34 : 0.16); fill('lighten', '#40352f'); fill('multiply', '#fdf0d6');
	const d = Math.max(3, Math.round(1.7 * k)), s = newCanvas(d, d), z = s.getContext('2d')!; z.fillStyle = '#808080'; z.fillRect(0, 0, d, d); z.fillStyle = '#3a3a3a'; z.beginPath(); z.arc(d / 2, d / 2, d * 0.3, 0, 6.29); z.fill(); z.fillStyle = '#c8c8c8'; for (const [x, y] of [[0, 0], [d, 0], [0, d], [d, d]] as const) { z.beginPath(); z.arc(x, y, d * 0.26, 0, 6.29); z.fill(); }
	const p = g.createPattern(s, 'repeat'); if (p) { p.setTransform(new DOMMatrix().rotate(45)); fill('overlay', p, 0.34); } const n = g.createPattern(points(170, 170, (_, __, ___, o) => { o[0] = o[1] = o[2] = r() * 255; o[3] = 1; }), 'repeat'); if (n) { n.setTransform(new DOMMatrix([k * 0.45, 0, 0, k * 0.45, 0, 0])); fill('overlay', n, 0.2); }
	g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.scale(k, k);
}

/* ---------- the stamp ---------- */

/** Words set as large as a small box allows, on as many lines as it takes. `s` is how much they had to be scaled down in the end. */
interface Packed { R: Rows; s: number }
function pack(m: Ctx, t: string, family: string, w: number, h: number, max: number, o: { weight?: number; track?: number; lead?: number } = {}): Packed {
	// Words are only broken when the longest of them would be too small to read in one piece.
	const whole = Math.min(...t.split(/\s+/).map((q) => fit(m, q, family, w, max, 0.1, o.weight, o.track))) / max; let best: Packed | null = null;
	for (const floor of [whole > 0.4 ? whole * 0.98 : 0.6, 0.48, 0.36, 0.26, 0.18]) { if (floor > 0.2 + 22 / t.length) continue; const R = rows(m, t, family, w, max, { ...o, floor }), s = Math.min(1, h / (R.size * 0.76 + R.extra)); if (!best || R.size * s > best.R.size * best.s) best = { R, s }; if (s === 1) break; }
	return best!;
}
const press = (g: Ctx, { R, s }: Packed, x: number, y: number, color: string) => { g.save(); g.translate(x, y); g.scale(s, s); put(g, R, 0, R.size * 0.37 - R.extra / 2, color, { align: 'center' }); g.restore(); };
interface Label { land: Packed; sum: Packed | null; unit: Packed | null }
/** Short sums stand in both corners with the unit between them, long ones once in the middle. */
function label(m: Ctx, land: string, value: string, unit: string): Label {
	const w = SW - 13, short = value.length < 4, face = { weight: 700, track: 0.06, lead: 1.04 };
	return { land: pack(m, up(land), 'HM Cinzel', w - 9, 11.4, 11, { weight: 700, track: 0.1, lead: 1.02 }), sum: !value ? null : short ? pack(m, value, 'HM Fat', 18, 13, 15) : pack(m, unit ? `${value} ${unit}` : value, 'HM Fat', w - 12, 13, 15), unit: short ? pack(m, up(unit || 'Postage'), 'HM Cinzel', w - (value ? 48 : 12), 13, value ? 8.4 : 11, face) : null };
}

const SW = 92, SH = 110;
/** A sheet of stamps is torn along rows of small holes, so half a hole is left at every step round the edge. */
function perforated(w: number, h: number, r: Rng): Path2D {
	const p = new Path2D(), R = 1.95, side = (len: number, at: (d: number, a: number, b: number) => void) => { const n = Math.round(len / 6.1); for (let i = 1; i <= n; i++) at((i * len) / n, R * between(r, 0.88, 1.1), i === n ? 1 : 0); };
	p.moveTo(R, 0);
	side(w, (d, q, end) => { p.lineTo(d - q, 0); p.arc(d, 0, q, Math.PI, end ? Math.PI / 2 : 0, true); });
	side(h, (d, q, end) => { p.lineTo(w, d - q); p.arc(w, d, q, -Math.PI / 2, end ? -Math.PI : -Math.PI * 1.5, true); });
	side(w, (d, q, end) => { p.lineTo(w - d + q, h); p.arc(w - d, h, q, 0, end ? -Math.PI / 2 : -Math.PI, true); });
	side(h, (d, q, end) => { p.lineTo(0, h - d + q); p.arc(0, h - d, q, Math.PI / 2, end ? 0 : -Math.PI / 2, true); });
	p.closePath(); return p;
}

/** The picture on the stamp in greys: red is how light a point is, green says that it is part of the thing itself, blue that its lines stay level. */
function design(g: Ctx, w: number, h: number, mark: string) {
	const x = w / 2, y = h / 2, grey = (v: number, on = 0) => `rgb(${Math.round(v * 255)},${on ? 255 : 0},${on === 2 ? 255 : 0})`, e = g.createRadialGradient(x, y, 4, x, y, h * 0.62); e.addColorStop(0, grey(0.72)); e.addColorStop(1, grey(0.2)); g.fillStyle = e; g.fillRect(0, 0, w, h);
	if (mark !== 'moth') {
		for (const [d, v] of [[1.3, 0.1], [-0.5, 1], [0, 0.86]] as const) { g.save(); g.translate(x + d, y + d); emblem(g, mark, 0, 0, w * 0.33, grey(v, v > 0.5 ? 1 : 0), 'HM Cinzel'); g.restore(); }
		return;
	}
	g.fillStyle = grey(0.97); g.beginPath(); g.arc(x, y - 3, 21, 0, 6.29); g.fill(); g.fillStyle = grey(0.82); for (const [a, b, s] of [[-9, -13, 4], [8, -15, 3], [2, 11, 4.5], [13, 0, 2.4]] as const) { g.beginPath(); g.arc(x + a, y - 3 + b, s, 0, 6.29); g.fill(); }
	for (const s of [1, -1]) {
		g.save(); g.translate(x, y + 1); g.scale(s, 1);
		const wing = (p: Path2D, a: number, b: number, c0: number, c1: number, c2: number) => { const q = g.createRadialGradient(0, -2, a, 0, -2, b); q.addColorStop(0, grey(c0, 1)); q.addColorStop(0.55, grey(c1, 1)); q.addColorStop(0.8, grey(c1 * 0.8, 1)); q.addColorStop(1, grey(c2, 1)); g.fillStyle = q; g.fill(p); g.strokeStyle = grey(0.02, 1); g.lineWidth = 1; g.stroke(p); }, eye = (a: number, b: number, R: number) => { for (const [t, v] of [[1, 0.03], [0.74, 0.95], [0.46, 0.05], [0.17, 1]] as const) { g.fillStyle = grey(v, 1); g.beginPath(); g.arc(a, b, R * t, 0, 6.29); g.fill(); } };
		const hind = new Path2D(); hind.moveTo(1, 0); hind.bezierCurveTo(9, -2, 19, 1, 20.5, 8); hind.bezierCurveTo(21, 15, 15, 18, 12, 21); hind.bezierCurveTo(9, 23, 7, 18, 4, 12); hind.closePath(); wing(hind, 1, 24, 0.3, 0.7, 0.12); eye(12.6, 9.4, 4);
		const fore = new Path2D(); fore.moveTo(1, -7); fore.bezierCurveTo(9, -16, 19, -20, 28, -18.5); fore.bezierCurveTo(29.5, -12, 26.5, -7, 24, 1.5); fore.bezierCurveTo(15, 3.5, 7, 3, 1, 2); fore.closePath(); wing(fore, 1, 30, 0.22, 0.78, 0.1); g.save(); g.clip(fore); for (const [R, l, v] of [[10, 1.6, 0.1], [20.5, 1.5, 0.12], [23.6, 0.9, 0.95]] as const) { g.strokeStyle = grey(v, 1); g.lineWidth = l; g.beginPath(); g.arc(-1, -2, R, -1.5, 1.2); g.stroke(); } g.restore(); eye(16, -8.4, 3.1);
		g.strokeStyle = grey(0.03); g.lineWidth = 0.7; g.beginPath(); g.moveTo(0.6, -10); g.quadraticCurveTo(4, -19, 10.5, -21); g.stroke(); g.lineWidth = 0.45; g.beginPath(); for (let i = 1; i < 9; i++) { const t = i / 9, a = 0.6 + 7 * t * (1 - t) + t * t * 9.9 + t * (1 - t) * 0.4, b = -10 - 18 * t * (1 - t) - 11 * t * t; g.moveTo(a, b); g.lineTo(a + 1.5, b + 2.4); g.moveTo(a, b); g.lineTo(a - 1.8, b - 1); } g.stroke(); g.restore();
	}
	const b = g.createLinearGradient(x - 3, 0, x + 3, 0); b.addColorStop(0, grey(0.62, 2)); b.addColorStop(1, grey(0.02, 2)); g.fillStyle = b; g.beginPath(); g.ellipse(x, y + 4.5, 2.5, 10.5, 0, 0, 6.29); g.fill(); g.beginPath(); g.ellipse(x, y - 6.5, 3.2, 4.6, 0, 0, 6.29); g.fill(); g.strokeStyle = grey(0.02, 2); g.lineWidth = 0.7; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x - 2.4, y + 2 + i * 2.5); g.quadraticCurveTo(x, y + 3.2 + i * 2.5, x + 2.4, y + 2 + i * 2.5); g.stroke(); }
}

/** A stamp with its top left at 0, 0: engraved in one ink, torn from its sheet, stuck on by somebody in a hurry. `words` stands for what it says. Returns its outline. */
function stuck(c: Ctx, color: string, mark: string, says: Label, words: string, seed: string): Path2D {
	const r = rng(seed + ':stamp'), p = perforated(SW, SH, r), k = scaleOf(c), q = Math.round(clamp(k * 2, 3, 6)), pic = keep(`stamp ${q} ${color} ${mark} ${words}`, [r], () => engraved(p, q, color, mark, says, r));
	c.save(); for (const [a, blur, x, y] of [[0.42, 3.2, 1, 1.9], [0.5, 0.9, 0.3, 0.55]] as const) { c.shadowColor = `rgba(30,16,4,${a})`; c.shadowBlur = blur * k; c.shadowOffsetX = x * k; c.shadowOffsetY = y * k; c.fillStyle = '#e9dcbf'; c.fill(p); } c.restore(); lay(c, pic, 0, 0, SW, SH);
	return p;
}
/** The stamp itself, `q` dots to a unit. */
function engraved(p: Path2D, q: number, color: string, mark: string, says: Label, r: Rng): HTMLCanvasElement {
	const t = newCanvas(SW * q, SH * q), g = t.getContext('2d', { willReadFrequently: true })!, I = 6.6, w = SW - I * 2, h = SH - I * 2, white = (paint: () => void) => { g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = g.strokeStyle = '#000'; paint(); g.restore(); };
	g.scale(q, q); g.translate(I + between(r, -0.7, 0.7), I + between(r, -0.7, 0.7)); g.fillStyle = g.strokeStyle = color;
	// The frame: solid ink with everything pale cut out of it.
	g.fillRect(0, 0, w, h); const bar = 15, foot = 18, vx = 7, vy = bar + 2.5, vw = w - 14, vh = h - bar - foot - 5, hole = (d: number) => { const s = new Path2D(), l = vx - d, R = vx + vw + d, T = vy - d, B = vy + vh + d; s.moveTo(l, B); s.lineTo(l, T + 17); s.bezierCurveTo(l + 1, T + 4, l + 14, T, (l + R) / 2, T); s.bezierCurveTo(R - 14, T, R - 1, T + 4, R, T + 17); s.lineTo(R, B); s.closePath(); return s; };
	white(() => {
		g.lineWidth = 0.7; g.strokeRect(1.8, 1.8, w - 3.6, h - 3.6); g.beginPath(); g.moveTo(2, bar + 0.5); g.lineTo(w - 2, bar + 0.5); g.moveTo(2, h - foot); g.lineTo(w - 2, h - foot); g.stroke(); g.fill(hole(0.9));
		press(g, says.land, w / 2, bar / 2 + 1.1, '#000');
		for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const x = s > 0 ? 4 : w - 4; g.lineWidth = 0.5; g.beginPath(); g.arc(x, bar + 4, 2.2 + i * 2.1, s > 0 ? 0 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI); g.stroke(); }
		for (let i = 0; i < 14; i++) for (const x of [4.2, w - 4.2]) { g.beginPath(); g.arc(x, bar + 19 + i * 3.6, 0.75, 0, 6.29); if (bar + 19 + i * 3.6 < h - foot - 2) g.fill(); }
		if (says.sum) for (const x of says.unit ? [12.4, w - 12.4] : [w / 2]) press(g, says.sum, x, h - foot / 2, '#000'); if (says.unit) press(g, says.unit, w / 2, h - foot / 2 - 0.3, '#000');
	});
	// The picture, cut in fine lines: level ones for the sky, curved ones for the thing itself.
	const A = Math.round(vw * q), B = Math.round(vh * q), v = newCanvas(A, B), vg = v.getContext('2d', { willReadFrequently: true })!; vg.scale(q, q); design(vg, vw, vh, mark); const px = vg.getImageData(0, 0, A, B).data, C = rgb(color), pitch = 1.42;
	const cut = points(A, B, (n, i, j, o) => { const V = px[n * 4]! / 255, G = px[n * 4 + 1]! / 255, x = i / q - vw / 2, y = j / q - vh / 2, saw = (u: number) => Math.abs((((u / pitch) % 1) + 1) % 1 - 0.5) * 2, need = 1 - V, e = (pitch * q) / 2, thing = G > 0.5 && px[n * 4 + 2]! < 128, a = thing ? Math.hypot(Math.abs(x) - 4, (y + 26) * 0.9) : y + V * 1.2, b = thing ? Math.atan2(y, Math.abs(x)) * 17 : x * 0.72 + y * 0.72; let s = clamp((need * 1.16 - 0.05 - saw(a)) * e + 0.5); if (need > 0.55) s = Math.max(s, clamp(((need - 0.55) * 1.9 - saw(b)) * e + 0.5)); o[0] = C[0]; o[1] = C[1]; o[2] = C[2]; o[3] = s; });
	g.save(); g.clip(hole(0)); g.drawImage(cut, vx, vy, vw, vh); g.restore(); g.lineWidth = 0.7; g.stroke(hole(0));
	// Paper, ink and light together. The torn edge is a little woolly.
	const d = g.getImageData(0, 0, t.width, t.height).data, see = soften(mask(SW, SH, q, (s) => s.fill(p)), 0.28), F = soften(mask(SW, SH, q, (s) => s.fill(p)), 0.8), n = field(SW, SH, q), tone = field(SW, SH, q); hills(n, r, 0.8, 1); hills(n, r, 2.4, 0.5); hills(tone, r, 24, 0.8); hills(tone, r, 7, 0.4); const lift = field(SW, SH, q); hills(lift, r, 60, 2.6); hills(lift, r, 21, 0.5);
	const paper: Tone = [243, 232, 208], old: Tone = [214, 188, 140];
	for (let i = 0; i < F.a.length; i++) { F.a[i] = F.a[i]! * 0.95 + n.a[i]! * 0.035 + lift.a[i]! + (d[i * 4 + 3]! / 255) * 0.05; see.a[i] = clamp((see.a[i]! - 0.5 + n.a[i]! * 0.2) * 3.4 + 0.5); }
	return solid(F, see, (i) => { const a = (d[i * 4 + 3]! / 255) * clamp(0.93 + tone.a[i]! * 0.16 + n.a[i]! * 0.12), b = blend(paper, old, clamp(0.16 + tone.a[i]! * 0.45)); return [b[0] * (1 - a) + C[0] * a, b[1] * (1 - a) + C[1] * a, b[2] * (1 - a) + C[2] * a]; }, { shine: 0.04, gloss: 8, fill: 0.4 });
}

/* ---------- the postmark ---------- */

const MARK = 41;
/** Letters that run round the ring of a postmark, smaller when there are many. */
function around(m: Ctx, place: string, R: number) {
	const mid = R - 11, chars = letters(up(place)); let size = 11.5; const wide = () => { m.font = font('HM Gothic', size); return chars.reduce((a, ch) => a + m.measureText(ch).width + size * 0.13, 0) / mid; }; while (wide() > 5.1 && size > 4) size *= 0.96;
	const all = wide(), squeeze = Math.min(1, 5.5 / all); return { mid, chars, size, squeeze, arc: all * squeeze };
}
const day = (m: Ctx, date: string, R: number) => pack(m, up(date), 'HM Gothic', (R - 14.5) * 1.62, (R - 14.5) * 1.4, 19, { lead: 1.08 });
/** A round postmark `R` units wide with its waves running off to the right, middle at 0, 0. */
function cancel(g: Ctx, R: number, ring: ReturnType<typeof around>, date: Packed | null, long: number, color: string, r: Rng) {
	g.strokeStyle = g.fillStyle = color; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, R, 0, 6.29); g.stroke(); const inn = R - 14.5; g.lineWidth = 0.9; g.beginPath(); g.arc(0, 0, inn, 0, 6.29); g.stroke();
	// The place runs round the ring, smaller when it is long.
	const { mid, chars, size, squeeze, arc } = ring; let at = -Math.PI / 2 - arc / 2; const half = Math.PI / 2 + at; g.font = font('HM Gothic', size); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
	for (const ch of chars) { const a = ((g.measureText(ch).width + size * 0.13) / mid) * squeeze; at += a / 2; g.save(); g.rotate(at + Math.PI / 2); g.translate(0, -mid); g.scale(squeeze, 1); g.fillText(ch, 0, (11.5 - size) * -0.35); g.restore(); at += a / 2; }
	if (half > -2.2) for (const a of half > -1.45 ? [-0.52, 0, 0.52] : [0]) { g.save(); g.rotate(a); emblem(g, 'star', 0, R - 7.2, 3.1, color); g.restore(); }
	if (date) press(g, date, 0, 0, color); else emblem(g, 'crown', 0, 0, inn * 0.55, color);
	g.lineWidth = 1.55; g.lineCap = 'round'; for (let i = -2; i <= 2; i++) { const x0 = Math.sqrt(R * R - (i * 11) ** 2) + 5 + between(r, 0, 2.5); g.beginPath(); for (let x = x0; x < long; x += 2) { const y = i * 11 + Math.sin((x / 36) * 6.283) * 2.9; if (x === x0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
}

const STAMPS: Record<string, string> = { red: '#a3262a', blue: '#234f86', green: '#2a6646', violet: '#5b3a78', brown: '#744424', black: '#33302f' };
const NOPE = /^(no|none)$/i;

export const postcard: Style = {
	id: 'postcard', name: 'Postcard', free: false, about: 'An old postcard, seen from its written side, with a stamp, a postmark and the picture side of another one behind it.',
	fields: [['to', 'the name and address; each comma starts a new line'], ['from', 'who wrote it, as a signature'], ['place', 'round the postmark, and on the picture'], ['date', 'in the postmark'], ['stamp', 'what it is worth, an emblem, or both: 5 crowns, key; no for none'], ['country', 'the name on the stamp'], ['colour', 'the ink of the stamp: red, blue, green, violet, brown or black', ['red', 'blue', 'green', 'violet', 'brown', 'black']], ['image', 'a picture in your vault, for the picture side', 'picture'], ['view', 'the picture side when you give no picture: lighthouse or mountains; no for none', ['lighthouse', 'mountains', 'no']], ['caption', 'the small print under the message, and the words on the picture; left out, it is the place'], ['title', 'printed at the top'], ['hand', 'old, flowing, scrawl, formal or plain', ['old', 'flowing', 'scrawl', 'formal', 'plain']], ['ink', 'blue, black, brown, red, green or violet', ['blue', 'black', 'brown', 'red', 'green', 'violet']]],
	sample: { fields: { to: 'Miss Nora Finch, The Bakery, 14 Candle Lane, Low Harrow', place: 'Gannet Head', date: '3 Sep 1931', stamp: '5', country: 'Ostrel', from: 'Tilda', title: 'Post Card' }, body: 'Dear Nora,\nThe hotel is as good as they say, and quite empty.\n\nEvery night the lighthouse blinks at our window. Papa counts the flashes and writes them down.\n\nToday I asked the porter. He says there has been **no lamp in it for thirty years**.' },
	make(H, m) { return build(H, m); },
};

function build(H: Handout, m: Ctx) {
	const seed = H.seed, get = (k: string, d = '') => { const v = f(H, k, d).trim(); return NOPE.test(v) ? '' : v; };
	const view = own(VIEWS, f(H, 'view', 'lighthouse'), 'lighthouse'), place = get('place'), date = get('date'), land = get('country', 'Ostrel'), title = get('title', 'Post Card'), caption = get('caption', `No. ${100 + (hash(seed) % 800)}. ${place || view.name}`), color = ink(H, 'blue'), hd = hand(H, 'old'), PRINT = '#4a4434';
	// What the stamp says: an emblem, a number, and what is left is the money.
	const words = f(H, 'stamp', '5').trim().replace(/^yes$/i, '5'), parts = words.split(/\s*,\s*|\s+/).filter(Boolean), mark = parts.find((s) => Object.hasOwn(EMBLEMS, s.toLowerCase())), rest = parts.filter((s) => s !== mark), value = rest.find((s) => /\d/.test(s) && s.length < 9) ?? (rest.length ? '' : '5'), unit = rest.filter((s) => s !== value).join(' '), posted = has(words);
	const box = { x: W - 20 - SW, y: 19 }, inkOf = { dry: 0.45, fine: 0.4, bleed: 0.55, a: 0.94, wet: 0.45 };
	// The heading stands in the middle, or over the message when it is long.
	let T = rows(m, up(title), 'HM News', 152, 21, { weight: 700, track: 0.1, floor: 0.75 }), tx = W / 2; if (T.rows.length > 2) { T = rows(m, up(title), 'HM News', COL, 19, { weight: 700, track: 0.06, floor: 0.66 }); tx = LEFT + COL / 2; }
	const top = title ? 60 + T.extra : 34, C = rows(m, caption, 'HM Fell', COL, 12.5, { italic: true, floor: 0.9 }), foot = 28 + (caption ? 6 + C.extra : 0);
	const big = hd.size * 1.24 * Math.min(1.2, Math.max(0.8, look(H, { family: '', size: 1, color: '' }).size)), to = get('to').split(/\s*[,;]\s*/).filter(Boolean).map((s) => rows(m, s, hd.family, COL - 6, big, { floor: 0.74 })), lines = to.flatMap((R) => R.rows.map((t) => ({ t, size: R.size }))), pitch = lines.length > 5 ? 29 : 39, y0 = 180, rules = (n: number) => y0 + (n - 1) * pitch;
	// Bold is underlined, as people do with a pen.
	const from = get('from'), named = !!from && !/(^|\n)\s*(--|\u2014|\u2013)\s*\S[^\n]*\s*$/.test(H.body), text = [...body(H), ...(named ? [{ k: 'sig' as const, runs: inline(from) }] : [])].map((b) => ({ ...b, runs: b.runs.map(({ b: strong, ...q }) => (strong ? { ...q, u: true } : q)) }));
	const base = look(H, { family: hd.family, size: hd.size * 0.95, lead: hd.lead * 0.82, color, wobble: 1, para: 0, indent: 18, sigFamily: hd.family, sigSize: hd.size * 1.3, hFamily: hd.family, hWeight: 400, hSize: hd.size * 1.25 }); if (named) base.sigFamily = hd.family; const at = (s: number): Look => ({ ...base, size: base.size * s, lead: base.lead! * s, indent: 18 * s, sigSize: base.sigSize! * s, hSize: base.hSize! * s });
	let s = 1, L = base, fl = flow(m, text, L, COL, seed), h = Math.max(HIGH, rules(Math.max(3, lines.length)) + 40 + foot), over: Flow | null = null, overAt = 0;
	while (fl.h > h - top - foot && s > 0.8) { s -= 0.04; L = at(s); fl = flow(m, text, L, COL, seed); }
	if (fl.h > h - top - foot) {
		// The writing goes on below the address. All of it stands on one grid, so a long card can still be cut between lines.
		const lead = L.lead!; let y = 0; const all = fl.lines.map((l) => { const d = y - l.y, n = { ...l, y, items: l.items.map((i) => ({ ...i, y: i.y + d })) }; y += Math.ceil((l.h - 0.01) / lead) * lead; return n; });
		overAt = top + Math.ceil((rules(Math.max(1, lines.length)) + 32 - top) / lead) * lead;
		const split = () => { const n = all.findIndex((l) => l.y + l.h > h - top - foot); return n < 0 ? all.length : Math.max(1, n); }, room = () => { const n = split(), last = all[all.length - 1]!; return n === all.length || last.y + last.h - all[n]!.y <= h - overAt - foot; };
		while (!room()) h += lead; const n = split(), cut = all[n]?.y ?? 0; fl = { ...fl, lines: all.slice(0, n) }; if (n < all.length) over = { ...fl, lines: all.slice(n).map((l) => ({ ...l, y: l.y - cut, items: l.items.map((i) => ({ ...i, y: i.y - cut })) })) };
	}
	// The picture side: how far it looks out above the written card, and how much it leans.
	const show = !!H.pic || has(f(H, 'view', 'yes')), tall = !!H.pic && H.pic.height > H.pic.width * 1.1, bw = tall ? HIGH : W, bh = tall ? W : HIGH, out = H.pic ? (tall ? 226 : 196) : 150, r0 = rng(seed + ':lie'), lean = -between(r0, 0.07, 0.1), bx = W / 2 + (tall ? 60 : 16), by = bh / 2 - out, turn = ([x, y]: readonly [number, number]) => [bx + x * Math.cos(lean) - y * Math.sin(lean), by + x * Math.sin(lean) + y * Math.cos(lean)] as const;
	const ends = show ? ([[-bw / 2, -bh / 2], [bw / 2, -bh / 2], [bw / 2, bh / 2], [-bw / 2, bh / 2]] as const).map(turn) : [], x0 = Math.min(0, ...ends.map((p) => p[0])), y1 = Math.min(0, ...ends.map((p) => p[1])), x1 = Math.max(W, ...ends.map((p) => p[0])), low = Math.max(h, ...ends.map((p) => p[1])), OX = M - x0, OY = M - y1;
	const cuts = gaps({ top: OY + top, f: fl }, ...(over ? [{ top: OY + overAt, f: over }] : [])).filter((q) => q.y > OY + (lines.length ? rules(lines.length) + 14 : box.y + SH + 8) && q.y < OY + h - 60);
	const ring = around(m, place || land || 'Post', MARK), on = date ? day(m, date, MARK) : null, says = label(m, land, value, unit), small = (q: Packed | null) => !!q && q.R.size * q.s < 5.4;
	const tight = [...(place && ring.size * ring.squeeze < 6 ? ['the place'] : []), ...(small(on) ? ['the date'] : []), ...(small(says.land) ? ['the country'] : []), ...(small(says.unit ?? says.sum) ? ['the worth of the stamp'] : [])];
	return { w: Math.ceil(x1 - x0 + M * 2), h: low - y1 + M * 2, cuts, ...(posted && tight.length ? { note: `Too long to read in the postmark or on the stamp: ${tight.join(', ')}. Use fewer words there.` } : {}), paint: (c: Ctx, k: number) => {
		c.save(); c.translate(OX, OY); let back: Path2D | null = null;
		if (show) {
			const B = 13, w = bw - B * 2, g = bh - B * 2, kk = Math.min(3, k), pic = keep(`card picture ${H.pic ? idOf(H.pic) : view.name} ${w} ${g} ${kk} ${seed}`, [], () => { const t = H.pic ? theirs(H.pic, w, g, kk) : scene(view, w, g, kk, seed); printed(t, w, g, kk, seed, !!H.pic); return t; }), t = newCanvas(pic.width, pic.height); const words = H.pic ? get('caption') : get('caption') || place || view.name, z = t.getContext('2d')!; z.drawImage(pic, 0, 0); z.scale(kk, kk);
			if (words) { const N = rows(m, words, 'HM Fell', H.pic ? w - 60 : 250, 29, { italic: true, floor: 0.5 }); z.save(); z.shadowColor = 'rgba(40,30,30,0.6)'; z.shadowBlur = 2 * kk; z.shadowOffsetX = z.shadowOffsetY = 0.7 * kk; put(z, N, 22, 36, '#fbf2dc'); z.restore(); }
			c.save(); c.translate(bx, by); c.rotate(lean); c.translate(-bw / 2, -bh / 2);
			const p = board(c, bw, bh, seed + ':back', { base: '#efe6d0', dark: '#80623c', tooth: 0.3, age: 0.6, fine: 1, bow: 1.5 }, () => { lay(c, t, B, B, w, g); c.strokeStyle = 'rgba(80,60,40,0.25)'; c.lineWidth = 0.5; c.strokeRect(B, B, w, g); });
			c.restore(); back = new Path2D(); back.addPath(p, new DOMMatrix().translate(bx, by).rotate((lean * 180) / Math.PI).translate(-bw / 2, -bh / 2));
		}
		const r = rng(seed + ':written');
		const cast = back; board(c, W, h, seed, { base: '#f1e5ca', dark: '#84632f', tooth: 0.75, age: 1, fine: 1.6, stain: true, crease: true, ...(isFlat() && cast ? { under: () => { c.save(); c.clip(cast); c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = 8 * k; c.shadowOffsetY = -1 * k; c.fillStyle = '#000'; c.fillRect(1, 1, W - 2, h - 2); c.restore(); } } : {}) }, () => {
			inked(c, W, h, seed + ':print', { dry: 0.45, fine: 0.75, bleed: 0.2, a: 0.9 }, (g) => {
				if (title) { put(g, T, tx, 40, PRINT, { align: 'center' }); }
				const d0 = top - 8, d1 = h - 24; g.fillStyle = g.strokeStyle = PRINT; g.lineWidth = 0.9; g.beginPath(); g.moveTo(W / 2, d0 + 5); g.lineTo(W / 2, d1 - 5); g.stroke(); for (const y of [d0, d1]) { g.beginPath(); g.moveTo(W / 2, y - 5); g.lineTo(W / 2 + 2.6, y); g.lineTo(W / 2, y + 5); g.lineTo(W / 2 - 2.6, y); g.closePath(); g.fill(); }
				const n = over ? lines.length : Math.max(4, lines.length); g.lineWidth = 0.75; for (let i = 0; i < n; i++) { const y = rules(i + 1) + 5; if (!over && i >= lines.length && y > h - 30) break; g.beginPath(); g.moveTo(RIGHT, y); g.lineTo(RIGHT + COL, y); g.stroke(); }
				if (caption) put(g, C, LEFT, h - 20, PRINT, { up: true });
				const by = rows(m, `Printed in ${land}`, 'HM Fell', COL, 12.5, { italic: true, floor: 0.9 }); if (land && !over && by.rows.length === 1) put(g, by, RIGHT + COL, h - 20, PRINT, { align: 'right', up: true });
				if (!posted) { g.lineWidth = 0.9; g.strokeRect(box.x + 8, box.y + 4, SW - 14, SH - 18); put(g, rows(m, 'Place stamp here', 'HM Fell', 62, 13, { italic: true, floor: 0.95 }), box.x + 1 + SW / 2, box.y + 46, PRINT, { align: 'center' }); }
			});
			inked(c, W, h, seed + ':pen', inkOf, (g) => {
				write(g, fl, LEFT, top, L, r);
				lines.forEach(({ t, size }, i) => { g.font = font(hd.family, size); const w = g.measureText(t).width, x = RIGHT + 4 + Math.max(0, Math.min(i * 10, COL - 8 - w)), y = rules(i + 1); g.save(); g.translate(x, y); g.rotate(between(r, -0.012, 0.002)); line(g, t, 0, 0, hd.family, size, color); g.restore(); });
				if (over) { const y = overAt - 5; g.strokeStyle = color; g.lineWidth = 1; g.lineCap = 'round'; g.beginPath(); g.moveTo(RIGHT, y + 1); g.bezierCurveTo(RIGHT + COL * 0.3, y - 2.4, RIGHT + COL * 0.7, y + 2, RIGHT + COL, y - 1.4); g.stroke(); write(g, over, RIGHT, overAt, L, r); }
			});
		});
		let edge: Path2D | null = null; const tip = between(r, -0.035, 0.035);
		if (posted) { c.save(); c.translate(box.x + SW / 2, box.y + SH / 2); c.rotate(tip); c.translate(-SW / 2, -SH / 2); const p = stuck(c, tint(H, STAMPS, 'red'), (mark ?? 'moth').toLowerCase(), says, [land, value, unit].join('\n'), seed); edge = new Path2D(); edge.addPath(p, new DOMMatrix().translate(box.x + SW / 2, box.y + SH / 2).rotate((tip * 180) / Math.PI).translate(-SW / 2, -SH / 2)); c.restore(); }
		if (posted && !(NOPE.test(f(H, 'place')) && NOPE.test(f(H, 'date')))) {
			const R = MARK, x = box.x - R - 7 + between(r, -2, 2), y = 66 + between(r, -3, 5), rot = between(r, -0.13, 0.06);
			inked(c, W, 170, seed + ':mark', { dry: 0.95, fine: 0.7, bleed: 0.35, a: 0.86 }, (g) => { g.save(); g.translate(x, y); g.rotate(rot); cancel(g, R, ring, on, W - x + 6, '#26221f', r); g.restore(); if (edge) { g.save(); g.globalCompositeOperation = 'destination-out'; g.translate(0.5, 0.9); g.lineWidth = 1.2; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.stroke(edge); g.restore(); } });
		}
		c.restore();
	} };
}
