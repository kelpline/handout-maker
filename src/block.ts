import { meant } from './kit';
import { EMBLEMS } from './paper';
import { letters } from './text';
import type { Style } from './styles';

/** A ready-made block: the style's fields with sample values, and the reader's own text when there is some. */
export function blockFor(s: Style, text = ''): string {
	const head = [`style: ${s.id}`, ...[...s.fields.map(([k]) => k), 'script'].filter((k) => s.sample.fields[k] !== undefined).map((k) => `${k}: ${s.sample.fields[k]!}`)];
	const body = text || s.sample.body, fence = '`'.repeat(Math.max(3, ...[...body.matchAll(/`{3,}/g)].map((m) => m[0].length + 1)));
	return `${fence}handout\n${head.join('\n')}\n---\n${body}\n${fence}`;
}

const EVERY = ['style', 'seed', 'size', 'script', 'file'], FREE = ['status', 'land', 'sea', 'columns']; // the second take other words as well
/** Other names for a field that a design takes too, and fields that go by how the word begins, such as `rollers: dark wood`. */
const ALSO: Record<string, string[]> = { newspaper: ['title'], card: ['title'], potion: ['title'], phone: ['title', 'from'], badge: ['role'] }, LOOSE = ['rollers', 'theme', 'tape', 'letters', 'paper'];
const near = (a: string, b: string) => {
	let row = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) row = row.reduce<number[]>((now, up, j) => [...now, j ? Math.min(up + 1, now[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)) : i], []);
	return row[b.length]!;
};
const list = (ws: string[], and: string) => (ws.length > 1 ? `${ws.slice(0, -1).join(', ')} ${and} ${ws.at(-1)!}` : ws.join('')), said = (w: string) => `\u201c${w}\u201d`;

/** What a block says that its design cannot use, for whoever is writing it: a line that is no field, a word that is no choice, or a field that is there twice. */
export function odd(fields: Record<string, string>, s: Style, twice: string[] = []): string {
	const out: string[] = [], none: string[] = [];
	if (twice.length) out.push(`${list(twice.map(said), 'and')} ${twice.length > 1 ? 'are' : 'is'} there more than once. Only the last one counts.`);
	for (const [key, v] of Object.entries(fields)) {
		const k = key === 'color' ? 'colour' : key, field = s.fields.find(([q]) => q === k), kind = field?.[2];
		if (EVERY.includes(k) || ALSO[s.id]?.includes(k)) continue;
		if (!field) { const like = s.fields.map(([q]) => q).filter((q) => q.length > 3 && near(q, k) <= (q.length > 5 ? 2 : 1) && fields[q] === undefined)[0]; if (like) out.push(`There is no ${said(key)} here. Did you mean ${said(like)}?`); else none.push(said(key)); }
		else if (v && typeof kind === 'object' && !FREE.includes(k) && !/^(yes|no|none|on|off|true|false|0)$/i.test(v) && !meant(kind, v) && !(LOOSE.includes(k) && kind.some((q) => q && v.toLowerCase().startsWith(q))) && !(k === 'hand' && s.id === 'record' && /^type/i.test(v))) out.push(`${said(v)} is not a choice for ${key}. Try ${list(kind.filter(Boolean), 'or')}.`);
		else if (kind === 'emblem' && letters(v).length > 2 && !/^(yes|none|off|true|false)$/i.test(v) && !Object.hasOwn(EMBLEMS, v.toLowerCase())) out.push(`${said(v)} is not an emblem. Try ${list(Object.keys(EMBLEMS), 'or')}, or one or two letters.`);
	}
	if (none.length) out.push(`This design does not use ${list(none, 'or')}. If that belongs to the text, put a line with --- above it.`);
	return out.join(' ');
}
