/** The same designs as a single web page, for people who do not use Obsidian. */
import { loadFonts } from '../../src/fonts';
import { PIECES } from '../../src/keep';
import { tidy, validKey, wrong } from '../../src/key';
import { EMBLEMS, newCanvas } from '../../src/paper';
import { shown } from '../../src/parse';
import type { PaperName } from '../../src/pdf';
import { advice, blob, printable } from '../../src/print';
import { MAIL, PRICE, SHOP } from '../../src/pro';
import { THUMBS } from './thumbs';
import { STYLES, draw, layout, plan, styleOf, type Handout, type Style } from '../../src/styles';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); Object.assign(e, props); e.append(...kids); return e; };
const PHONE = matchMedia('(pointer: coarse)').matches;
const store = {
	get: (k: string) => { try { return localStorage.getItem('hm-' + k); } catch { return null; } },
	set: (k: string, v: string) => { try { localStorage.setItem('hm-' + k, v); return true; } catch { return false; } }, // private window, or full
};

/** A handout being written, and the name and place of its picture. `n` is how many of it were on the sheet, when it came back from there to be changed. */
interface Draft { H: Handout; pic?: { name: string; id: string }; n?: number }
interface Saved { style: string; fields: Record<string, string>; body: string; seed: string; pic?: { name: string; id: string }; n?: number }
interface Piece { d: Draft; n: number }

let pro = false, style: Style = STYLES[0]!, D: Draft, sheet: Piece[] = [], after: (() => void) | null = null, timer = 0;
const drafts = new Map<string, Draft>();
const isFree = (h: Handout) => pro || !!styleOf(h.style)?.free;
/** Says something over the buttons for as long as it takes to read, or until the next message when `stay` is set. */
const say = (t: string, stay = false) => { $('say').textContent = t; $('say').style.bottom = `${$('bar').offsetHeight + 10}px`; clearTimeout(timer); if (!stay) timer = window.setTimeout(() => { $('say').textContent = ''; }, 4000 + 60 * t.length); };
const attempt = (job: Promise<unknown>) => { job.catch((e: unknown) => { console.error(e); say(`That did not work: ${e instanceof Error ? e.message : String(e)}`); }); };
const fresh = (s: Style): Draft => ({ H: { style: s.id, fields: { ...s.sample.fields }, body: s.sample.body, seed: 'sample-' + s.id } });

/* ---------- remembering ---------- */

const pack = (d: Draft): Saved => ({ style: d.H.style, fields: d.H.fields, body: d.H.body, seed: d.H.seed, ...(d.pic ? { pic: d.pic } : {}) });
let saving = 0, touched = false, told = false;
function save() {
	clearTimeout(saving); saving = 0;
	const kept = [store.set('drafts', JSON.stringify([...drafts.values()].map(pack))), store.set('sheet', JSON.stringify(sheet.map((p) => ({ ...pack(p.d), n: p.n })))), store.set('style', style.id)].every(Boolean);
	if (!kept && touched && !told) { told = true; say('This browser does not keep your words. Save or print what you want to have before you leave.'); }
}
function remember() { clearTimeout(saving); saving = window.setTimeout(save, 400); }

/** The pictures have a place of their own, because there is little room beside the words. Where the browser gives none, they last until the page is closed. */
const shelf = new Promise<IDBDatabase | null>((ok) => {
	try { const r = indexedDB.open('handout-maker', 1); r.onupgradeneeded = () => { r.result.createObjectStore('pictures'); }; r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); } catch { ok(null); }
});
async function pictures<T>(mode: IDBTransactionMode, go: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
	const d = await shelf; if (!d) return undefined;
	return new Promise((ok) => { try { const r = go(d.transaction('pictures', mode).objectStore('pictures')); r.onsuccess = () => ok(r.result); r.onerror = () => ok(undefined); } catch { ok(undefined); } });
}
const loaded = new Map<string, HTMLCanvasElement>();
async function canvasOf(b: Blob) {
	const url = b.type === 'image/svg+xml' ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(await b.text())}` : URL.createObjectURL(b); // an SVG with HTML in it can only be read from a data address
	try {
		const img = el('img', { src: url }); await img.decode();
		const w = img.naturalWidth || 800, h = img.naturalHeight || 800, k = Math.min(1, (PHONE ? 1100 : 1600) / Math.max(w, h)), c = newCanvas(w * k, h * k), g = c.getContext('2d')!;
		g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return c;
	} finally { URL.revokeObjectURL(url); }
}
async function unpack(x: Partial<Saved>): Promise<Draft | null> {
	const s = styleOf(String(x.style)); if (!s || typeof x.body !== 'string' || typeof x.fields !== 'object' || x.fields === null) return null;
	const d: Draft = { H: { style: s.id, fields: Object.fromEntries(Object.entries(x.fields).map(([k, v]) => [k, String(v)])), body: x.body, seed: String(x.seed) } };
	if (x.pic?.id) try {
		const { id } = x.pic, data = loaded.has(id) ? undefined : await pictures<ArrayBuffer | undefined>('readonly', (q) => q.get(id)); if (data) loaded.set(id, await canvasOf(new Blob([data])));
		const c = loaded.get(id); if (c) { d.H.pic = c; d.pic = x.pic; }
	} catch { /* draw it without */ }
	return d;
}
async function recall() {
	const list = async (k: string) => { let v: unknown; try { v = JSON.parse(store.get(k) ?? '[]'); } catch { v = []; } const out: [Draft, number][] = []; for (const x of Array.isArray(v) ? (v as Partial<Saved>[]) : []) { const d = await unpack(x); if (d) out.push([d, Math.max(1, Math.min(99, Number(x.n) || 1))]); } return out; };
	const a = await list('drafts'), b = await list('sheet');
	drafts.clear(); for (const [d] of a) drafts.set(d.H.style, d); sheet = b.map(([d, n]) => ({ d, n }));
}
/** Pictures that no handout uses any more. */
async function sweep() {
	const used = new Set([...drafts.values(), ...sheet.map((p) => p.d)].map((d) => d.pic?.id));
	for (const k of (await pictures('readonly', (s) => s.getAllKeys())) ?? []) if (!used.has(String(k))) await pictures('readwrite', (s) => s.delete(k));
}
/** Another tab with this page has written something: this one shows it too, instead of writing over it later. */
let stale = false;
async function follow() {
	if (!stale || document.hidden || saving) return;
	stale = false; await recall(); D = drafts.get(style.id) ?? fresh(style); drafts.set(style.id, D);
	$<HTMLTextAreaElement>('body').value = D.H.body; form(); show(); counted(false);
}

/* ---------- writing ---------- */

function pick(s: Style, jump = true) {
	style = s; D = drafts.get(s.id) ?? fresh(s); drafts.set(s.id, D);
	document.querySelectorAll<HTMLElement>('.tile').forEach((t) => { const on = t.dataset.id === s.id; t.setAttribute('aria-pressed', String(on)); if (on && jump) t.scrollIntoView({ block: 'nearest', inline: 'center' }); });
	$('about').textContent = s.about; $<HTMLTextAreaElement>('body').value = D.H.body;
	form(); show(true); remember(); $('side').scrollTop = 0;
}

const cap = (t: string) => t[0]!.toUpperCase() + t.slice(1);
/** What a box to tick says, where the design's own words are about leaving something out. */
const tick: Record<string, string> = { stop: 'write full stops as STOP', compass: 'a compass in the corner' };
function menu(name: string, now: string, options: [value: string, label: string][], go: (v: string) => void) {
	const s = el('select'); for (const [value, label] of options) s.append(el('option', { value, textContent: label, selected: value === now }));
	s.addEventListener('change', () => go(s.value)); return el('label', {}, name, s);
}
/** The emblem a design has when nobody chose one. */
const USUAL: Record<string, string> = { letter: 'star', scroll: 'star', decree: 'crown', card: '' };
/** One control for each field, of the kind the design says it is. */
function form() {
	const H = D.H, box = $('form'); box.replaceChildren();
	const set = (k: string, v: string) => { if (v) H.fields[k] = v; else delete H.fields[k]; changed(); };
	for (const [k, what, kind] of style.fields) {
		const now = H.fields[k] ?? '', name = cap(k);
		if (kind === 'picture') box.append(picture('Picture'));
		else if (kind === 'yes' || kind === 'no') {
			const c = el('input', { type: 'checkbox', checked: kind === 'yes' ? !!now && !/^(no|none|off|false|0)$/i.test(now) : !/^(no|none|off|false|0)$/i.test(now) });
			c.addEventListener('change', () => set(k, kind === 'yes' ? (c.checked ? 'yes' : '') : c.checked ? '' : 'no'));
			box.append(el('label', { className: 'tick' }, c, `${name}: ${tick[k] ?? what.replace(/^(yes (for|if|to)|no to leave out) /, '')}`));
		} else if (kind === 'emblem') {
			const known = Object.keys(EMBLEMS), usual = USUAL[style.id] ?? 'no', cur = now.toLowerCase() || usual, two = !!cur && cur !== 'no' && !known.includes(cur);
			const own = el('input', { type: 'text', value: two ? now : '', maxLength: 2, placeholder: 'A or AB', hidden: !two, ariaLabel: `${name}: one or two letters` });
			own.addEventListener('input', () => set(k, own.value.trim() || usual));
			const m = menu(name, two ? '*' : cur, [...(style.id === 'card' ? [['', 'first letter of the name'] as [string, string]] : [['no', 'none'] as [string, string]]), ...known.map((e) => [e, e] as [string, string]), ['*', 'your own letters\u2026']], (v) => { own.hidden = v !== '*'; if (v === '*') own.focus(); else set(k, v); });
			m.append(own); box.append(m);
		} else if (kind) box.append(menu(name, kind.includes(now.toLowerCase()) ? now.toLowerCase() : kind[0]!, kind.map((w) => [w, w || 'automatic']), (v) => set(k, v)));
		else { const i = el('input', { type: 'text', value: now, placeholder: what, maxLength: 300 }); i.addEventListener('input', () => { H.fields[k] = i.value.trim(); changed(); }); box.append(el('label', {}, name, i)); } // emptied, it prints nothing
	}
	// Every design can be written in runes or a cipher, and larger or smaller.
	const code = (H.fields.script ?? '').toLowerCase(), n = /^(?:shift|caesar)\s*(\d+)?/.exec(code);
	const by = el('input', { type: 'number', min: '1', max: '25', value: n?.[1] ?? '3', hidden: !n, ariaLabel: 'How many letters along the alphabet' });
	by.addEventListener('input', () => set('script', `shift ${Math.max(1, Math.min(25, Math.round(Number(by.value)) || 3))}`));
	const letters = menu('Lettering', n ? 'shift' : code.startsWith('rune') ? 'runes' : '', [['', 'plain'], ['runes', 'runes, letter for letter'], ['shift', 'cipher: letters moved along\u2026']], (v) => { by.hidden = v !== 'shift'; set('script', v === 'shift' ? `shift ${by.value}` : v); });
	letters.append(by);
	const size = el('input', { type: 'range', min: '60', max: '180', step: '5', value: String(parseInt(H.fields.size ?? '100', 10) || 100) }), out = el('output', { textContent: size.value + '%' });
	size.addEventListener('input', () => { out.textContent = size.value + '%'; set('size', size.value === '100' ? '' : size.value); });
	box.append(letters, el('label', {}, el('span', { className: 'split' }, 'Text size', out), size));
}
function picture(name: string) {
	const d = D, f = el('input', { type: 'file', accept: 'image/*', hidden: true }), b = el('button', { type: 'button', className: 'btn small', textContent: d.pic ? 'Change' : 'Choose a picture' });
	b.addEventListener('click', () => f.click());
	f.addEventListener('change', () => { const file = f.files?.[0]; if (file) attempt(load(d, file)); });
	const row = el('div', { className: 'pic' }, b, f), shown = d.pic ?? (d.H.fields.image !== undefined ? { name: 'a stranger' } : null);
	if (shown) {
		const x = el('button', { type: 'button', className: 'btn small', textContent: 'Remove' });
		x.addEventListener('click', () => { delete d.H.pic; delete d.pic; delete d.H.fields.image; form(); changed(); });
		row.append(el('span', { textContent: shown.name }), x);
	}
	return el('div', { className: 'label' }, name, row);
}
async function load(d: Draft, f: File) {
	try {
		const c = await canvasOf(f), id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
		loaded.set(id, c); d.H.pic = c; d.pic = { name: f.name, id };
		if (d === D) { form(); changed(); }
		const data = await (await blob(c, 'image/webp', 0.88)).arrayBuffer(); await pictures('readwrite', (s) => s.put(data, id));
	} catch { say('This browser cannot open that picture. Use a JPG or PNG.'); }
}

const changed = () => { touched = true; show(); remember(); };
let due = 0, took = 0;
/** Draws the handout again. While somebody writes and drawing is slow here, it waits for a short pause so that the letters keep coming. */
function show(another = false) {
	if (another) $('stage').classList.add('busy');
	clearTimeout(due); due = window.setTimeout(paint, another ? 20 : took < 40 ? 0 : 140);
}
/** Dots per unit: as sharp as this screen can show it at the size it has there, in a few steps so that finished parts can be used again. */
function sharp(w: number, h: number) {
	const { clientWidth, clientHeight } = $('stage'), k = Math.min(1, clientWidth / w, clientHeight / h) * devicePixelRatio;
	return [1, 1.25, 1.5].find((s) => s >= k) ?? 2;
}
function paint() {
	const H = D.H, t = performance.now(), p = plan(H, isFree(H) ? {} : { mark: 'PREVIEW' }), r = p.draw(sharp(p.w, p.h)), c = r.canvas;
	c.style.maxWidth = `min(100%, ${Math.round(r.w)}px)`; c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', `See it large. ${style.name}: ${H.body}`);
	c.title = 'Press to see it large'; $('stage').replaceChildren(c); $('stage').classList.remove('busy'); $('note').textContent = r.note ?? ''; took = performance.now() - t;
}

/** The handout as large as the window lets it be: to read a long one, or on a phone. */
function large() {
	const H = D.H, p = plan(H, isFree(H) ? {} : { mark: 'PREVIEW' }), k = Math.max(1, Math.min(2.2, (innerWidth - 40) / p.w, (innerHeight - 40) / p.h)), c = p.draw(Math.min(3, k * Math.min(2, Math.max(1, devicePixelRatio)))).canvas, d = $<HTMLDialogElement>('large');
	c.style.width = `${Math.round(p.w * k)}px`; $('largest').replaceChildren(c); d.showModal(); d.scrollTop = 0;
}

/* ---------- taking it away ---------- */

function give(b: Blob, name: string) { const a = el('a', { href: URL.createObjectURL(b), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
const named = ({ style: id, fields }: Handout, h = shown(fields)) => [styleOf(id)!.name, h.name ?? h.title ?? h.headline ?? ''].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]/g, '').slice(0, 80);
async function pdf(list: Handout[], name: string) {
	say('Making the pages\u2026', true);
	const { pdf: file, long, less } = await printable(list, 2.6, $<HTMLSelectElement>('paper').value as PaperName, name);
	give(new Blob([file as BlobPart], { type: 'application/pdf' }), name + '.pdf'); say(`Saved as a PDF. ${advice(long, less, list.length)}`);
}
async function copy(H: Handout) {
	try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob(draw(H, 2), 'image/png') })]); say('Copied. Paste it into a chat or a virtual tabletop.'); }
	catch { say(window === window.top ? 'This browser would not copy the picture. Save it instead.' : 'Copying is not allowed inside this page. Save the picture instead.'); }
}
function ask(why: string, then: (() => void) | null, H?: Handout) {
	after = then; $('why').textContent = why; $('keysay').textContent = ''; $('mine').replaceChildren();
	if (H) { const { w, h } = layout(H); $('mine').append(draw(H, Math.min(210 / w, 250 / h) * Math.min(1.5, devicePixelRatio))); } // small on purpose: a look, not a copy to keep
	$('soon').textContent = H ? `You get a key straight away. Paste it below and this ${styleOf(H.style)!.name.toLowerCase()} is yours. Full refund within 14 days.` : 'You get a key straight away. Full refund within 14 days.';
	for (const id of ['cost', 'buy', 'soon']) $(id).hidden = pro;
	$<HTMLDialogElement>('pro').showModal();
}
const gate = (go: (H: Handout) => Promise<unknown>) => () => {
	const H = D.H, run = () => attempt(go(H));
	if (isFree(H)) run(); else ask(`\u201c${style.name}\u201d is a Pro design. Write with it and look at it for free; Pro lets you save, copy and print it.`, run, H);
};

/* ---------- the sheet ---------- */

const total = () => sheet.reduce((a, p) => a + p.n, 0);
function counted(write = true) { const b = $('sheet'), n = total(); b.hidden = !n; b.textContent = `Sheet (${n})`; if (write) remember(); }
function add() {
	const twin = sheet.find((p) => same(p.d, D)), n = D.n ?? 1; delete D.n; touched = true;
	if (twin) twin.n = Math.min(99, twin.n + n); else sheet.push({ d: copied(D), n });
	counted(); $('sheet').scrollIntoView({ block: 'nearest', inline: 'nearest' }); say(`Added. ${total()} on the sheet. Open \u201cSheet\u201d to print them together.`);
}
const same = (a: Draft, b: Draft) => JSON.stringify(pack(a)) === JSON.stringify(pack(b)), copied = (d: Draft): Draft => ({ H: { ...d.H, fields: { ...d.H.fields } }, ...(d.pic ? { pic: d.pic } : {}) });
/** Makes a button ask for a second press before something goes that cannot come back. */
function careful(b: HTMLElement, warn: string, go: () => void, needed = () => true) {
	const text = b.textContent!; let t = 0;
	const calm = () => { clearTimeout(t); t = 0; b.textContent = text; };
	b.addEventListener('click', () => { if (t || !needed()) { calm(); go(); } else { b.textContent = warn; t = window.setTimeout(calm, 5000); } });
	return b;
}
function rows() {
	const box = $('pieces'); box.replaceChildren();
	for (const p of sheet) {
		const { w, h } = layout(p.d.H), name = named(p.d.H), many = el('b', { textContent: String(p.n) }), row = el('div', { className: 'piece' });
		const to = (n: number) => {
			p.n = Math.min(99, n); many.textContent = String(p.n); fewer.setAttribute('aria-disabled', String(p.n < 2));
			if (n < 1) { sheet = sheet.filter((q) => q !== p); const next = row.nextElementSibling ?? row.previousElementSibling; row.remove(); next?.querySelector('button')?.focus(); }
			counted(); if (!sheet.length) $<HTMLDialogElement>('list').close();
		};
		const make = (t: string, label: string) => el('button', { type: 'button', className: 'btn small', textContent: t, title: label, ...(t.length < 2 ? { ariaLabel: label } : {}) }), btn = (t: string, label: string, go: () => void) => { const b = make(t, label); b.addEventListener('click', go); return b; };
		const fewer = btn('\u2212', `One fewer: ${name}`, () => { if (p.n > 1) to(p.n - 1); }); fewer.setAttribute('aria-disabled', String(p.n < 2));
		// Back into the boxes, where other words may be waiting that are on no sheet yet.
		const change = () => { const s = styleOf(p.d.H.style)!; drafts.set(s.id, { ...copied(p.d), n: p.n }); sheet = sheet.filter((q) => q !== p); counted(); $<HTMLDialogElement>('list').close(); pick(s); say('It is off the sheet while you change it. Press \u201cAdd to sheet\u201d when it is right.'); };
		const waiting = () => { const d = drafts.get(p.d.H.style); return !!d && !same(d, fresh(styleOf(d.H.style)!)) && !sheet.some((q) => same(q.d, d)); };
		row.append(draw(p.d.H, Math.min(54 / w, 60 / h) * 1.5, isFree(p.d.H) ? {} : { mark: 'PREVIEW' }), el('span', {}, name), fewer, many, btn('+', `One more: ${name}`, () => to(p.n + 1)),
			...(p.d.H.style === 'card' ? [btn('Fill a page', 'Nine of them', () => to(9))] : []), careful(make('Edit', `Change ${name}`), 'The words in the boxes will go. Press again', change, waiting), careful(make('Remove', `Remove ${name}`), 'Press again', () => to(0)));
		box.append(row);
	}
}
function printSheet() {
	const list = sheet.flatMap((p) => Array.from({ length: p.n }, () => p.d.H)), paid = list.filter((h) => !isFree(h)).length, go = () => attempt(pdf(list, 'Handouts'));
	$<HTMLDialogElement>('list').close();
	if (paid) ask(list.length === 1 ? 'The handout on this sheet uses a Pro design. Printing it needs Pro.' : `${paid === list.length ? 'The' : `${paid} of the ${list.length}`} handouts on this sheet ${paid === 1 ? 'uses a Pro design' : 'use Pro designs'}. ${paid === list.length ? 'Printing them needs Pro.' : `Printing them all needs Pro. Take ${paid === 1 ? 'it' : 'those'} off the sheet to print the rest for free.`}`, go); else go();
}

/* ---------- buttons ---------- */

$('save').addEventListener('click', gate(async (H) => { give(await blob(draw(H, 2.5), 'image/png'), named(H) + '.png'); say('Picture saved.'); }));
$('copy').addEventListener('click', gate(copy));
$('print').addEventListener('click', gate((H) => pdf([H], named(H))));
$('add').addEventListener('click', add);
$('sheet').addEventListener('click', () => { rows(); $<HTMLDialogElement>('list').showModal(); });
$('printsheet').addEventListener('click', printSheet);
careful($('empty'), 'Press again to clear', () => { sheet = []; counted(); $<HTMLDialogElement>('list').close(); });
$('every').addEventListener('click', gallery); $('shutgallery').addEventListener('click', () => $<HTMLDialogElement>('gallery').close());
$('larger').addEventListener('click', large); $('stage').addEventListener('click', (e) => { if (e.target instanceof HTMLCanvasElement) large(); }); $('stage').addEventListener('keydown', (e) => { if (e.target instanceof HTMLCanvasElement && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); large(); } }); $('large').addEventListener('click', () => $<HTMLDialogElement>('large').close()); $('large').addEventListener('close', () => $('largest').replaceChildren());
$('shutlist').addEventListener('click', () => $<HTMLDialogElement>('list').close());
$('seed').addEventListener('click', () => { D.H.seed = Math.random().toString(36).slice(2, 8); changed(); });
careful($('again'), 'Your words here will go. Press again', () => { drafts.delete(style.id); pick(style, false); }, () => !same(D, fresh(style)));
$('body').addEventListener('input', () => { D.H.body = $<HTMLTextAreaElement>('body').value; changed(); });
/** A picture dropped or pasted on the page. Words that come with a picture, as from a word processor, stay words. */
const given = (e: Event, t: DataTransfer | null) => {
	if (!t?.files.length || (e.type === 'paste' && t.types.includes('text/plain'))) return;
	e.preventDefault(); const p = [...t.files].find((q) => q.type.startsWith('image/'));
	if (!p) say('That is not a picture. Use a JPG or PNG.'); else if (style.fields.some(([, , kind]) => kind === 'picture')) attempt(load(D, p)); else say('There is no place for a picture on this design.');
};
addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); }); addEventListener('drop', (e) => given(e, e.dataTransfer)); addEventListener('paste', (e) => given(e, e.clipboardData));
addEventListener('pagehide', () => { if (saving) save(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && saving) save(); attempt(follow()); });
addEventListener('storage', (e) => { if (e.key === 'hm-drafts' || e.key === 'hm-sheet') { stale = true; attempt(follow()); } });
$('shut').addEventListener('click', () => $<HTMLDialogElement>('pro').close());
$('keybtn').addEventListener('click', () => ask(pro ? 'Pro is on in this browser. Thank you!' : 'One payment unlocks everything.', null));
$('paper').addEventListener('change', () => store.set('paper', $<HTMLSelectElement>('paper').value));
$('form').addEventListener('submit', (e) => e.preventDefault());
const unlock = async () => {
	const v = $<HTMLInputElement>('key').value; if (!v.trim()) { $('keysay').textContent = 'Paste your key first.'; $('key').focus(); return; }
	if (!(await validKey(v))) { $('keysay').textContent = wrong(v); $('keysay').scrollIntoView({ block: 'nearest' }); return; }
	const kept = store.set('key', tidy(v)); pro = true; $<HTMLDialogElement>('pro').close(); tiles(); show(); say(kept ? 'Pro is on. Thank you!' : 'Pro is on until you close this page: this browser does not let it be remembered. Thank you!'); after?.(); after = null;
};
$('unlock').addEventListener('click', () => attempt(unlock())); $('key').addEventListener('keydown', (e) => { if (e.key === 'Enter') attempt(unlock()); });

function tile(s: Style, cls: string, go: () => void) {
	const [src, width, height] = THUMBS[s.id]!, pic = el('span', { className: 'pic' }, el('img', { src, width, height, alt: '', decoding: 'async' }));
	const b = el('button', { className: cls, type: 'button' }, pic, el('span', {}, s.name, ...(s.free || pro ? [] : [' ', el('i', { textContent: 'Pro' })])));
	b.dataset.id = s.id; b.addEventListener('click', go); return b;
}
/** The row of designs along the top. */
function tiles() {
	const top = $('top'), was = top.scrollLeft; $('keybtn').textContent = pro ? 'Pro is on' : 'I have a key';
	top.replaceChildren(...STYLES.map((s) => { const b = tile(s, 'tile', () => pick(s)); b.setAttribute('aria-pressed', String(s === style)); return b; })); top.scrollLeft = was;
}
/** All of them at once, larger. */
function gallery() {
	const d = $<HTMLDialogElement>('gallery');
	$('gallerytitle').textContent = `All ${STYLES.length} designs`;
	$('gallerysay').textContent = pro ? 'Pick one and put in your own words.' : `${STYLES.filter((s) => s.free).length} are free to save, copy and print. Write with all the others and look at them for free; Pro lets you keep them, for ${PRICE} once.`;
	$('cards').replaceChildren(...STYLES.map((s) => tile(s, 'card', () => { d.close(); pick(s); }))); d.showModal(); d.scrollTop = 0;
}

if (PHONE) PIECES.room = 8e6;
document.querySelectorAll<HTMLAnchorElement>('.mail').forEach((a) => { a.href = `mailto:${MAIL}`; a.textContent = MAIL; });
$<HTMLAnchorElement>('buy').href = SHOP; $('buy').textContent = `Get Pro for ${PRICE}`; $('cost').textContent = `${PRICE} once. No subscription`; $('all').textContent = `All ${STYLES.length} designs to save, copy and print, without the mark`;
attempt((async () => {
	const k = store.get('key'); pro = !!k && (await validKey(k));
	const paper = store.get('paper'); if (paper === 'a4' || paper === 'letter') $<HTMLSelectElement>('paper').value = paper;
	style = styleOf(location.hash.slice(1)) ?? styleOf(store.get('style') ?? '') ?? styleOf('wanted')!; tiles(); document.body.inert = true; // to look at while the lettering loads
	try { await loadFonts(document); await recall(); } finally { document.body.inert = false; }
	pick(style); counted(); await sweep();
})());
