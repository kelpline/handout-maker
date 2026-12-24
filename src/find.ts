/** Finds handout blocks in a note's text, wherever they are: on their own, in a callout or quote, or in a list. */
import { parseSource } from './parse';

/** `start` and `end` are the lines of the two fences; `lead` is what stands before each line in between; `hidden` means it is inside a comment. */
export interface Found { start: number; end: number; lead: string; src: string; hidden: boolean }

const FENCE = /^((?:[ \t]*>)*)([ \t]*)((?:(?:[-*+]|\d+[.)])[ \t]+)*)(`{3,}|~{3,})(.*)$/;

export function blocksIn(text: string): Found[] {
	const lines = text.replace(/\r/g, '').split('\n'), out: Found[] = [];
	let shut = ''; // the end of the comment we are in
	const pass = (l: string) => {
		for (;;) {
			if (shut) { const at = l.indexOf(shut); if (at < 0) return; l = l.slice(at + shut.length); shut = ''; }
			const m = /%%|<!--/.exec(l); if (!m) return;
			shut = m[0] === '%%' ? '%%' : '-->'; l = l.slice(m.index + m[0].length);
		}
	};
	for (let i = 0; i < lines.length; i++) {
		const m = FENCE.exec(lines[i]!);
		if (!m) { pass(lines[i]!); continue; }
		const [, quote, pad, item, fence, info] = m as unknown as [string, string, string, string, string, string];
		if (fence[0] === '`' && info.includes('`')) continue; // code inside a line
		const deep = quote.split('>').length - 1, start = i, hidden = !!shut, src: string[] = [], indent = pad.replace(/\t/g, '    ').length + item.length;
		// Text of a line inside this block, or null when the quote it stands in has ended.
		const inner = (l: string): string | null => {
			for (let q = 0; q < deep; q++) { const at = /^[ \t]*>/.exec(l); if (!at) return null; l = l.slice(at[0].length); }
			let k = 0, w = 0;
			while (k < l.length && w < indent && (l[k] === ' ' || l[k] === '\t')) { w += l[k] === '\t' ? 4 : 1; k++; }
			return l.slice(k);
		};
		let done = false;
		for (i++; i < lines.length; i++) {
			const l = inner(lines[i]!);
			if (l === null) { i--; break; }
			const t = l.trim();
			if (t.length >= fence.length && t === fence[0]!.repeat(t.length)) { done = true; break; }
			src.push(l);
		}
		if (info.trim().split(/\s+/)[0] === 'handout') out.push({ start, end: done ? i : i + 1, lead: quote + pad + ' '.repeat(item.length), src: src.join('\n'), hidden });
		if (hidden) src.forEach(pass);
	}
	return out;
}

/** Indents are left out: the editor hands over a block in a list with them, the reading view without. */
const same = (a: string, b: string) => { const t = (s: string) => s.replace(/\r/g, '').split('\n').map((l) => l.trim()).join('\n').trim(); return t(a) === t(b); };

/** A block's text with a new `seed`, and nothing else about the handout changed. */
export function withSeed(src: string, seed: string): string | null {
	const was = parseSource(src), ls = src.replace(/\r/g, '').split('\n'), line = `seed: ${seed}`;
	const good = (s: string) => {
		const now = parseSource(s), { seed: got, ...rest } = now.fields, { seed: _old, ...old } = was.fields;
		return got === seed && now.body === was.body && JSON.stringify(Object.entries(rest).sort()) === JSON.stringify(Object.entries(old).sort());
	};
	const tries: string[] = [];
	if (was.fields.seed !== undefined) ls.forEach((l, i) => { if (/^\s*seed\s*:/i.test(l)) tries.push(ls.map((q, n) => (n === i ? line : q)).join('\n')); });
	const style = ls.findIndex((l) => /^\s*style\s*:/i.test(l));
	if (style >= 0) tries.push([...ls.slice(0, style + 1), line, ...ls.slice(style + 1)].join('\n'));
	tries.push([line, ...ls].join('\n'), [line, '---', ...ls].join('\n'));
	return tries.find(good) ?? null;
}

/** The block that reads `src`, looked for near line `near` first. */
function locate(text: string, src: string, near?: number): Found | undefined {
	const all = blocksIn(text).filter((b) => same(b.src, src)), only = all.length === 1 ? all[0] : undefined;
	return near === undefined ? only : all.find((q) => q.start === near) ?? all.find((q) => q.start >= near) ?? only;
}

/** The whole note with a fresh seed in that block. */
export function reseeded(text: string, src: string, seed: string, near?: number): string | null {
	const b = locate(text, src, near), now = b && withSeed(b.src, seed);
	if (!b || now === null || now === undefined) return null;
	const ls = text.split('\n'), lead = b.lead.replace(/>$/, '> ');
	ls.splice(b.start + 1, b.end - b.start - 1, ...now.split('\n').map((l) => (l ? lead + l : lead.trimEnd())));
	return ls.join('\n');
}

/** The line where that block's own words start: the one under `---`, or the first one. */
export function wordsAt(text: string, src: string, near?: number): number | null {
	const b = locate(text, src, near);
	if (!b) return null;
	const cut = b.src.split('\n').findIndex((l) => /^\s*-{3,}\s*$/.test(l));
	return Math.min(b.end, b.start + 1 + (cut < 0 ? 0 : cut + 1));
}
