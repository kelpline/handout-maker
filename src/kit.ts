/** What every design is made with: its fields, the hands and inks to choose from, and the room round the sheet. */
import { idOf, keep } from './keep';
import { blocks, shift, toRunes, type Block } from './parse';
import type { Cut } from './pdf';
import type { Ctx, Flow, Look } from './text';
import { duotone, engraved, hooded, WAX, type Pic } from './paper';

export interface Handout { style: string; fields: Record<string, string>; body: string; pic?: Pic; seed: string }
/** `cuts` are heights where a long page can be cut without cutting a line, `good` ones being between paragraphs; `note` is something to tell the writer. */
export interface Page { w: number; h: number; cuts?: (Cut | number)[]; note?: string; paint(c: Ctx, k: number): void }
/** How a field is filled in: words to choose from (the first is the usual one), a picture, yes, no, or an emblem. */
export type Kind = readonly string[] | 'picture' | 'yes' | 'no' | 'emblem';
export interface Style {
	id: string; name: string; about: string; free: boolean; fields: [key: string, what: string, kind?: Kind][];
	sample: { fields: Record<string, string>; body: string }; make(H: Handout, m: Ctx): Page;
}

export const M = 18; // room round the sheet for its shadow
export const HANDS: Record<string, { family: string; size: number; lead: number }> = {
	flowing: { family: 'HM Hand Neat', size: 25, lead: 30 }, old: { family: 'HM Hand Old', size: 17.5, lead: 33 }, scrawl: { family: 'HM Hand Scrawl', size: 31, lead: 30 },
	formal: { family: 'HM Hand Formal', size: 18, lead: 29 }, plain: { family: 'HM Hand Plain', size: 25, lead: 29 },
};
export const has = (s?: string) => !!s && !/^(no|none|off|false|0)$/i.test(s);
export const f = (H: Handout, k: string, d = '') => H.fields[k] ?? d;
export const num = (s: string, d: number) => { const n = parseFloat(s); return Number.isFinite(n) ? n : d; };
export const up = (s: string) => s.toUpperCase();

export const zoom = (H: Handout) => Math.max(0.6, Math.min(1.8, num(f(H, 'size', '100'), 100) / 100));
/** The gaps between lines, where every column has one. */
export function gaps(...cols: { top: number; f: Flow }[]): Cut[] {
	const all = cols.flatMap(({ top, f: q }) => q.lines.map((l) => [top + l.y, top + l.y + l.h] as const)), at = new Map<number, Cut>();
	for (const [a, b] of all) {
		if (all.some(([x, y]) => x < a - 0.6 && y > a + 0.6)) continue;
		const over = Math.max(-Infinity, ...all.filter(([, y]) => y <= a + 0.6).map(([, y]) => y)), good = a - over > 3;
		if (Number.isFinite(over)) at.set(Math.round(a), { y: good ? (a + over) / 2 : a + (b - a) * 0.05, good });
	}
	return [...at.values()].sort((a, b) => a.y - b.y);
}

/** The body as blocks, in runes or a letter shift when the block asks for it. */
export function body(H: Handout): Block[] {
	const bs = blocks(H.body), code = f(H, 'script').toLowerCase();
	if (!code) return bs;
	const n = /^(?:shift|caesar)\s*(-?\d+)?/.exec(code);
	const swap = code.startsWith('rune') ? toRunes : n ? (s: string) => shift(s, num(n[1] ?? '3', 3)) : (s: string) => s;
	return bs.map((b) => ({ ...b, runs: b.runs.map((r) => ({ ...r, t: swap(r.t) })) }));
}
export function look(H: Handout, L: Look): Look {
	const s = zoom(H), out: Look = { ...L, size: L.size * s, lead: (L.lead ?? L.size * 1.35) * s };
	for (const k of ['para', 'hSize', 'sigSize', 'indent'] as const) if (L[k] !== undefined) out[k] = L[k] * s;
	if (f(H, 'script').toLowerCase().startsWith('rune')) return { ...out, family: 'HM Runic', hFamily: 'HM Runic', sigFamily: 'HM Runic', size: out.size * 0.92, italic: false, caps: false };
	return out;
}
const ALIKE = ['purple violet lilac', 'grey gray silver white', 'gold yellow amber', 'cyan blue navy', 'red crimson scarlet'].map((s) => s.split(' '));
/** The one of `words` a writer means: the word itself, or another name for the same colour. */
export const meant = (words: readonly string[], word: string) => { const w = word.toLowerCase().trim(); return words.includes(w) ? w : ALIKE.find((a) => a.includes(w))?.find((a) => words.includes(a)); };
/** One of a table's values by the writer's word for it, or the usual one. */
export const own = <T>(o: Record<string, T>, word: string, d: string): T => o[meant(Object.keys(o), word) ?? d]!;
export const tint = <T = string>(H: Handout, o: Record<string, T>, d: string): T => own(o, f(H, 'colour', f(H, 'color', d)), d);
export const hand = (H: Handout, d: string) => own(HANDS, f(H, 'hand', d), d);
export const INK: Record<string, string> = { black: '#1f1b18', brown: '#3b2716', blue: '#1f3159', red: '#7c1717', green: '#1f4a30', violet: '#43275c' };
export const ink = (H: Handout, d = 'brown') => own(INK, f(H, 'ink', d), d);
export const waxOf = (H: Handout, d = 'red') => own(WAX, f(H, 'wax', d), d);

/** The writer's picture, or a hooded stranger, in one ink. `dots` prints it like an old newspaper; 'lines' engraves it. */
export function picture(H: Handout, w: number, h: number, k: number, dark: string, light: string, dots: number | 'lines' = 0) {
	const p = H.pic ?? hooded(Math.round(w * 2), Math.round(h * 2));
	return keep(`picture ${idOf(p)} ${w} ${h} ${k} ${dark} ${light} ${dots}`, [], () => (dots === 'lines' ? engraved(p, w, h, k, dark, light) : duotone(p, w, h, k, dark, light, dots)));
}

export const WAXES = ['red', 'blue', 'green', 'black', 'gold', 'purple', 'white'];
