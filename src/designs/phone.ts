/** A present-day phone lying on the table, with a conversation on its lit screen. */
import { body, f, has, look, M, num, tint, zoom, type Handout, type Style } from '../kit';
import { duotone, hooded, isFlat, mix, newCanvas, rgb, rgba, settle, shade, type Pic } from '../paper';
import { inline, plain, type Block } from '../parse';
import type { Cut } from '../pdf';
import { keep } from '../keep';
import { field, hills } from '../relief';
import { between, pick, rng, type Rng } from '../rng';
import { flow, font, letters, line, paintFlow, put, rows, type Ctx, type Flow, type Look } from '../text';

/* ---------- the words ---------- */

/** One thing in the conversation: a message from either side, or a line in the middle. */
interface Say { k: 'in' | 'out' | 'mid'; t: string; pic?: boolean }
const PHOTO = /^!?\[(?:photo|picture|image|pic)\]$|^!\[\[[^\]]*\]\]$|^!\[[^\]]*\]\([^)]*\)$/i;
/** Reads the text line by line: ">" was sent from this phone, "[21:14]" and "--- Today" stand in the middle, and an empty line starts a new bubble. */
function talk(src: string): Say[] {
	const out: Say[] = []; let open = false;
	for (const raw of src.replace(/%%[\s\S]*?%%/g, '').split('\n')) {
		const l = raw.trim(), mine = l.startsWith('>'), t = l.replace(/^(?:>\s?)+/, '').trim(), pic = PHOTO.test(t), mid = pic ? null : /^-{3,}\s*(.*?)[\s-]*$/.exec(l) ?? /^\[([^[\]]+)\]$/.exec(l), last = out[out.length - 1], k = mine ? 'out' : 'in';
		if (!t) { open = false; continue; }
		if (mid) { out.push({ k: 'mid', t: mid[1]!.trim() }); open = false; } else if (pic) { out.push({ k, t: '', pic }); open = false; } else if (open && last?.k === k) last.t += '\n' + t; else { out.push({ k, t }); open = true; }
	}
	return out;
}

/* ---------- the screen ---------- */

interface Skin { back: string; bar: string; line: string; text: string; dim: string; them: string; themText: string; field: string; bad: string; hi: string; hide: string; board: string; key: string; key2: string }
const DARK: Skin = { back: '#08090b', bar: '#111317', line: 'rgba(255,255,255,0.09)', text: '#f3f4f6', dim: '#969ca6', them: '#272a30', themText: '#f1f2f4', field: '#1b1e23', bad: '#ff6259', hi: '#a87400', hide: '#5d636e', board: '#17191d', key: '#42464f', key2: '#2b2e35' };
const LIGHT: Skin = { back: '#fbfbfc', bar: '#f1f2f5', line: 'rgba(0,0,0,0.11)', text: '#14161a', dim: '#676d77', them: '#e6e8ed', themText: '#14161a', field: '#ffffff', bad: '#c92a22', hi: '#ffd83d', hide: '#3a3e46', board: '#d3d6dc', key: '#ffffff', key2: '#b3b8c1' };
const SENT: Record<string, string> = { blue: '#2a68dd', green: '#1a7f4b', violet: '#7149d3', orange: '#b8590f', red: '#c23432', pink: '#c23a78', grey: '#5a616c' };

interface Bit { k: Say['k']; x: number; y: number; w: number; h: number; first: boolean; last: boolean; fl?: Flow; t?: string; pic?: boolean }
const SIZE = 15.5, LEAD = 20.5;
/** Sets every message at `s` times the usual size on a screen `w` wide. */
function set(m: Ctx, H: Handout, says: Say[], w: number, s: number, skin: Skin, status: string, air = 0): { bits: Bit[]; h: number; L: Look; px: number; py: number } {
	const L: Look = { ...look({ ...H, fields: { ...H.fields, size: '100' } }, { family: 'HM Sans', size: SIZE * s, lead: LEAD * s, color: skin.themText, para: 7 * s, hSize: 17.5 * s, hWeight: 700, sigFamily: 'HM Sans', sigSize: SIZE * s, sigAlign: 'left' }) };
	if (L.family === 'HM Runic') L.family = L.hFamily = 'HM Runic", "HM Sans'; // figures and marks come from the second
	const px = 13 * s, py = 7.6 * s, side = 12, most = w * 0.77 - px * 2, bits: Bit[] = []; let y = 0;
	says.forEach((q, i) => {
		const a = says[i - 1], b = says[i + 1], first = a?.k !== q.k, last = b?.k !== q.k;
		if (q.k === 'mid') { y += i ? 15 * s + air : 0; const t = plain(inline(q.t)); if (t) { const R = rows(m, t, 'HM Sans', w - 60, 11.8 * s, { floor: 0.9, lead: 1.3 }); bits.push({ k: q.k, x: w / 2, y, w: 0, h: 14 * s + R.extra, first, last, t }); y += 14 * s + R.extra; } y += 6 * s; return; }
		y += !a ? 0 : a.k === 'mid' ? 5 * s + air * 0.4 : first ? 11 * s + air : 3 * s;
		let bw: number, bh: number, fl: Flow | undefined;
		if (q.pic) { const r = Math.max(0.72, Math.min(1.5, H.pic ? H.pic.width / H.pic.height : 1.15)); bw = r >= 1 ? w * 0.68 : w * 0.52; bh = bw / r; }
		else {
			const bs: Block[] = body({ ...H, body: q.t }).map((z) => (z.k === 'sig' ? { ...z, k: 'p', runs: [{ t: '\u2013 ' }, ...z.runs] } : z));
			fl = flow(m, bs, L, most, H.seed + i); fl.w = Math.max(6 * s, ...fl.lines.flatMap((l) => l.items.map((o) => o.x + o.w))); bw = fl.w + px * 2; bh = fl.h + py * 2;
		}
		const lost = q.k === 'out' && !says.slice(i + 1).some((z) => z.k === 'out') && has(status), bad = lost && /^not/i.test(status);
		bits.push({ k: q.k, x: q.k === 'out' ? w - side - bw - (bad ? 25 : 0) : side, y, w: bw, h: bh, first, last, ...(fl ? { fl } : { pic: true }) }); y += bh;
		if (lost) { const R = rows(m, status, 'HM Sans', w * 0.7, 11.5 * s, { floor: 0.95 }); bits.push({ k: 'mid', x: -1, y: y + 4 * s, w: 0, h: 14 * s + R.extra, first, last, t: status }); y += 17 * s + R.extra; }
	});
	return { bits, h: y, L, px, py };
}

/** A bubble: round, with the corner next to its writer drawn in. */
function bubble(x: number, y: number, w: number, h: number, R: number, mine: boolean, first: boolean, last: boolean): Path2D {
	const p = new Path2D(), r = Math.min(R, h / 2, w / 2), s = Math.min(5, r), a = mine ? r : first ? r : s, b = mine ? (first ? r : s) : r, c = mine ? s : r, d = mine ? r : s;
	p.roundRect(x, y, w, h, [a, b, last ? c : mine ? s : r, last ? d : mine ? r : s]); return p;
}

/** The picture in the round frame: the writer's own, a stranger, or the first letter of the name. */
function face(g: Ctx, x: number, y: number, R: number, pic: Pic | null, name: string, skin: Skin) {
	g.save(); g.beginPath(); g.arc(x, y, R, 0, 6.2832); g.clip();
	if (pic) { g.fillStyle = '#fff'; g.fillRect(x - R, y - R, R * 2, R * 2); const s = Math.max((R * 2) / pic.width, (R * 2) / pic.height); g.imageSmoothingQuality = 'high'; g.drawImage(pic, x - (pic.width * s) / 2, y - R - (pic.height * s - R * 2) * 0.24, pic.width * s, pic.height * s); }
	else {
		const tone = pick(rng(name + ':face'), ['#5a6b86', '#6f5f86', '#4f7a74', '#86635a', '#6d7450']), up = g.createLinearGradient(0, y - R, 0, y + R); up.addColorStop(0, mix(tone, '#ffffff', 0.22)); up.addColorStop(1, mix(tone, '#000000', 0.12)); g.fillStyle = up; g.fillRect(x - R, y - R, R * 2, R * 2);
		const one = letters(name.trim())[0] ?? ''; g.fillStyle = 'rgba(255,255,255,0.94)';
		if (/\p{L}/u.test(one)) line(g, one.toUpperCase(), x, y + R * 0.37, 'HM Sans', R * 1.02, 'rgba(255,255,255,0.96)', { align: 'center', weight: 700 });
		else { g.beginPath(); g.arc(x, y - R * 0.2, R * 0.36, 0, 6.2832); g.fill(); g.beginPath(); g.ellipse(x, y + R * 0.92, R * 0.68, R * 0.62, 0, 0, 6.2832); g.fill(); }
	}
	g.restore(); g.strokeStyle = skin.line; g.lineWidth = 0.7; g.beginPath(); g.arc(x, y, R, 0, 6.2832); g.stroke();
}

/** Signal, wireless and battery, from the right. */
function statusBar(g: Ctx, w: number, y: number, battery: number, signal: string, skin: Skin) {
	let x = w - 31; const lv = Math.max(0, Math.min(1, battery / 100)), low = battery <= 20;
	g.fillStyle = rgba(skin.text, 0.45); g.beginPath(); g.roundRect(x, y - 1.9, 1.8, 4.6, 0.9); g.fill(); x -= 24.4;
	g.strokeStyle = rgba(skin.text, 0.5); g.lineWidth = 1.1; g.beginPath(); g.roundRect(x, y - 5, 23, 10.8, 3.4); g.stroke(); g.fillStyle = low ? '#f2473f' : skin.text; g.beginPath(); g.roundRect(x + 1.8, y - 3.2, Math.max(1.8, 19.4 * lv), 7.2, 1.9); g.fill();
	const pc = `${Math.round(battery)}%`; g.font = font('HM Sans', 11.4, 400); const pw = g.measureText(pc).width; line(g, pc, x - 5 - pw, y + 4.4, 'HM Sans', 11.4, low ? skin.bad : skin.text); x -= pw + 5 + 20;
	const off = /^(no|none|0)/i.test(signal), bars = off ? 0 : /^(weak|low|1)/i.test(signal) ? 1 : 4;
	g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.strokeStyle = rgba(skin.text, off || (bars < 2 && i > 0) ? 0.28 : 1); g.lineWidth = 1.7; g.beginPath(); g.arc(x + 7, y + 4.6, 2.6 + i * 3.4, -2.3, -0.84); g.stroke(); } g.fillStyle = rgba(skin.text, off ? 0.28 : 1); g.beginPath(); g.arc(x + 7, y + 4.3, 1.2, 0, 6.2832); g.fill();
	x -= 21; for (let i = 0; i < 4; i++) { g.fillStyle = rgba(skin.text, i < bars ? 1 : 0.28); const bh = 3.6 + i * 2.3; g.beginPath(); g.roundRect(x + i * 4.3, y + 5.6 - bh, 2.9, bh, 0.9); g.fill(); }
}

/** A handset, for the button that calls. */
function handset(g: Ctx, x: number, y: number, s: number, color: string) {
	g.save(); g.translate(x, y); g.rotate(-2.36); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = s * 0.2; g.beginPath(); g.arc(0, -s * 0.52, s * 0.86, 0.62, 2.52); g.stroke();
	for (const q of [-1, 1]) { g.save(); g.translate(q * s * 0.6, s * 0.02); g.rotate(-q * 0.22); g.beginPath(); g.roundRect(-s * 0.21, -s * 0.24, s * 0.42, s * 0.44, s * 0.1); g.fill(); g.restore(); } g.restore();
}

/** The letters to tap, `w` wide, with the keys put away under the last row. */
function board(g: Ctx, w: number, y: number, u: number, skin: Skin) {
	g.fillStyle = skin.board; g.fillRect(0, y, w, 260 * u); g.fillStyle = skin.line; g.fillRect(0, y, w, 0.8);
	const gap = 5.4 * u, side = 4 * u, kw = (w - side * 2 - gap * 9) / 10, kh = 39 * u, key = (x: number, row: number, kws: number, t: string, plainKey = true, size = 19.5) => { const Y = y + 9 * u + row * (kh + 9.5 * u); g.fillStyle = 'rgba(0,0,0,0.32)'; g.beginPath(); g.roundRect(x, Y + 1.1, kws, kh, 5.2 * u); g.fill(); g.fillStyle = plainKey ? skin.key : skin.key2; g.beginPath(); g.roundRect(x, Y, kws, kh, 5.2 * u); g.fill(); if (t) line(g, t, x + kws / 2, Y + kh / 2 + size * u * 0.355, 'HM Sans', size * u, skin.text, { align: 'center' }); return Y + kh / 2; };
	[...'qwertyuiop'].forEach((t, i) => key(side + i * (kw + gap), 0, kw, t)); [...'asdfghjkl'].forEach((t, i) => key(side + (i + 0.5) * (kw + gap), 1, kw, t)); [...'zxcvbnm'].forEach((t, i) => key(side + (i + 1.5) * (kw + gap), 2, kw, t));
	const wide = kw * 1.28, my = key(side, 2, wide, '', false), X = w - side - wide; key(X, 2, wide, '', false); g.strokeStyle = skin.text; g.lineWidth = 1.5 * u; g.lineJoin = 'round'; g.lineCap = 'round';
	const a = side + wide / 2, b = X + wide / 2 + u; g.beginPath(); g.moveTo(a, my - 7.5 * u); g.lineTo(a + 7.5 * u, my + 0.5 * u); g.lineTo(a + 3.6 * u, my + 0.5 * u); g.lineTo(a + 3.6 * u, my + 6.5 * u); g.lineTo(a - 3.6 * u, my + 6.5 * u); g.lineTo(a - 3.6 * u, my + 0.5 * u); g.lineTo(a - 7.5 * u, my + 0.5 * u); g.closePath(); g.stroke();
	g.beginPath(); g.moveTo(b - 10 * u, my); g.lineTo(b - 4.5 * u, my - 6 * u); g.lineTo(b + 8 * u, my - 6 * u); g.lineTo(b + 8 * u, my + 6 * u); g.lineTo(b - 4.5 * u, my + 6 * u); g.closePath(); g.moveTo(b - 1.4 * u, my - 2.6 * u); g.lineTo(b + 3.8 * u, my + 2.6 * u); g.moveTo(b + 3.8 * u, my - 2.6 * u); g.lineTo(b - 1.4 * u, my + 2.6 * u); g.stroke();
	const n = kw * 1.75; key(side, 3, n, '123', false, 14.5); key(side + n + gap, 3, kw, ',', true, 17); key(side + n + kw + gap * 2, 3, w - side * 2 - n * 2 - kw * 2 - gap * 4, ''); key(w - side - n - gap - kw, 3, kw, '.', true, 17); const ry = key(w - side - n, 3, n, '', false), rx = w - side - n / 2;
	g.beginPath(); g.moveTo(rx + 7 * u, ry - 5.5 * u); g.lineTo(rx + 7 * u, ry + 1.5 * u); g.lineTo(rx - 7 * u, ry + 1.5 * u); g.moveTo(rx - 2.8 * u, ry - 2.7 * u); g.lineTo(rx - 7 * u, ry + 1.5 * u); g.lineTo(rx - 2.8 * u, ry + 5.7 * u); g.stroke();
}
const BOARD = 226; // how high it is on the usual phone

/** Stands in for a photo in the messages: somebody at the end of a dark passage, taken by a shaking hand. */
const passage = (seed: string) => { const r = rng(seed + ':passage'); return keep('passage', [r], () => dim(r)); };
function dim(r: Rng): HTMLCanvasElement {
	const w = 260, h = 226, t = newCanvas(w, h), g = t.getContext('2d')!, X = w * 0.53, Y = h * 0.44, dw = 25, dh = 47, quad = (p: number[], from: string, to: string, x0: number, y0: number, x1: number, y1: number) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, from); q.addColorStop(1, to); g.fillStyle = q; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!); g.fill(); };
	const L = X - 46, R = X + 46, T = Y - 62, B = Y + 62; g.fillStyle = '#07090b'; g.fillRect(0, 0, w, h);
	quad([0, -40, L, T, L, B, 0, h + 50], '#0a0d0e', '#3c4642', 0, 0, L, 0); quad([w, -40, R, T, R, B, w, h + 50], '#080a0c', '#2f3836', w, 0, R, 0); quad([-30, 0, w + 30, 0, R, T, L, T], '#07090a', '#29312f', 0, 0, 0, T); quad([-60, h + 20, w + 60, h + 20, R, B, L, B], '#0b0d0d', '#5a645c', 0, h, 0, B); quad([L, T, R, T, R, B, L, B], '#56615b', '#434c47', L, T, R, B);
	for (const [x, a] of [[L * 0.3, 0.5], [L * 0.72, 0.62], [w - (w - R) * 0.45, 0.55]] as const) { const e = Math.abs(x < X ? (L - x) / L : (x - R) / (w - R)), hh = 1 + e * 1.7; quad([x - 7 * hh, Y - 40 * hh, x + 5 * hh, Y - 38 * hh, x + 5 * hh, Y + 62 * hh, x - 7 * hh, Y + 66 * hh], '#050607', `rgba(20,25,25,${a})`, x - 8, 0, x + 8, 0); }
	const glow = g.createRadialGradient(X, Y, 6, X, Y, 150); glow.addColorStop(0, 'rgba(216,232,214,0.75)'); glow.addColorStop(0.25, 'rgba(170,192,178,0.26)'); glow.addColorStop(1, 'rgba(120,140,140,0)'); g.fillStyle = '#e4eee0'; g.fillRect(X - dw, B - dh * 2.25, dw * 2, dh * 2.25);
	quad([X - dw, B, X + dw, B, X + dw * 3.4, h, X - dw * 3.4, h], 'rgba(224,236,218,0.62)', 'rgba(190,206,190,0)', 0, B, 0, h);
	const fig = new Path2D(), F = B + 5; fig.moveTo(X - 17, F); fig.bezierCurveTo(X - 13, F - 26, X - 12, F - 48, X - 15, F - 66); fig.bezierCurveTo(X - 14, F - 74, X - 8, F - 77, X - 7, F - 80); fig.bezierCurveTo(X - 9, F - 92, X - 4, F - 101, X + 1, F - 103); fig.bezierCurveTo(X + 7, F - 100, X + 10, F - 91, X + 8, F - 80); fig.bezierCurveTo(X + 9, F - 77, X + 15, F - 74, X + 16, F - 65); fig.bezierCurveTo(X + 13, F - 46, X + 14, F - 24, X + 19, F); fig.closePath();
	quad([X - 17, F - 3, X + 19, F - 3, X + 46, h, X - 52, h], 'rgba(4,6,6,0.82)', 'rgba(4,6,6,0.25)', 0, B, 0, h); g.save(); g.globalCompositeOperation = 'screen'; g.fillStyle = glow; g.fillRect(0, 0, w, h); g.restore(); g.fillStyle = '#080a0a'; g.fill(fig);
	// Out of focus, crooked and full of noise, as such pictures are.
	const u = newCanvas(w * 0.55, h * 0.55), v = u.getContext('2d')!; v.imageSmoothingQuality = 'high'; v.translate(u.width / 2, u.height / 2); v.rotate(-0.045); v.scale(0.62, 0.62); v.drawImage(t, -w / 2, -h / 2); const out = newCanvas(w, h), o = out.getContext('2d')!; o.imageSmoothingQuality = 'high'; o.drawImage(u, 0, 0, w, h); const im = o.getImageData(0, 0, w, h), D = im.data;
	for (let i = 0; i < D.length; i += 4) { const e = (r() + r() - 1) * 20, c = (r() - 0.5) * 9; D[i] = D[i]! + e + c; D[i + 1] = D[i + 1]! + e; D[i + 2] = D[i + 2]! + e - c; } o.putImageData(im, 0, 0); return out;
}

/* ---------- the thing itself ---------- */

const CURVE = 2.35; // how square the corners are: a circle is 2
/** A box with the soft corners of a modern case. */
function pebble(x: number, y: number, w: number, h: number, R: number): Path2D {
	const p = new Path2D(), n = 18, e = 2 / CURVE, pts: [number, number][] = [];
	for (const [cx, cy, sx, sy, back] of [[x + w - R, y + R, 1, -1, 1], [x + w - R, y + h - R, 1, 1, 0], [x + R, y + h - R, -1, 1, 1], [x + R, y + R, -1, -1, 0]] as const) for (let i = 0; i <= n; i++) { const t = ((back ? n - i : i) / n) * 1.5708; pts.push([cx + sx * R * Math.pow(Math.cos(t), e), cy + sy * R * Math.pow(Math.sin(t), e)]); }
	pts.forEach(([a, b], i) => (i ? p.lineTo(a, b) : p.moveTo(a, b))); p.closePath(); return p;
}

/** What polished things mirror: a tall window up on the left, a pale wall on the right, a dark table all round. */
const room = (x: number, y: number, z: number, tight: number) => {
	const key = Math.max(0, x * -0.5 - y * 0.6 + z * 0.625), wall = Math.max(0, x * 0.7 + y * 0.36 + z * 0.62), low = Math.max(0, x * -0.24 + y * 0.8 + z * 0.55);
	return 0.06 + 0.15 * Math.max(0, z) + 3.3 * Math.pow(key, 8 * tight) + 0.5 * Math.pow(wall, 12 * tight) + 0.22 * Math.pow(low, 14 * tight);
};

const RIM = 6, EDGE = 12.4; // the metal, and where the screen starts
/** The metal frame and the black border of the glass, lit point by point. The corners are drawn finer, so they stay smooth. */
function shell(c: Ctx, x: number, y: number, w: number, h: number, R: number, k: number, metal: string, r: Rng) {
	const C = rgb(metal).map((v) => Math.pow(v / 255, 2.2)), f1 = r() * 6, f2 = r() * 6, ant = R + 15, o = 1, deep = EDGE + 1.5, step = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
	const patch = (u0: number, v0: number, pw: number, ph: number, q: number) => c.drawImage(keep(`phone ${metal} ${f1} ${f2} ${w} ${h} ${R} ${u0} ${v0} ${pw} ${ph} ${q}`, [], () => piece(u0, v0, pw, ph, q)), x + u0, y + v0, Math.max(1, Math.ceil(pw * q)) / q, Math.max(1, Math.ceil(ph * q)) / q);
	const piece = (u0: number, v0: number, pw: number, ph: number, q: number) => {
		const W = Math.max(1, Math.ceil(pw * q)), H = Math.max(1, Math.ceil(ph * q)), t = newCanvas(W, H), g = t.getContext('2d')!, im = g.createImageData(W, H), D = im.data;
		for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
			const u = u0 + (i + 0.5) / q, v = v0 + (j + 0.5) / q, bx = Math.min(u, w - u), by = Math.min(v, h - v), sx = u < w / 2 ? -1 : 1, sy = v < h / 2 ? -1 : 1; let d: number, ox = 0, oy = 0;
			if (bx < R && by < R) { const a = R - bx, b = R - by, m = Math.pow(Math.pow(a, CURVE) + Math.pow(b, CURVE), 1 / CURVE), ga = Math.pow(a / m, CURVE - 1), gb = Math.pow(b / m, CURVE - 1), gl = Math.hypot(ga, gb); d = (R - m) / gl; ox = (sx * ga) / gl; oy = (sy * gb) / gl; } else if (bx < by) { d = bx; ox = sx; } else { d = by; oy = sy; }
			const al = Math.min(1, d * q + 0.5); if (al <= 0 || d > deep) continue;
			const n = (j * W + i) * 4, sway = 1 + 0.2 * Math.sin((u * 0.8 + v) * 0.0125 + f1) + 0.1 * Math.sin((u - v) * 0.033 + f2), slope = (T: number, tight: number) => { const z = Math.sqrt(1 - T * T); return room(2 * z * T * ox, 2 * z * T * oy, 2 * z * z - 1, tight); };
			// Metal: rolled at the outside, a slight crown on top, a cut edge next to the glass. Then a thin gap, then glass that bends down at its rim.
			const roll = Math.max(0, 1 - d / 4.3), cut = step(RIM - 1.05, RIM - 0.75, d), T = Math.pow(roll, 1.35) * (1 - cut) - 0.6 * cut, gap = by > R ? Math.min(Math.abs(v - ant), Math.abs(h - v - ant)) : bx > R ? Math.min(Math.abs(u - ant - 8), Math.abs(w - u - ant - 8)) : 9;
			const metalL = slope(T, 1 + cut) * sway * (1 + cut * 0.5) * (1 + 0.045 * Math.sin(d * 21)) * (1 - 0.5 * step(1.15, 0.75, gap)), in2 = Math.max(0, 1 - (d - RIM - 0.5) / 2.3), G = 0.62 * Math.pow(Math.min(1, in2), 1.5), glassL = 0.0014 + (G > 0 ? slope(G, 2) * (0.035 + 0.6 * Math.pow(1 - Math.sqrt(1 - G * G), 1.2)) * sway * Math.min(1, G * 7) : 0), hole = step(RIM - 0.12, RIM + 0.06, d), glass = step(RIM + 0.42, RIM + 0.6, d);
			for (let e = 0; e < 3; e++) { const L = metalL * C[e]! * 2.3 * (1 - hole) + 0.0012 * hole * (1 - glass) + glassL * glass; D[n + e] = 255 * Math.pow(L < 0.6 ? L : 1 - 0.4 * Math.exp(-(L - 0.6) / 0.4), 0.4545); }
			D[n + 3] = al * 255;
		}
		g.putImageData(im, 0, 0); return t;
	};
	const s = Math.ceil((R + 2) * k) / k, f = Math.min(8, Math.max(3, k * 2)), e = Math.min(4, Math.max(2, k)); c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
	for (const [a, b] of [[-o, -o], [w - s, -o], [-o, h - s], [w - s, h - s]] as const) patch(a, b, s + o, s + o, f);
	patch(s, -o, w - s * 2, deep + o, e); patch(s, h - deep, w - s * 2, deep + o, e); patch(-o, s, deep + o, h - s * 2, e); patch(w - deep, s, deep + o, h - s * 2, e); c.restore();
}

/** The keys on its sides, seen from above as slivers of metal. */
function keys(c: Ctx, x: number, y: number, w: number, h: number, metal: string) {
	for (const [right, at, len] of [[true, 0.255, 62], [false, 0.215, 40], [false, 0.285, 40]] as const) {
		const X = right ? x + w - 2 : x - 1.7, Y = y + h * at, g = c.createLinearGradient(X, 0, X + 3.7, 0), a = mix(metal, '#000000', 0.62), b = mix(metal, '#ffffff', right ? 0.12 : 0.6); g.addColorStop(0, right ? a : mix(metal, '#000000', 0.3)); g.addColorStop(right ? 0.72 : 0.3, b); g.addColorStop(1, right ? mix(metal, '#000000', 0.5) : a);
		c.fillStyle = g; c.beginPath(); c.roundRect(X, Y, 3.7, len, 1.5); c.fill(); c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(X, Y + len - 1.6, 3.7, 1.2); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(X, Y + 0.6, 3.7, 0.7);
	}
}

/** The room in the glass: a window, out of focus, and the grease of a thumb that shows where the light falls. */
function sheen(c: Ctx, x: number, y: number, w: number, h: number, p: Path2D, r: Rng, a: number) {
	const pic = keep(`sheen ${w} ${h} ${a}`, [r], () => {
	const q = 0.9, F = field(w, h, q), G = field(w, h, q), t = newCanvas(F.W, F.H), g = t.getContext('2d')!, im = g.createImageData(F.W, F.H), D = im.data, soft = (v: number) => { const s = v < 0 ? 0 : v > 1 ? 1 : v; return s * s * (3 - 2 * s); };
	hills(F, r, 90, 1); hills(F, r, 26, 0.6); hills(G, r, 9, 1); hills(G, r, 3, 0.6);
	// Seen at a slant: its bars lean, and draw together towards the bottom.
	const X0 = w * between(r, 0.02, 0.12), lean = between(r, 0.34, 0.46), prints = Array.from({ length: 4 }, () => [between(r, 0.2, 0.86) * w, between(r, 0.42, 0.9) * h, between(r, -0.6, 0.6), between(r, 11, 15)] as const), swipe = Array.from({ length: 5 }, () => [between(r, 0, 1) * w, between(r, 0.2, 0.95) * h, between(r, -1.1, -0.35), between(r, 50, 130), between(r, 6, 13)] as const);
	const fold = (v: number, n: number) => { const e = ((v % (2 * n)) + 2 * n) % (2 * n); return e < n ? e : 2 * n - 1 - e; };
	for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) {
		// The noise is read at a slant, so its grid never lines up with the glass.
		const o = j * F.W + i, n = fold(Math.round(i * 0.74 - j * 0.67), F.H) * F.W + fold(Math.round(i * 0.67 + j * 0.74), F.W), u = i / q, v = j / q, near = 1 / (1 + (v / h) * 0.45), s = (u - X0 + v * lean) / (w * 0.5 * near), T = (v + u * 0.16) / (h * 0.46), blur = 0.05 + 0.05 * (v / h), pane = (e: number, at: number) => soft((e - at) / blur) * soft((at + 0.94 - e) / blur);
		const win = (pane(s, 0) + pane(s, 1) * 0.9) * (pane(T, 0.03) + pane(T, 1.0) * 0.62) * (0.72 + F.a[n]! * 0.3);
		let grease = Math.max(0, F.a[n]! * 0.5 + 0.08) * (0.8 + G.a[n]! * 0.4);
		for (const [sx, sy, rot, len, wide] of swipe) { const dx = u - sx, dy = v - sy, A = (dx * Math.cos(rot) + dy * Math.sin(rot)) / len, B = (dy * Math.cos(rot) - dx * Math.sin(rot)) / wide; if (Math.abs(A) < 1 && Math.abs(B) < 1) grease += (1 - A * A) * (1 - B * B) * (0.26 + 0.16 * Math.sin(B * 9 + F.a[n]! * 5)); }
		for (const [px, py, rot, R] of prints) { const dx = u - px, dy = v - py; if (Math.abs(dx) > 26 || Math.abs(dy) > 26) continue; const X = (dx * Math.cos(rot) + dy * Math.sin(rot)) / R, Y = (dy * Math.cos(rot) - dx * Math.sin(rot)) / (R * 1.4), e = Math.hypot(X, Y); if (e < 1) grease += (1 - e * e) * (0.3 + 0.3 * Math.sin(Math.hypot(X * 1.1, Y * 1.25 + 0.5) * R * 2.3 + F.a[n]! * 2)); }
		D[o * 4] = 222; D[o * 4 + 1] = 233; D[o * 4 + 2] = 250; D[o * 4 + 3] = 255 * Math.min(1, (win * 0.075 + grease * (0.02 + win * 0.075)) * a);
	}
	g.putImageData(im, 0, 0); return t;
	});
	c.save(); c.clip(p); c.globalCompositeOperation = 'screen'; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(pic, x, y, w, h); c.restore();
}

/** Glass that hit the floor on one corner: lines run out from there, rings join them, and each piece sits a little askew. `light` is what the glass mirrors. */
function crack(c: Ctx, x: number, y: number, w: number, h: number, p: Path2D, r: Rng, screen: (g: Ctx) => void, light: () => void) {
	type P = readonly [number, number]; type Seg = [A: P, B: P, a: number, side: number];
	const [fx, fy] = pick(r, [[0.93, 0.045], [0.06, 0.93], [0.94, 0.94]] as const), O: P = [x + w * fx, y + h * fy], n = 15, base = r() * 6.28, segs: Seg[] = [], inside = (u: number, v: number) => u > x - 6 && u < x + w + 6 && v > y - 6 && v < y + h + 6, mid = Math.atan2(y + h * 0.5 - O[1], x + w * 0.42 - O[0]);
	const run = (from: P, a: number, len: number, w0: number): P[] => { const pts: P[] = [from], side = between(r, 0.7, 2.3) * (r() < 0.5 ? 1 : -1); let at = from, t = 0, b = a; while (t < len && inside(at[0], at[1])) { const s = between(r, 9, 24); b += between(r, -0.1, 0.1) + (a - b) * 0.25; const to: P = [at[0] + Math.cos(b) * s, at[1] + Math.sin(b) * s]; segs.push([at, to, w0 * Math.max(0.16, 1 - t / len) * between(r, 0.65, 1), side]); at = to; t += s; pts.push(at); } return pts; };
	const rays = Array.from({ length: n }, (_, i) => { const a = base + ((i + between(r, -0.3, 0.3)) / n) * 6.2832, off = Math.abs(Math.atan2(Math.sin(a - mid), Math.cos(a - mid))), far = r() < (off < 0.62 ? 0.8 : 0.22), pts = run(O, a, far ? between(r, 330, 860) : between(r, 46, 190), 1); if (far && pts.length > 9) for (let j = 0; j < 2; j++) if (r() < 0.55) run(pts[Math.floor(between(r, 4, pts.length - 2))]!, a + between(r, 0.3, 0.75) * (r() < 0.5 ? 1 : -1), between(r, 40, 190), 0.55); return pts; });
	const on = (pts: P[], d: number): P | null => { for (let i = 1; i < pts.length; i++) { const A = pts[i - 1]!, B = pts[i]!, da = Math.hypot(A[0] - O[0], A[1] - O[1]), db = Math.hypot(B[0] - O[0], B[1] - O[1]); if (db >= d) { const t = (d - da) / Math.max(0.01, db - da); return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]; } } return null; };
	const hit = [7, 16, 29, 47, 72, 106, 150].map((R) => rays.map((pts) => on(pts, R * between(r, 0.84, 1.18)))), tone: [Path2D, number][] = [];
	c.save(); c.clip(p);
	hit.forEach((ring, j) => { for (let i = 0; i < n; i++) {
		const e = (i + 1) % n, A = ring[i], B = ring[e], a = j ? hit[j - 1]![i] : O, b = j ? hit[j - 1]![e] : O; if (!A || !B || !a || !b) continue;
		// Each piece shows the screen from a slightly different place, and takes the light in its own way.
		const cell = new Path2D(), near = 1 - j / 8; cell.moveTo(a[0], a[1]); cell.lineTo(A[0], A[1]); cell.lineTo(B[0], B[1]); cell.lineTo(b[0], b[1]); cell.closePath(); tone.push([cell, between(r, -0.17, 0.15) * near]);
		c.save(); c.clip(cell); c.translate(between(r, -1.3, 1.3) * near, between(r, -1.3, 1.3) * near); screen(c); c.restore();
		if (r() < [1, 0.95, 0.85, 0.7, 0.5, 0.32, 0.2][j]!) { const u = (A[0] + B[0]) / 2, v = (A[1] + B[1]) / 2, t = between(r, -0.02, 0.07), s = 0.95 - j * 0.09, m: P = [u + (O[0] - u) * t, v + (O[1] - v) * t]; segs.push([A, m, s * between(r, 0.5, 1), 0], [m, B, s * between(r, 0.5, 1), 0]); }
	} });
	c.restore(); light(); c.save(); c.clip(p); c.lineCap = 'round';
	for (const [cell, v] of tone) { c.fillStyle = v > 0 ? `rgba(214,230,246,${v})` : `rgba(0,0,0,${-v * 2})`; c.fill(cell); }
	const go = (u: number, v: number, u1: number, v1: number) => { c.beginPath(); c.moveTo(u, v); c.lineTo(u1, v1); c.stroke(); };
	for (const [A, B, s] of segs) { c.strokeStyle = `rgba(0,0,0,${0.5 * s})`; c.lineWidth = 0.55 + 0.6 * s; go(A[0] + 0.5, A[1] + 0.6, B[0] + 0.5, B[1] + 0.6); }
	for (const [A, B, s, side] of segs) {
		// A split shines most where it lies across the light. It runs through the glass at a slant, so there is a paler edge beside it.
		const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, across = Math.abs(((B[0] - A[0]) * 0.79 - (B[1] - A[1]) * 0.61) / L), b = (0.3 + 0.7 * across) * between(r, 0.5, 1), nx = (-(B[1] - A[1]) / L) * side * s, ny = ((B[0] - A[0]) / L) * side * s;
		if (side) { c.fillStyle = `rgba(220,234,248,${0.13 * b})`; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.lineTo(B[0] + nx, B[1] + ny); c.lineTo(A[0] + nx, A[1] + ny); c.fill(); if (r() < 0.6) { c.strokeStyle = `rgba(215,232,246,${0.36 * b * s})`; c.lineWidth = 0.3; go(A[0] + nx, A[1] + ny, B[0] + nx, B[1] + ny); } }
		c.strokeStyle = `rgba(232,242,250,${Math.min(0.95, b * (0.3 + s * 0.75))})`; c.lineWidth = 0.28 + 0.5 * s * between(r, 0.6, 1.3); go(A[0], A[1], B[0], B[1]);
	}
	for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = Math.pow(r(), 1.8) * 17, u = O[0] + Math.cos(a) * d, v = O[1] + Math.sin(a) * d, s = between(r, 0.4, 2.1) * (1 - d / 24), b = r() * 6.28; c.fillStyle = `rgba(236,245,252,${between(r, 0.08, 0.7) * (1 - d / 22)})`; c.beginPath(); c.moveTo(u + Math.cos(b) * s, v + Math.sin(b) * s); c.lineTo(u + Math.cos(b + 2) * s, v + Math.sin(b + 2) * s); c.lineTo(u + Math.cos(b + 4.1) * s * 0.7, v + Math.sin(b + 4.1) * s * 0.7); c.fill(); }
	c.restore();
}

export const phone: Style = {
	id: 'phone', name: 'Phone messages', free: false, about: 'A phone with a conversation on its lit screen. Start a line with ">" for what its owner sent.',
	fields: [['name', 'who the messages are from'], ['caption', 'the small line under the name, such as a number'], ['time', 'the clock at the top left'], ['battery', 'how full it is, such as 9%'], ['signal', 'full, weak or none', ['full', 'weak', 'none']], ['status', 'the line under the last message sent: delivered, read, not delivered or no', ['delivered', 'read', 'not delivered', 'no']], ['typing', 'yes for three dots, as if an answer is coming', 'yes'], ['draft', 'words typed but not sent yet; no to put the keys away'], ['theme', 'dark or light', ['dark', 'light']], ['colour', 'the bubbles that were sent: blue, green, violet, orange, red, pink or grey', Object.keys(SENT)], ['cracked', 'yes for broken glass', 'yes'], ['image', 'their picture, or a photo in the messages: put [photo] on a line of its own where it belongs', 'picture']],
	sample: { fields: { name: 'Do Not Answer', time: '02:17', battery: '9%', status: 'not delivered', cracked: 'yes', image: '' }, body: '--- Today 02:14\n\nAre you still awake?\n\n> Who is this?\n\nYou saved me as Do Not Answer.\n\n> Very funny. I live alone.\n\n[photo]\n\nNot tonight.' },
	make(H, m) {
		const says = talk(H.body), skin = /^light|^white/i.test(f(H, 'theme')) ? LIGHT : DARK, sent = tint(H, SENT, 'blue'), name = f(H, 'name', f(H, 'title', f(H, 'from'))).trim() || 'Unknown', cap = f(H, 'caption'), st = f(H, 'status', 'delivered').trim(), status = st ? st[0]!.toUpperCase() + st.slice(1) : '', bad = /^not/i.test(status), z = zoom(H), draft = f(H, 'draft');
		const stamps = says.filter((q) => q.k === 'mid').map((q) => /\d{1,2}[:.]\d\d/.exec(q.t)?.[0]).filter(Boolean), clock = f(H, 'time') || stamps[stamps.length - 1] || '23:47', battery = Math.max(1, Math.min(100, num(f(H, 'battery', '38'), 38))), typing = has(f(H, 'typing')), ownPic = says.some((q) => q.pic);
		// A real phone first; then smaller type, then a larger phone, and only then a longer one.
		const lay = (W: number, s: number, air = 0) => {
			const w = W - EDGE * 2, N = rows(m, name, 'HM Sans', w - 178, 16.5, { floor: 0.8, weight: 700, lead: 1.2 }), C = rows(m, cap, 'HM Sans', w - 178, 12, { floor: 0.9, lead: 1.25 }), Q = rows(m, clock, 'HM Sans', w / 2 - 48, 14.6, { floor: 0.7, weight: 700, lead: 1.15 }), D = has(draft) ? rows(m, draft, 'HM Sans', w - 112, 15 * Math.min(1.2, z), { floor: 0.9, lead: 1.3 }) : null, top = 42 + Q.extra;
			const head = top + 56 + N.extra + (cap ? C.extra : 0), T = set(m, H, says, w, s * z, skin, status, air), foot = 76 + (D?.extra ?? 0), dots = typing ? (34 + (says.length ? 11 : 0)) * s * z + air : 0; return { W, w, N, C, Q, D, head, top, T, foot, dots, need: head + 13 + T.h + dots + 13 + foot + EDGE * 2 };
		};
		const RATIO = 2.13; let A = lay(360, 1), s = 1; for (const [W, q] of [[360, 0.94], [370, 0.9], [388, 0.87], [408, 0.85], [430, 0.83], [454, 0.81], [478, 0.8], [500, 0.79]] as const) { if (A.need <= A.W * RATIO) break; A = lay(W, q); s = q; }
		const long = A.need > 1086, h = Math.max(A.W * RATIO, A.need); if (long) A = lay(520, 0.8);
		// Room to spare: more air first, then the keys, then the card a conversation starts with.
		const turns = says.filter((q, i) => i > 0 && q.k !== says[i - 1]!.k).length, u = A.w / 335.2; if (!long && turns && h > A.need) A = lay(A.W, s, Math.min(8 * z, (h - A.need) / (turns + 1)));
		const H0 = long ? A.need : h, sh = H0 - EDGE * 2; let spare = H0 - A.need; const keysUp = !/^(no|none|off)$/i.test(draft) && spare > (BOARD - 14) * u + 12, kb = keysUp ? BOARD * u : 0; if (keysUp) spare -= kb - 14;
		const NN = rows(m, name, 'HM Sans', A.w - 90, 19, { floor: 0.8, weight: 700, lead: 1.2 }), CC = rows(m, cap, 'HM Sans', A.w - 90, 12.5, { floor: 0.9, lead: 1.25 }), card = 128 + NN.extra + (cap ? 17 + CC.extra : 0), start = spare > card + 24;
		const { W, w, T, head, foot, N, C, Q, D, dots } = A, R = W * 0.142, top = head + 13 + spare, end = sh - foot - kb + (keysUp ? 14 : 0);
		const cuts: Cut[] = T.bits.flatMap((b) => [{ y: M + EDGE + top + b.y - 2, good: true }, ...(b.fl?.lines.slice(1).map((l) => ({ y: M + EDGE + top + b.y + T.py + l.y, good: false })) ?? [])]);
		return { w: W + M * 2, h: H0 + M * 2, cuts, ...(long ? { note: 'These are a lot of messages for one phone, so it is drawn longer than a real one.' } : {}), paint: (c, k) => {
			const r = rng(H.seed + ':phone'), x = M, y = M, K = Math.min(4, k), p = pebble(x, y, W, H0, R), glassy = pebble(x + RIM + 0.5, y + RIM + 0.5, W - RIM * 2 - 1, H0 - RIM * 2 - 1, R - RIM), metal = pick(r, ['#8b8f96', '#a9a59c', '#6d747f', '#c2c5c9']), S = T.L.size / SIZE;
			const who: Pic | null = H.pic ? (ownPic ? null : H.pic) : H.fields.image !== undefined ? duotone(hooded(260, 260), 130, 130, 2, '#0d1014', '#c3ccd6') : null, shot = ownPic ? H.pic ?? passage(H.seed) : null;
			// The screen, drawn flat first.
			const scr = newCanvas(w * K, sh * K), g = scr.getContext('2d')!; g.scale(K, K); g.fillStyle = skin.back; g.fillRect(0, 0, w, sh);
			const mine = g.createLinearGradient(0, head, 0, end); mine.addColorStop(0, mix(sent, '#ffffff', 0.09)); mine.addColorStop(1, mix(sent, '#000000', 0.06));
			if (start) { const Y = head + 22; face(g, w / 2, Y + 34, 34, who, name, skin); put(g, NN, w / 2, Y + 92, skin.text, { align: 'center' }); if (cap) put(g, CC, w / 2, Y + 110 + NN.extra, skin.dim, { align: 'center' }); }
			for (const b of T.bits) {
				const Y = top + b.y;
				if (b.k === 'mid' && b.x >= 0) { put(g, rows(m, b.t!, 'HM Sans', w - 60, 11.8 * S, { floor: 0.9, lead: 1.3 }), b.x, Y + 11 * S, skin.dim, { align: 'center' }); continue; }
				if (b.k === 'mid') {
					put(g, rows(m, b.t!, 'HM Sans', w * 0.7, 11.5 * S, { floor: 0.95 }), w - 14 - (bad ? 25 : 0), Y + 10.5 * S, bad ? skin.bad : skin.dim, { align: 'right' }); if (!bad) continue;
					const q = T.bits[T.bits.indexOf(b) - 1]!, X = w - 23, V = top + q.y + q.h - Math.min(q.h / 2, 18); g.fillStyle = '#e23c34'; g.beginPath(); g.arc(X, V, 8.6, 0, 6.2832); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(X - 0.95, V - 4.7, 1.9, 6, 0.9); g.fill(); g.beginPath(); g.arc(X, V + 3.8, 1.15, 0, 6.2832); g.fill(); continue;
				}
				const me = b.k === 'out', shape = bubble(b.x, Y, b.w, b.h, 17.6 * Math.max(0.9, Math.min(1.25, S)), me, b.first, b.last);
				if (shot && b.pic) { const q = Math.max(b.w / shot.width, b.h / shot.height); g.save(); g.clip(shape); g.fillStyle = '#fff'; g.fillRect(b.x, Y, b.w, b.h); g.imageSmoothingQuality = 'high'; g.drawImage(shot, b.x + (b.w - shot.width * q) / 2, Y + (b.h - shot.height * q) * 0.4, shot.width * q, shot.height * q); g.restore(); continue; }
				g.fillStyle = me ? mine : skin.them; g.fill(shape); const L: Look = { ...T.L, color: me ? '#ffffff' : skin.themText, bar: me ? mix(sent, '#000000', 0.5) : skin.hide, hi: me ? '#b07b00' : skin.hi }; paintFlow(g, { ...b.fl!, lines: b.fl!.lines.map((l) => ({ ...l, items: l.items.map((i) => ({ ...i, color: L.color })) })) }, b.x + T.px, Y + T.py, L);
			}
			if (typing) { const Y = top + T.h + dots - 34 * S; g.fillStyle = skin.them; g.fill(bubble(12, Y, 58 * S, 34 * S, 17 * S, false, true, true)); for (let i = 0; i < 3; i++) { g.fillStyle = rgba(skin.themText, [0.85, 0.55, 0.3][i]!); g.beginPath(); g.arc(12 + (17 + i * 12) * S, Y + 17 * S, 3.7 * S, 0, 6.2832); g.fill(); } }
			// Who it is.
			g.fillStyle = skin.bar; g.fillRect(0, 0, w, head); g.fillStyle = skin.line; g.fillRect(0, head - 0.8, w, 0.8);
			const cy = (A.top + head) / 2 - 2, ny = cy - (N.extra + (cap ? C.extra + 15 : 0)) / 2 + N.size * 0.36; g.strokeStyle = skin.text; g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(24, cy - 7); g.lineTo(17, cy); g.lineTo(24, cy + 7); g.stroke();
			face(g, 56, cy, 17.5, who, name, skin); put(g, N, 84, ny, skin.text); if (cap) put(g, C, 84, ny + N.extra + 16, skin.dim);
			handset(g, w - 57, cy, 10.5, skin.text); g.fillStyle = skin.text; for (const q of [-5.6, 0, 5.6]) { g.beginPath(); g.arc(w - 24, cy + q, 1.75, 0, 6.2832); g.fill(); }
			put(g, Q, 33, 28.2, skin.text); statusBar(g, w, 23, battery, f(H, 'signal', 'full'), skin);
			// Where the next message is written.
			const fh = foot - 40; g.fillStyle = keysUp ? skin.board : skin.back; g.fillRect(0, end, w, sh - end); if (keysUp) { g.fillStyle = skin.line; g.fillRect(0, end, w, 0.8); }
			g.fillStyle = skin.field; g.beginPath(); g.roundRect(48, end + 9, w - 60, fh, 18); g.fill(); g.strokeStyle = skin.line; g.lineWidth = 0.9; g.stroke(); const caret = (at: number, Y: number) => { g.fillStyle = mix(sent, '#ffffff', 0.25); g.fillRect(at, Y - 13.5, 1.7, 18); };
			if (D) { put(g, D, 65, end + 27 + D.size * 0.35, skin.text); g.font = font('HM Sans', D.size); caret(66.5 + g.measureText(D.rows[D.rows.length - 1]!).width, end + 27 + D.size * 0.35 + D.extra); } else { line(g, 'Message', keysUp ? 68 : 65, end + 32, 'HM Sans', 15, skin.dim); if (keysUp) caret(65, end + 32); }
			g.strokeStyle = skin.dim; g.lineWidth = 1.9; const my = end + 9 + fh - 18; g.beginPath(); g.moveTo(17, my); g.lineTo(33, my); g.moveTo(25, my - 8); g.lineTo(25, my + 8); g.stroke();
			if (D) { const mx = w - 30.5; g.fillStyle = sent; g.beginPath(); g.arc(mx, my, 13.4, 0, 6.2832); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath(); g.moveTo(mx, my + 6); g.lineTo(mx, my - 5.6); g.moveTo(mx - 4.8, my - 1); g.lineTo(mx, my - 5.8); g.lineTo(mx + 4.8, my - 1); g.stroke(); }
			else { const mx = w - 32; g.fillStyle = skin.dim; g.beginPath(); g.roundRect(mx - 3.1, my - 9.6, 6.2, 11.4, 3.1); g.fill(); g.lineWidth = 1.5; g.beginPath(); g.arc(mx, my - 1.4, 5.9, 0.25, 2.89); g.moveTo(mx, my + 4.6); g.lineTo(mx, my + 7.6); g.stroke(); }
			if (keysUp) board(g, w, sh - kb, u, skin);
			g.fillStyle = rgba(skin.text, 0.82); g.beginPath(); g.roundRect(w / 2 - 58, sh - 12, 116, 4.2, 2.1); g.fill();
			// Light things on a screen glow a little into what is beside them.
			const small = newCanvas(w / 5, sh / 5), sg = small.getContext('2d')!; sg.imageSmoothingQuality = 'high'; sg.drawImage(scr, 0, 0, small.width, small.height); g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.13; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, w, sh); g.restore();

			settle(); if (!isFlat()) { c.save(); c.shadowColor = 'rgba(0,0,0,0.42)'; c.shadowBlur = 11 * k; c.shadowOffsetX = 3.4 * k; c.shadowOffsetY = 5.6 * k; c.fillStyle = '#000'; c.fill(p); c.restore(); } shade(c, p, 12); keys(c, x, y, W, H0, metal); c.fillStyle = '#050506'; c.fill(pebble(x + 3, y + 3, W - 6, H0 - 6, R - 3)); shell(c, x, y, W, H0, R, k, metal, r);
			// Dot on dot, so the type stays sharp.
			const at = c.getTransform(), X0 = (Math.round((x + EDGE) * at.a + at.e) - at.e) / at.a, Y0 = (Math.round((y + EDGE) * at.d + at.f) - at.f) / at.d, lit = pebble(x + EDGE, y + EDGE, w, sh, R - EDGE), screen = (q: Ctx) => { q.save(); q.clip(lit); q.imageSmoothingQuality = 'high'; q.drawImage(scr, X0, Y0, scr.width / K, scr.height / K); q.restore(); };
			screen(c);
			// The camera, behind a hole in the screen.
			const lx = x + W / 2, ly = y + EDGE + 22; c.fillStyle = '#020203'; c.beginPath(); c.arc(lx, ly, 6.4, 0, 6.2832); c.fill(); const eye = c.createRadialGradient(lx - 1.4, ly - 1.7, 0.2, lx, ly, 4.4); eye.addColorStop(0, '#5a6f96'); eye.addColorStop(0.28, '#1d2540'); eye.addColorStop(0.62, '#0b0d18'); eye.addColorStop(1, '#020204'); c.fillStyle = eye; c.beginPath(); c.arc(lx, ly, 4.4, 0, 6.2832); c.fill(); c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.arc(lx - 1.5, ly - 1.8, 0.7, 0, 6.2832); c.fill();
			const light = () => sheen(c, x, y, W, H0, glassy, r, skin === DARK ? 1 : 0.8);
			if (has(f(H, 'cracked'))) crack(c, x + RIM, y + RIM, W - RIM * 2, H0 - RIM * 2, glassy, rng(H.seed + ':crack'), screen, light); else light();
		} };
	},
};
