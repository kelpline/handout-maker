/** Lays out rich text on a canvas: wrapping, justifying, columns, handwriting wobble. Works in units of 1/96 inch. */
import type { Block, Run } from './parse';
import { rng, between, type Rng } from './rng';

export type Ctx = CanvasRenderingContext2D;
export interface Look {
	family: string; size: number; lead?: number; color: string; weight?: number; italic?: boolean;
	align?: 'left' | 'center' | 'right' | 'justify'; caps?: boolean; wobble?: number; para?: number; indent?: number;
	hFamily?: string; hSize?: number; hWeight?: number; hColor?: string; hAlign?: 'left' | 'center'; sigFamily?: string; sigSize?: number; sigAlign?: 'left' | 'right' | 'center';
	hi?: string; bullet?: string; bar?: string;
	/** Everything takes whole lines, so that columns stay in step. */
	grid?: boolean;
}
export interface Item { t: string; x: number; y: number; w: number; font: string; size: number; color: string; run: Run; rot: number; dy: number; a: number; back?: boolean }
/** `last` ends a paragraph, `head` belongs to a heading. */
export interface Line { y: number; h: number; items: Item[]; rule?: boolean; last?: boolean; head?: boolean }
/** `drop` is where a painted first letter starts, when the text has one. */
export interface Flow { lines: Line[]; h: number; w: number; drop?: number }

const FALLBACK = '"HM Runic", "Noto Serif", Georgia, serif'; // ours holds runes and nothing else
export const font = (family: string, size: number, weight = 400, italic = false) => `${italic ? 'italic ' : ''}${weight} ${size}px "${family}", ${FALLBACK}`;

/** How wide the runes from U+16A0 on are in our own font, in thousandths of its size. */
const RUNIC = '681 706 684 599 684 684 525 525 396 589 589 556 505 396 402 517 519 501 334 445 569 569 589 586 644 439 731 731 513 327 508 396 508 285 327 512 487 519 402 508 459 607 381 653 285 327 519 513 403 424 509 402 550 517 736 754 662 352 397 429 531 588 731 582 633 513 633 607 686 731 662 285 519 439 765'.split(' ').map(Number);
let blind: boolean | undefined;
/** How wide a text is in the lettering `m` has now. WebKit draws runes but can measure them as nothing, so there their widths come from the list. */
export function across(m: Ctx, t: string): number {
	const w = m.measureText(t).width, r = t.match(/[\u16a0-\u16ea]/g); if (!r) return w;
	if (blind === undefined) { const was = m.font; m.font = font('HM Runic', 100); blind = m.measureText('\u16a0').width < 1; m.font = was; }
	return blind ? w + (r.reduce((a, q) => a + RUNIC[q.charCodeAt(0) - 0x16a0]!, 0) / 1000) * (parseFloat(/([\d.]+)px/.exec(m.font)?.[1] ?? '') || 0) : w;
}

const seg = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null;
/** Letters as a reader counts them, so an accent never leaves its letter. */
export const letters = (s: string): string[] => (seg ? [...seg.segment(s)].map((q) => q.segment) : [...s]);

interface Word { t: string; run: Run; w: number; font: string; glue: boolean; br?: boolean }

function words(m: Ctx, runs: Run[], L: Look, family: string, size: number, weight: number, width: number): Word[] {
	const out: Word[] = [];
	for (const run of runs) {
		const f = font(family, size, run.b ? Math.max(700, weight) : weight, !!run.i !== !!L.italic);
		m.font = f;
		const parts = (L.caps ? run.t.toUpperCase() : run.t).split(/(\n|[^\S\n\u00a0]+)/);
		let glue = true;
		for (const p of parts) {
			if (p === '') continue;
			if (p === '\n') { out.push({ t: '', run, w: 0, font: f, glue: false, br: true }); glue = false; continue; }
			if (/^\s+$/.test(p)) { out.push({ t: ' ', run, w: Math.max(across(m, ' '), size * (L.wobble ? 0.42 : 0.2)), font: f, glue: false }); glue = false; continue; }
			let w = across(m, p);
			if (w <= width) { out.push({ t: p, run, w, font: f, glue }); glue = true; continue; }
			let part = '';
			for (const ch of letters(p)) {
				if (part && across(m, part + ch) > width) {
					const back = /^[\p{Pe}\p{Pf}\p{Po}]/u.test(ch) ? letters(part).pop()! : '', cut = back.length < part.length ? back.length : 0, t = part.slice(0, part.length - cut);
					w = across(m, t); out.push({ t, run, w, font: f, glue: false }); part = part.slice(part.length - cut);
				}
				part += ch;
			}
			if (part) out.push({ t: part, run, w: across(m, part), font: f, glue: false });
			glue = true;
		}
	}
	return out;
}

/** Breaks one block into lines no wider than `width` (or `narrow(lineNo)` for a drop cap). */
function wrap(ws: Word[], width: (n: number) => number): { ws: Word[]; w: number; end: boolean }[] {
	const lines: { ws: Word[]; w: number; end: boolean }[] = [];
	let cur: Word[] = [], w = 0;
	const push = (end: boolean) => {
		while (cur.length && cur[cur.length - 1]!.t === ' ') w -= cur.pop()!.w;
		lines.push({ ws: cur, w, end }); cur = []; w = 0;
	};
	for (let i = 0; i < ws.length;) {
		const a = ws[i]!;
		if (a.br) { push(true); i++; continue; }
		if (a.t === ' ') { if (cur.length) { cur.push(a); w += a.w; } i++; continue; }
		let j = i + 1, ww = a.w;
		while (j < ws.length && ws[j]!.glue && ws[j]!.t !== ' ' && !ws[j]!.br) ww += ws[j++]!.w; // bold inside a word stays together
		if (cur.length && w + ww > width(lines.length)) push(false);
		for (; i < j; i++) { cur.push(ws[i]!); w += ws[i]!.w; }
	}
	push(true);
	return lines;
}

export function flow(m: Ctx, bs: Block[], L: Look, width: number, seed: string, opt: { drop?: { w: number; lines: number } } = {}): Flow {
	const r = rng(seed);
	const lines: Line[] = [];
	const lead = L.lead ?? L.size * 1.35;
	let y = 0, first = true, dropAt: number | undefined;
	bs.forEach((b, n) => {
		const gap = n === 0 ? 0 : L.grid ? (b.k === 'h' ? lead : 0) : b.k === 'li' && bs[n - 1]!.k === 'li' ? lead * 0.15 : Math.max(L.para ?? lead * 0.55, b.k === 'h' ? lead * 0.4 : 0);
		y += gap;
		if (b.k === 'hr') { const rl = L.grid ? lead : lead * 0.6; lines.push({ y: y + rl / 2, h: L.grid ? rl / 2 : rl, items: [], rule: true }); y += rl; return; }
		const H = b.k === 'h', S = b.k === 'sig';
		const size = H ? (L.hSize ?? L.size * 1.35) * (b.level && b.level > 1 ? 0.85 : 1) : S ? L.sigSize ?? L.size * 1.4 : L.size;
		const fam = H ? L.hFamily ?? L.family : S ? L.sigFamily ?? L.family : L.family;
		const wt = H ? L.hWeight ?? 700 : S ? 400 : L.weight ?? 400;
		const ld = (H || S) && !L.grid ? size * 1.2 : lead;
		const align = H ? L.hAlign ?? (L.align === 'center' ? 'center' : 'left') : S ? L.sigAlign ?? 'right' : L.align ?? 'left';
		const mark = (q: Block) => (L.bullet && q.mark === '\u2022' ? L.bullet : q.mark ?? '');
		// A list in centred text has its marks in the line; otherwise they hang, as far out as the widest needs.
		const hang = b.k === 'li' && align !== 'center';
		let inset = 0;
		if (hang) {
			m.font = font(fam, size, wt); inset = L.size * 1.25;
			let a = n, z = n;
			while (a > 0 && bs[a - 1]!.k === 'li') a--;
			while (z < bs.length && bs[z]!.k === 'li') z++;
			for (const q of bs.slice(a, z)) inset = Math.max(inset, across(m, mark(q)) + L.size * 0.4);
		}
		const runs = b.k === 'li' && !hang ? [{ t: mark(b) + '\u00a0' }, ...b.runs] : b.runs, from = y;
		const drop = first && b.k === 'p' && opt.drop ? opt.drop : undefined, back = !drop && /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/.test(/\p{L}/u.exec(b.runs.map((q) => q.t).join(''))?.[0] ?? '');
		const ind = b.k === 'p' && !drop && L.indent && n > 0 && bs[n - 1]!.k === 'p' ? L.indent : 0;
		if (b.k === 'p') first = false;
		const wide = (k: number) => width - inset - (drop && k < drop.lines ? drop.w : 0) - (k === 0 ? ind : 0);
		const got = wrap(words(m, runs, S ? { ...L, caps: false } : L, fam, size, wt, width - inset - (drop ? drop.w : 0)), wide);
		got.forEach((ln, k) => {
			const off = inset + (drop && k < drop.lines ? drop.w : 0) + (k === 0 ? ind : 0);
			const room = wide(k), items: Item[] = [];
			let x = off, stretch = 0;
			if (align === 'center') x = off + (room - ln.w) / 2;
			else if (align === 'right') x = off + room - ln.w;
			else if (align === 'justify' && !ln.end) {
				const gaps = ln.ws.filter((q) => q.t === ' ').length;
				if (gaps && ln.w > room * 0.68) stretch = (room - ln.w) / gaps;
			}
			const base = y + ld * 0.5 + size * 0.33;
			if (k === 0 && hang) {
				const f = font(fam, size, wt), t = mark(b);
				m.font = f;
				const mw = across(m, t);
				items.push({ t, x: Math.max(0, inset - mw - L.size * 0.35), y: base, w: mw, font: f, size, color: L.color, run: { t }, rot: 0, dy: 0, a: 1 });
			}
			for (const q of ln.ws) {
				const W = L.wobble ?? 0;
				if (q.t !== ' ' || q.run.x || q.run.h || q.run.s || q.run.u) {
					items.push({ t: q.t, x, y: base, w: q.w + (q.t === ' ' ? stretch : 0), font: q.font, size, color: H ? L.hColor ?? L.color : L.color, run: q.run,
						rot: W ? between(r, -0.012, 0.012) * W : 0, dy: W ? between(r, -0.05, 0.05) * W * size : 0, a: W ? between(r, 0.8, 1) : 1 });
				}
				x += q.w + (q.t === ' ' ? stretch : 0);
			}
			if (back) for (const it of items) { it.x = width - it.x - it.w; it.back = true; }
			lines.push({ y, h: ld, items, last: ln.end, ...(H ? { head: true } : {}) });
			y += ld;
		});
		if (drop) { dropAt = from; y = Math.max(y, from + drop.lines * lead); } // what follows clears the letter
	});
	return { lines, h: y, w: width, ...(dropAt === undefined ? {} : { drop: dropAt }) };
}

export function paintItem(c: Ctx, it: Item, ox: number, oy: number, L: Look) {
	const x = ox + it.x, y = oy + it.y + it.dy;
	if (it.run.h) { c.save(); c.globalAlpha *= 0.55; c.fillStyle = L.hi ?? '#f3df6b'; c.fillRect(x - 1, y - it.size * 0.72, it.w + 2, it.size * 0.95); c.restore(); }
	if (it.run.x) { c.fillStyle = L.bar ?? '#15130f'; c.fillRect(x - 1.5, y - it.size * 0.78, it.w + 3, it.size * 1.02); return; }
	if (it.t !== ' ') {
		c.save();
		c.globalAlpha *= it.a;
		c.font = it.font; c.fillStyle = it.color; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.direction = it.back ? 'rtl' : 'ltr';
		if (it.rot) { c.translate(x, y); c.rotate(it.rot); c.fillText(it.t, 0, 0); } else c.fillText(it.t, x, y);
		c.restore();
	}
	if (it.run.s || it.run.u) {
		c.save(); c.strokeStyle = it.color; c.lineWidth = Math.max(1, it.size * 0.07); c.beginPath();
		const yy = it.run.s ? y - it.size * 0.24 : y + it.size * 0.14;
		c.moveTo(x - 1, yy); c.lineTo(x + it.w + 1, yy + (it.run.s ? it.rot * it.w : 0)); c.stroke(); c.restore();
	}
}

export function paintFlow(c: Ctx, f: Flow, ox: number, oy: number, L: Look, rule?: (c: Ctx, x: number, y: number, w: number) => void) {
	for (const ln of f.lines) {
		if (ln.rule) {
			if (rule) rule(c, ox, oy + ln.y, f.w);
			else { c.save(); c.strokeStyle = L.color; c.globalAlpha *= 0.6; c.lineWidth = 1; c.beginPath(); c.moveTo(ox + f.w * 0.25, oy + ln.y); c.lineTo(ox + f.w * 0.75, oy + ln.y); c.stroke(); c.restore(); }
			continue;
		}
		for (const it of ln.items) paintItem(c, it, ox, oy, L);
	}
}

/** Where a column that starts at line `from` ends, when line `to` no longer fits: not with the end of a paragraph alone on top of the next one, and not under a heading. */
export function endOf(ls: Line[], from: number, to: number): number {
	let at = to; const over = ls[to];
	if (!over) return to;
	if (over.last && at - 1 > from && !ls[at - 1]!.last && !ls[at - 1]!.rule) at--;
	while (at - 1 > from && ls[at - 1]!.head) at--;
	return ls[at - 1]?.head ? to : at;
}
/** Splits a flow into balanced columns and returns each column's lines with their own top at 0. */
export function columns(f: Flow, n: number): Flow[] {
	const fits = (cap: number) => {
		const cols: Line[][] = [], ls = f.lines;
		for (let i = 0; i < ls.length || !cols.length;) {
			let j = i + 1; const top = ls[i]?.y ?? 0;
			while (j < ls.length && ls[j]!.y + ls[j]!.h - top <= cap + 0.01) j++;
			j = endOf(ls, i, j); cols.push(ls.slice(i, j)); i = j;
		}
		return cols;
	};
	let lo = f.h / n, hi = f.h + 1;
	for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (fits(mid).length <= n) hi = mid; else lo = mid; }
	return fits(hi).map((ls) => {
		const top = ls[0]?.y ?? 0;
		const moved = ls.map((l) => ({ ...l, y: l.y - top, items: l.items.map((i) => ({ ...i, y: i.y - top })) }));
		const end = moved[moved.length - 1];
		return { lines: moved, h: end ? end.y + end.h : 0, w: f.w };
	});
}

/** One line of display type, sized to fit a width. */
export function fit(m: Ctx, t: string, family: string, width: number, max: number, min = 9, weight = 400, track = 0): number {
	m.font = font(family, 100, weight);
	const w = across(m, t) / 100;
	const n = Math.max(0, t.length - 1) * track;
	return Math.max(min, Math.min(max, width / Math.max(0.01, w + n)));
}

export interface Rows { size: number; rows: string[]; lead: number; extra: number; family: string; weight: number; track: number; italic: boolean }
/**
 * Display type that always fits: one line as large as `max` allows, and when that would fall under `floor` times
 * `max`, the words balanced over as many lines as it takes. `extra` is the height of the lines after the first.
 */
export function rows(m: Ctx, t: string, family: string, width: number, max: number, o: { floor?: number; weight?: number; track?: number; italic?: boolean; lead?: number } = {}): Rows {
	const weight = o.weight ?? 400, track = o.track ?? 0, italic = !!o.italic, low = max * (o.floor ?? 0.6), clean = t.replace(/\s+/g, ' ').trim();
	m.font = font(family, 100, weight, italic);
	const wide = (s: string) => across(m, s) / 100 + Math.max(0, letters(s).length - 1) * track;
	const pack = (ws: string[], gap: string, cap: number) => { const out: string[] = []; for (const w of ws) { const last = out[out.length - 1]; if (last !== undefined && wide(last + gap + w) <= cap) out[out.length - 1] = last + gap + w; else out.push(w); } return out; };
	const split = (ws: string[], gap: string, n: number): string[] => {
		let lo = Math.max(...ws.map(wide)), hi = wide(ws.join(gap)) + 0.01;
		if (pack(ws, gap, lo).length <= n) return pack(ws, gap, lo);
		for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; if (pack(ws, gap, mid).length <= n) hi = mid; else lo = mid; }
		return pack(ws, gap, hi);
	};
	const size = (rs: string[]) => Math.min(max, width / Math.max(0.01, ...rs.map(wide)));
	let best = [clean];
	const ws = clean.split(' ');
	if (size(best) < low) best = split(ws, ' ', pack(ws, ' ', width / low).length);
	if (size(best) < low) { // a single word longer than the line
		const parts = ws.flatMap((w) => { const n = Math.ceil((wide(w) * low) / width); return n > 1 ? split(letters(w), '', n) : [w]; });
		best = parts;
	}
	const s = size(best), lead = s * (o.lead ?? 1.1);
	return { size: s, rows: best, lead, extra: lead * (best.length - 1), family, weight, track, italic };
}
/** Draws `rows` from the baseline of the first line, or up from the last with `up`. Returns the widest line. */
export function put(c: Ctx, R: Rows, x: number, y: number, color: string, o: { align?: 'left' | 'center' | 'right'; up?: boolean; rough?: Rng } = {}): number {
	const y0 = o.up ? y - R.extra : y;
	return Math.max(...R.rows.map((t, i) => line(c, t, x, y0 + i * R.lead, R.family, R.size, color, { align: o.align, weight: R.weight, italic: R.italic, track: R.track, rough: o.rough })));
}

/** Draws one line. `track` is extra space between letters as a share of the size. */
export function line(c: Ctx, t: string, x: number, y: number, family: string, size: number, color: string, o: { align?: 'left' | 'center' | 'right'; weight?: number; italic?: boolean; track?: number; rough?: Rng | undefined } = {}): number {
	c.font = font(family, size, o.weight ?? 400, o.italic);
	c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillStyle = color;
	const gap = (o.track ?? 0) * size;
	const chars = gap || o.rough ? letters(t) : [t];
	const ws = chars.map((ch) => across(c, ch));
	const w = ws.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
	let at = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
	chars.forEach((ch, i) => { c.fillText(ch, at, y + (o.rough ? between(o.rough, -0.02, 0.02) * size : 0)); at += ws[i]! + gap; });
	return w;
}
