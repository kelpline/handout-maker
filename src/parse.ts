/** Reads a handout block: "key: value" lines, a line of dashes, then the text in light Markdown. */
export interface Run { t: string; b?: boolean; i?: boolean; s?: boolean; u?: boolean; h?: boolean; x?: boolean }
export interface Block { k: 'p' | 'h' | 'li' | 'hr' | 'sig'; runs: Run[]; level?: number; mark?: string }
/** `twice` are fields that are there more than once; the last one counts. */
export interface Source { fields: Record<string, string>; body: string; twice: string[] }

const KEY = /^([A-Za-z][A-Za-z -]{0,20}):(?:\s+(.*)|\s*)$/;

/** Takes out what writers keep to themselves: %%comments%% and <!-- comments -->. One that never ends hides the rest, as it does in Obsidian. */
export function hide(s: string): string {
	let out = '', at = 0;
	for (const m of s.matchAll(/%%[\s\S]*?(?:%%|$)|<!--[\s\S]*?(?:-->|$)/g)) {
		out += s.slice(at, m.index); at = m.index + m[0].length;
		if (!/\n[ \t]*\n/.test(m[0]) && /(?:^|\n)[ \t]*$/.test(out.slice(-80)) && /^[ \t]*(?:\n|$)/.test(s.slice(at, at + 80))) out = out.replace(/\n?[ \t]*$/, ''); // it had its lines to itself
	}
	return out + s.slice(at);
}
/** Links as a reader sees them: the label, or the name of the note without its folders and heading. Embedded files are left out. */
export function links(s: string): string {
	return s.replace(/!\[\[[^\][\n]*\]\]|!\[[^\][\n]*\]\([^)\n]*\)/g, '').replace(/\[\[([^\][|\n]*)(?:\|([^\][\n]*))?\]\]/g, (_, to: string, label?: string) => {
		const [note = '', ...head] = to.split('#');
		return label?.trim() || note.split('/').pop()!.replace(/\.md$/i, '').trim() || (head.pop() ?? '').replace(/^\^.*/, '').trim();
	}).replace(/\[([^\][\n]*)\]\([^)\n]*\)/g, '$1');
}
/** Fields as they are drawn. Only a picture keeps its link. */
export const shown = (fields: Record<string, string>) => Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, k === 'image' ? v : links(hide(v)).trim()]));

export function parseSource(src: string): Source {
	const lines = hide(src.replace(/\r/g, '')).split('\n');
	const fields: Record<string, string> = {}, twice = new Set<string>();
	let i = 0;
	while (i < lines.length && !lines[i]!.trim()) i++;
	const cut = lines.findIndex((l, n) => n >= i && /^\s*-{3,}\s*$/.test(l));
	const head = cut >= 0 && lines.slice(i, cut).every((l) => !l.trim() || KEY.test(l.trim()));
	for (; i < lines.length; i++) {
		const l = lines[i]!.trim();
		if (head && i === cut) { i++; break; }
		if (!l) { if (head) continue; i++; break; }
		const m = KEY.exec(l);
		if (!m) break;
		const k = m[1]!.toLowerCase().replace(/ /g, '-'), v = (m[2] ?? '').trim();
		if (k !== 'sign' && Object.hasOwn(fields, k)) twice.add(k);
		fields[k] = k === 'sign' && fields[k] ? `${fields[k]}, ${v}` : v;
	}
	return { fields: shown(fields), body: lines.slice(i).join('\n').replace(/^\n+|\s+$/g, ''), twice: [...twice] };
}

const MARKS: Record<string, 'b' | 's' | 'h' | 'x' | 'u' | undefined> = { '**': 'b', '~~': 's', '==': 'h', '||': 'x', '__': 'u' };
/** Bold, italic, struck, underlined, highlighted and ||blacked out|| text, without links and comments. */
export function inline(s: string): Run[] {
	s = links(hide(s));
	const out: Run[] = [];
	const st: Omit<Run, 't'> = {};
	let buf = '';
	const put = () => { if (buf) out.push({ t: buf, ...st }); buf = ''; };
	const flip = (k: keyof typeof st) => { put(); if (st[k]) delete st[k]; else st[k] = true; };
	const closes = (mark: string, at: number) => { for (let j = s.indexOf(mark, at); j >= 0; j = s.indexOf(mark, j + 1)) if (/\S/.test(s[j - 1] ?? ' ')) return true; return false; };
	for (let i = 0; i < s.length;) {
		const two = s.slice(i, i + 2), c = s[i]!;
		if (c === '\\' && /[!-/:-@[-`{-~]/.test(s[i + 1] ?? '')) { buf += s[i + 1]!; i += 2; continue; }
		const row = /^([*_~=|])\1*/.exec(s.slice(i))?.[0] ?? '', blank = (q?: string) => !q || /\s/.test(q);
		if (row.length > 3 || (row && c !== '|' && blank(s[i - 1]) && blank(s[i + row.length])) || (/^_{3}$/.test(row) && !/\w/.test((s[i - 1] ?? '') + (s[i + 3] ?? '')))) { buf += row; i += row.length; continue; } // a line, a blank to fill in, a sum
		const mark = MARKS[two];
		if (mark) { if (mark === 'x' ? st.x || s.includes(two, i + 2) : st[mark] ? !blank(s[i - 1]) : !blank(s[i + 2]) && closes(two, i + 3)) flip(mark); else buf += two; i += 2; continue; }
		if (c === '*' && (st.i || (s[i + 1] !== ' ' && closes('*', i + 1)))) { flip('i'); i++; continue; }
		if (c === '_' && (st.i ? !/[^\W_]/.test(s[i + 1] ?? '') : !/[^\W_]/.test(s[i - 1] ?? '') && closes('_', i + 1))) { flip('i'); i++; continue; }
		buf += c; i++;
	}
	put();
	return out;
}

export function blocks(body: string): Block[] {
	const out: Block[] = [];
	let para: string[] = [];
	const flush = () => { if (para.length) out.push({ k: 'p', runs: inline(para.join('\n')) }); para = []; };
	for (const raw of hide(body).split('\n')) {
		const l = raw.trim();
		let m: RegExpExecArray | null;
		if (!l) flush();
		else if (/^(-{3,}|\*{3,}|_{3,})$/.test(l)) { flush(); out.push({ k: 'hr', runs: [] }); }
		else if ((m = /^(#{1,6})\s+(.*)$/.exec(l))) { flush(); out.push({ k: 'h', level: m[1]!.length, runs: inline(m[2]!) }); }
		else if ((m = /^(?:--|\u2014|\u2013)\s*(\S.*)$/.exec(l))) { flush(); out.push({ k: 'sig', runs: inline(m[1]!) }); }
		else if ((m = /^[-*+]\s+(.*)$/.exec(l))) { flush(); out.push({ k: 'li', mark: '\u2022', runs: inline(m[1]!) }); }
		else if ((m = /^(\d+)[.)]\s+(.*)$/.exec(l))) { flush(); out.push({ k: 'li', mark: `${m[1]}.`, runs: inline(m[2]!) }); }
		else para.push(l.replace(/^>\s?/, ''));
	}
	flush();
	return out;
}

/** Turns straight quotes into the curly ones a printer or a pen would make. */
export function curly(s: string): string {
	return s.replace(/(^|[\s([{\u2014\u2013\u201c-])([*_~=|]*)"(?=\S)/g, '$1$2\u201c').replace(/"/g, '\u201d')
		.replace(/(^|[\s([{\u2014\u2013\u201c-])([*_~=|]*)'(?=\S)(?!\d\ds|tis\b|twas\b|em\b|cause\b)/gi, '$1$2\u2018').replace(/'/g, '\u2019');
}

const SHORT = new Set('mr mrs ms dr prof st sr jr capt col gen lt sgt cpl maj adm rev hon messrs mme mlle etc vs approx dept inc ltd co bros esq'.split(' '));
/** Writes a full stop at the end of a sentence as STOP, and leaves Mr. Smith, J. Doe, 4 p.m. and "..." alone. */
export function stops(text: string): string {
	return text.split('\n').map((l) => {
		if (/^\s*(#{1,6}\s|--|\u2014|\u2013)/.test(l)) return l;
		const head = /^\s*(?:[-*+]|\d+[.)])\s+/.exec(l)?.[0] ?? '';
		return head + l.slice(head.length).replace(/(\S*?)\.([*_~=|"'\u201d\u2019)\]]*)(?=\s|$)/g, (all: string, w: string, end: string) => {
			const bare = w.replace(/^[^\p{L}\p{N}]+/u, '');
			return w.endsWith('.') || /^\p{L}$/u.test(bare) || /^(\p{L}\.)+\p{L}$/u.test(bare) || SHORT.has(bare.toLowerCase()) ? all : `${w} STOP${end}`;
		});
	}).join('\n');
}

export const plain = (runs: Run[]) => runs.map((r) => r.t).join('');
/** The same for designs that set every letter in a way of its own: what is blacked out stays black. */
export const barred = (runs: Run[]) => plain(runs.map((r) => (r.x ? { ...r, t: r.t.replace(/\S/g, '\u2588') } : r)));

const RUNES: Record<string, string> = {
	th: '\u16a6', ng: '\u16dc', ea: '\u16e0', ae: '\u16ab', a: '\u16a8', b: '\u16d2', c: '\u16b3', d: '\u16de', e: '\u16d6', f: '\u16a0', g: '\u16b7', h: '\u16ba',
	i: '\u16c1', j: '\u16c3', k: '\u16b4', l: '\u16da', m: '\u16d7', n: '\u16be', o: '\u16df', p: '\u16c8', q: '\u16e2', r: '\u16b1', s: '\u16ca', t: '\u16cf',
	u: '\u16a2', v: '\u16a1', w: '\u16b9', x: '\u16c9', y: '\u16a4', z: '\u16ce',
};
const ROWS: [string, string][] = Object.entries(RUNES).filter(([k]) => k.length === 1);

/** Swaps letters for runes one for one, so players can work the words out. */
export function toRunes(s: string): string {
	return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[a-z]/g, (c) => RUNES[c]!).replace(/ +/g, (m) => m);
}
export const runeKey = () => ROWS;

/** Moves every letter along the alphabet, a simple cipher players can break at the table. */
export function shift(s: string, by: number): string {
	const n = ((by % 26) + 26) % 26;
	return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[a-z]/gi, (c) => {
		const base = c <= 'Z' ? 65 : 97;
		return String.fromCharCode(((c.charCodeAt(0) - base + n) % 26) + base);
	});
}
