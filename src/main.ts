import { type App, type Editor, MarkdownRenderChild, type MarkdownPostProcessorContext, type MarkdownFileInfo, MarkdownView, normalizePath, Notice, Platform, Plugin, PluginSettingTab, setIcon, type SettingDefinitionItem, TFile } from 'obsidian';
import { ATLAS_EVENTS, atlasView } from './atlas';
import { blockFor, odd } from './block';
import { blocksIn, reseeded, wordsAt } from './find';
import { dropFonts, loadFonts } from './fonts';
import { PIECES, Shelf } from './keep';
import { validKey, tidy } from './key';
import { newCanvas, type Pic } from './paper';
import { parseSource } from './parse';
import type { PaperName } from './pdf';
import { advice, blob, printable } from './print';
import { HELP, MAIL } from './pro';
import { STYLES, draw, plan, styleOf, type Drawn, type Handout, type Plan, type Style } from './styles';
import { Gallery, PLAYER_VIEW, PlayerView, ProModal, keyRow, show } from './ui';

interface Settings { key: string; folder: string; paper: PaperName; dpi: string; buttons: boolean }
const DEFAULTS: Settings = { key: '', folder: 'Handouts', paper: 'letter', dpi: '200', buttons: true };
/** Settings as they came from disk, with anything this version cannot use put back to its usual value. */
function clean(d: unknown): Settings {
	const s = { ...DEFAULTS }, from = (typeof d === 'object' && d !== null ? d : {}) as Record<string, unknown>;
	if (typeof from.key === 'string') s.key = from.key;
	if (typeof from.folder === 'string') s.folder = from.folder;
	if (from.paper === 'a4' || from.paper === 'letter') s.paper = from.paper;
	if (from.dpi === '150' || from.dpi === '200' || from.dpi === '300') s.dpi = from.dpi;
	if (typeof from.buttons === 'boolean') s.buttons = from.buttons;
	return s;
}
const PICTURES = /^(png|jpe?g|webp|gif|bmp|avif|svg)$/i;

export default class HandoutMaker extends Plugin {
	settings: Settings = { ...DEFAULTS };
	pro = false;
	private open = new Set<Block>();
	/** Handouts and pictures as they were drawn or read last, so that scrolling back to one shows it at once. */
	readonly drawn = new Shelf<Drawn>(Platform.isMobile ? 6e6 : 28e6);
	private readonly pictures = new Shelf<Pic>(8e6);
	private waiting: { b: Block; go: () => void }[] = [];
	private busy = false;
	private quiet = 0;

	async onload() {
		if (Platform.isMobile) PIECES.room = 8e6;
		await this.reload();
		this.registerView(PLAYER_VIEW, (leaf) => new PlayerView(leaf));
		this.registerMarkdownCodeBlockProcessor('handout', (src, el, ctx) => { const b = new Block(this, src, el, ctx); ctx.addChild(b); return b.render(); });
		this.addRibbonIcon('scroll-text', 'Insert a handout', () => {
			const v = this.app.workspace.getActiveViewOfType(MarkdownView), ed = v ? (v.getMode() === 'source' ? v.editor : undefined) : this.app.workspace.activeEditor?.editor;
			if (ed) this.insert(ed); else new Notice('Open a note in editing view first.');
		});
		this.addCommand({ id: 'insert', name: 'Insert a handout', editorCallback: (ed: Editor) => this.insert(ed) });
		this.addCommand({ id: 'print-note', name: 'Print every handout in this note', editorCallback: (e: Editor, v: MarkdownView | MarkdownFileInfo) => { if (v.file) this.attempt(this.printNote(v.file, e.getValue())); } });
		this.addCommand({ id: 'save-note', name: 'Save every handout in this note as pictures', editorCallback: (e: Editor, v: MarkdownView | MarkdownFileInfo) => { if (v.file) this.attempt(this.saveNote(v.file, e.getValue())); } });
		this.addCommand({ id: 'clear-players', name: 'Clear the player window', callback: () => { for (const l of this.app.workspace.getLeavesOfType(PLAYER_VIEW)) if (l.view instanceof PlayerView) l.view.blank(); } });
		this.registerEvent(this.app.workspace.on('editor-menu', (menu, ed) => {
			if (ed.somethingSelected()) menu.addItem((i) => i.setTitle('Turn into a handout\u2026').setIcon('scroll-text').onClick(() => this.insert(ed)));
		}));
		for (const name of ATLAS_EVENTS) this.registerEvent(this.app.workspace.on(name as 'layout-change', () => this.redraw()));
		this.addSettingTab(new Tab(this.app, this));
	}
	onunload() { window.clearTimeout(this.quiet); dropFonts(this.home); this.forget(); }
	private readonly forget = () => { PIECES.clear(); this.drawn.clear(); this.pictures.clear(); };

	private async reload() {
		this.settings = clean(await this.loadData());
		this.pro = !!this.settings.key && (await validKey(this.settings.key));
	}
	/** Another device changed the settings, perhaps by adding the key. */
	async onExternalSettingsChange() { await this.reload(); this.redraw(); }

	/** Says what is going on while something takes a while. */
	private async telling<T>(what: string, job: () => Promise<T>): Promise<T> {
		const n = new Notice(what, 0);
		await new Promise((go) => { window.setTimeout(go, 50); }); // so that it is on the screen before the work begins
		try { return await job(); } finally { n.hide(); }
	}

	/** Runs something a button or a command asked for, and says so when it cannot be done. */
	attempt(job: Promise<unknown>) {
		job.catch((e: unknown) => { console.error('Handout Maker', e); new Notice(`That did not work: ${e instanceof Error ? e.message : String(e)}`, 10000); });
	}

	private get home() { return this.app.workspace.containerEl.ownerDocument; }
	ready() { return loadFonts(this.home); }
	/** Remembers which handouts are open. What was kept for them is let go when none has been for five minutes. */
	track(b: Block, on: boolean) {
		if (on) this.open.add(b); else this.open.delete(b);
		window.clearTimeout(this.quiet);
		if (!this.open.size) this.quiet = window.setTimeout(this.forget, 300000);
	}
	redraw() { for (const b of this.open) void b.render(); }
	/** Resolves when it is this block's turn to be drawn. They are drawn one at a time, the one nearest to what is on the screen first, so that a note full of handouts opens at once. */
	turn(b: Block): Promise<void> {
		return new Promise((go) => { this.waiting.push({ b, go }); if (!this.busy) { this.busy = true; window.setTimeout(this.next); } });
	}
	private readonly next = () => {
		let first = 0, least = Infinity;
		this.waiting.forEach(({ b }, i) => { const d = b.away(); if (d < least) { least = d; first = i; } });
		const [one] = this.waiting.splice(first, 1);
		if (!one) { this.busy = false; return; }
		one.go(); window.setTimeout(this.next);
	};
	async save() { await this.saveData(this.settings); }
	allowed(H: Handout) { return this.pro || !!styleOf(H.style)?.free; }

	async unlock(text: string): Promise<boolean> {
		if (!(await validKey(text))) return false;
		this.settings.key = tidy(text); this.pro = true;
		await this.save(); this.redraw();
		return true;
	}

	insert(ed: Editor) {
		// Taken now, because the window that opens can change the selection.
		const text = ed.getSelection().trim(), a = ed.getCursor('from'), z = ed.getCursor('to'), held = blocksIn(ed.getValue()).find((b) => a.line <= b.end && z.line >= b.start && (a.line > b.start || z.line < b.end)), last = held && Math.min(held.end, ed.lastLine());
		const under = last === undefined ? undefined : { line: last, ch: ed.getLine(last).length }, from = under ?? a, to = under ?? z, around = () => ed.getRange({ line: from.line, ch: 0 }, { line: to.line, ch: ed.getLine(to.line)?.length ?? 0 }), was = around();
		new Gallery(this.app, this, text, (s) => {
			// A sync can change the note while the window is open. Nothing is replaced but the words that were chosen.
			if (around() !== was) { new Notice('The note changed in the meantime. Select the text again.'); return; }
			// The block needs lines of its own, wherever the cursor or the selection was.
			const head = ed.getLine(from.line).slice(0, from.ch), tail = ed.getLine(to.line).slice(to.ch), bare = !head.trim();
			const put = (bare ? '' : '\n\n') + blockFor(s, text) + (tail.trim() ? '\n\n' : to.line === ed.lastLine() ? '\n' : '');
			ed.replaceRange(put, bare ? { line: from.line, ch: 0 } : from, to);
			// Under the block, not in it: an editor that shows pictures then shows this one at once, and its words after a click.
			const start = from.line + (bare ? 0 : 2), end = from.line + put.trimEnd().split('\n').length;
			ed.setCursor({ line: end, ch: 0 });
			ed.focus();
			window.setTimeout(() => ed.scrollIntoView({ from: { line: start, ch: 0 }, to: { line: end, ch: 0 } }), 150);
		}).open();
	}

	/** A note with one block of each free design, to look at and to change. The settings, where the button is, make way for it. */
	async examples() {
		(this.app as App & { setting?: { close?: () => void } }).setting?.close?.();
		const free = STYLES.filter((s) => s.free), { vault, workspace } = this.app;
		const text = ['Click a handout to change its words. The line `---` divides its fields from its text.', ...free.map((s) => `## ${s.name}\n\n${s.about}\n\n${blockFor(s)}`), `The other ${STYLES.length - free.length} designs are in the gallery: press the scroll button on the left, or run the command \u201cInsert a handout\u201d.`].join('\n\n');
		let path = 'Handout examples.md'; for (let n = 2; vault.getAbstractFileByPath(path); n++) path = `Handout examples ${n}.md`;
		await workspace.getLeaf('tab').openFile(await vault.create(path, text), { active: true });
	}

	/** Reads a block's text into a handout, with its picture loaded. `missing` is a picture that was not found. */
	async read(src: string, notePath: string): Promise<{ H: Handout; missing?: string; pic?: string }> {
		await this.ready();
		const { fields, body } = parseSource(src), style = fields.style || 'letter';
		const H: Handout = { style, fields, body, seed: fields.seed || `${notePath}|${style}|${fields.name ?? fields.title ?? ''}` };
		const ref = fields.image;
		if (!ref) return { H };
		const link = ref.replace(/^!?\[\[|\]\]$/g, '').replace(/^!?\[[^\]]*\]\(<?|>?\)$/g, '').split('|')[0]!.split('#')[0]!.trim();
		let path = link;
		try { path = decodeURIComponent(link); } catch { /* a stray % is part of the name */ }
		const file = this.app.metadataCache.getFirstLinkpathDest(path, notePath);
		if (!file) return { H, missing: `Picture not found: ${path}` };
		const bad = { H, missing: `This picture cannot be used: ${path}. Save it as PNG or JPEG.` };
		if (!PICTURES.test(file.extension)) return bad;
		const pic = `${file.path}|${file.stat.mtime}|${file.stat.size}`, old = this.pictures.get(pic);
		if (old) { H.pic = old; return { H, pic }; }
		try { H.pic = await this.picture(file); } catch { return bad; }
		this.pictures.put(pic, H.pic, H.pic.width * H.pic.height);
		return { H, pic };
	}

	private async picture(file: TFile): Promise<Pic> {
		const svg = file.extension.toLowerCase() === 'svg';
		const data = await this.app.vault.readBinary(file), url = svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new TextDecoder().decode(data))}` : URL.createObjectURL(new Blob([data], { type: `image/${file.extension.toLowerCase()}` }));
		try {
			const img = createEl('img');
			img.src = url;
			await img.decode();
			const w = img.naturalWidth || 800, h = img.naturalHeight || 800, k = Math.min(1, 2400 / Math.max(w, h));
			const c = newCanvas(w * k, h * k), g = c.getContext('2d');
			if (g) { g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); g.getImageData(0, 0, 1, 1); }
			return c;
		} finally { URL.revokeObjectURL(url); }
	}

	/** The handouts in a note, top to bottom. `skipped` counts blocks that name no design we have. */
	async inNote(file: TFile, text: string): Promise<{ list: Handout[]; skipped: number }> {
		const all: Handout[] = [];
		for (const b of blocksIn(text)) if (!b.hidden) all.push((await this.read(b.src, file.path)).H);
		const list = all.filter((h) => styleOf(h.style));
		return { list, skipped: all.length - list.length };
	}

	get scale() { return Math.max(1, Math.min(4, Number(this.settings.dpi) / 96 || 2)); }

	/** The folder to save in, made when it is not there. A folder that differs only in capitals is the same one. */
	private async folder(): Promise<string> {
		const { vault } = this.app, want = this.settings.folder.trim() ? normalizePath(this.settings.folder.trim()) : '/';
		if (want === '/' || want === '.') return '';
		const all = vault.getAllFolders(), there = all.find((f) => f.path === want) ?? all.find((f) => f.path.toLowerCase() === want.toLowerCase());
		if (there) return there.path;
		await vault.createFolder(want);
		return want;
	}

	private async write(name: string, ext: string, data: ArrayBuffer): Promise<TFile> {
		const { vault } = this.app, folder = await this.folder();
		const plainName = name.replace(/[\\/:*?"<>|#^[\]]/g, '').replace(/\s+/g, ' ').replace(/^\.+/, '').trim().slice(0, 80).replace(/[. ]+$/, '') || 'Handout', base = folder ? `${folder}/${plainName}` : plainName;
		const taken = new Set((folder ? vault.getFolderByPath(folder)?.children ?? [] : vault.getRoot().children).map((f) => f.path.toLowerCase()));
		let path = `${base}.${ext}`;
		for (let n = 2; taken.has(path.toLowerCase()); n++) path = `${base} ${n}.${ext}`;
		return vault.createBinary(path, data);
	}

	async savePicture(H: Handout, tell = true): Promise<TFile> {
		await this.ready();
		const f = await this.write(nameOf(H), 'png', await (await blob(draw(H, this.scale), 'image/png')).arrayBuffer());
		if (tell) new Notice(`Saved ${f.path}`);
		return f;
	}

	async copy(H: Handout, win: Window & typeof globalThis = window) {
		await this.ready();
		try {
			await win.navigator.clipboard.write([new win.ClipboardItem({ 'image/png': blob(draw(H, Math.min(2, this.scale)), 'image/png') })]);
			new Notice('Picture copied. Paste it into a chat or a virtual tabletop.');
		} catch { new Notice('This device would not let the picture be copied. Save it instead.'); }
	}

	async print(list: Handout[], name: string, left = '') {
		await this.ready();
		if (!list.length) return;
		const { pdf, long, less } = await this.telling(`Drawing ${list.length > 1 ? `${list.length} handouts` : 'the page'}\u2026`, () => printable(list, Math.max(2, Math.min(3.125, this.scale * 1.25)), this.settings.paper, name));
		const f = await this.write(name, 'pdf', pdf.buffer as ArrayBuffer);
		const ws = this.app.workspace, main = ws.getMostRecentLeaf(ws.rootSplit);
		if (main) ws.setActiveLeaf(main); // never opens in the players' window
		await ws.getLeaf('tab').openFile(f, { active: true }); // a new tab stays behind the others otherwise
		new Notice(`Saved ${f.path}. To put it on paper, press the three dots above it and choose \u201cOpen in default app\u201d. ${advice(long, less, list.length)}${left}`, 12000);
	}

	/** The handouts a whole-note command can use, after saying why there are none or asking for Pro. */
	private async whole(file: TFile, text: string, doing: 'Print' | 'Save', again: () => void, some: (list: Handout[], left: string) => Promise<void>): Promise<{ list: Handout[]; left: string } | null> {
		const { list, skipped } = await this.inNote(file, text), left = skipped ? ` Left out ${skipped === 1 ? 'one block' : `${skipped} blocks`} with a design name that does not exist.` : '';
		if (!list.length) { new Notice(`There are no handouts in this note yet.${left}`); return null; }
		const free = list.filter((h) => this.allowed(h)), paid = list.length - free.length, verb = doing === 'Print' ? 'Printing' : 'Saving';
		if (!paid) return { list, left };
		new ProModal(this.app, this, list.length === 1 ? `The handout in this note uses a Pro design. ${verb} it needs Pro.` : `${paid} of the ${list.length} handouts in this note ${paid === 1 ? 'uses a Pro design' : 'use Pro designs'}. ${verb} them all needs Pro.`, undefined, again, free.length ? { text: `${doing} only the ${free.length === 1 ? 'free one' : `${free.length} free ones`}`, go: () => this.attempt(some(free, left)) } : undefined).open();
		return null;
	}
	private async printNote(file: TFile, text: string): Promise<void> {
		const go = (list: Handout[], left: string) => this.print(list, `${file.basename} handouts`, left), got = await this.whole(file, text, 'Print', () => this.attempt(this.printNote(file, text)), go);
		if (got) await go(got.list, got.left);
	}
	private async saveNote(file: TFile, text: string): Promise<void> {
		const go = async (list: Handout[], left: string) => {
			await this.telling(`Drawing ${list.length > 1 ? `${list.length} pictures` : 'the picture'}\u2026`, async () => { for (const H of list) await this.savePicture(H, false); });
			new Notice(`Saved ${list.length === 1 ? 'one picture' : `${list.length} pictures`} in ${this.settings.folder.trim() || 'the vault'}.${left}`, 8000);
		};
		const got = await this.whole(file, text, 'Save', () => this.attempt(this.saveNote(file, text)), go);
		if (got) await go(got.list, got.left);
	}

	/** Shows it in Atlas VTT, which tells the game master itself when neither its player window nor an online table is open. */
	async atlas(H: Handout) {
		await this.ready();
		const view = atlasView(this.app);
		if (!view) { new Notice('Atlas VTT is not switched on.'); return; }
		const pic = await blob(draw(H, 2, this.allowed(H) ? {} : { mark: 'PREVIEW' }), 'image/png');
		if (await view.showImage(await pic.arrayBuffer(), nameOf(H))) new Notice('Your players can see it in Atlas VTT now.');
	}

	async players(H: Handout) {
		await this.ready();
		const ws = this.app.workspace;
		let leaf = ws.getLeavesOfType(PLAYER_VIEW)[0];
		const open = !!leaf;
		if (!leaf) {
			leaf = Platform.isDesktopApp ? ws.openPopoutLeaf({ size: { width: 900, height: 900 } }) : ws.getLeaf('tab');
			await leaf.setViewState({ type: PLAYER_VIEW, active: true });
		}
		await leaf.loadIfDeferred();
		if (leaf.view instanceof PlayerView) leaf.view.put(draw(H, 2, this.allowed(H) ? {} : { mark: 'PREVIEW' }));
		if (leaf.view.containerEl.ownerDocument === this.home) await ws.revealLeaf(leaf);
		else if (open) new Notice('It is in the player window now.');
	}
}

const nameOf = (H: Handout) => { const s = styleOf(H.style); return H.fields.file && s?.id !== 'dossier' ? H.fields.file.replace(/\.(png|jpe?g|webp|svg|pdf)$/i, '') : [s?.name ?? 'Handout', H.fields.name ?? H.fields.title ?? H.fields.headline ?? H.fields.date ?? ''].filter(Boolean).join(' - '); };

/** One handout drawn in a note. */
class Block extends MarkdownRenderChild {
	private turn = 0;
	private full = false;
	constructor(private plugin: HandoutMaker, private src: string, el: HTMLElement, private ctx: MarkdownPostProcessorContext) { super(el); }
	onload() { this.plugin.track(this, true); }
	onunload() { this.turn++; this.plugin.track(this, false); }
	/** How far it is from what is on the screen now. */
	away() { const el = this.containerEl, r = el.getBoundingClientRect(); return !el.isConnected ? 1e9 : r.bottom < 0 ? -r.bottom : Math.max(0, r.top - el.win.innerHeight); }

	async render() {
		const turn = ++this.turn, P = this.plugin, el = this.containerEl;
		const { H, missing, pic } = await P.read(this.src, this.ctx.sourcePath), s = styleOf(H.style);
		if (turn !== this.turn) return;
		if (!s) {
			el.empty();
			el.createDiv({ cls: 'handout-maker-note', text: `There is no design called \u201c${H.style}\u201d. Try one of: ${STYLES.map((q) => q.id).join(', ')}.` });
			return;
		}
		const ok = P.allowed(H), dpr = el.win.devicePixelRatio || 1, wide = Platform.isMobile ? el.clientWidth : 0;
		const key = JSON.stringify([H.seed, this.src, pic, ok, dpr, wide]);
		let made = P.drawn.get(key);
		if (!made) {
			try {
				const p = plan(H, ok ? {} : { mark: 'PREVIEW' }), k = Math.min(2, Math.max(1.25, dpr * (wide ? Math.min(1, wide / p.w) : 1)));
				if (!this.full) this.put(H, s, ok, missing, p); // its room and its buttons first, so that nothing moves later
				await P.turn(this);
				if (turn !== this.turn) return;
				made = P.drawn.get(key) ?? p.draw(k); // the same block may be open twice, and the other one was first
			} catch (e) {
				console.error('Handout Maker', e);
				el.empty(); el.createDiv({ cls: 'handout-maker-note', text: 'This handout could not be drawn. Please check its fields.' });
				return;
			}
			P.drawn.put(key, made, made.canvas.width * made.canvas.height);
		}
		this.put(H, s, ok, missing, made, made); this.full = true;
	}

	/** Fills the block: the picture, or the room it will need, with what there is to say about it and the buttons. */
	private put(H: Handout, s: Style, ok: boolean, missing: string | undefined, { w, h }: Pick<Plan, 'w' | 'h'>, made?: Drawn) {
		const P = this.plugin, el = this.containerEl, note = made?.note;
		el.empty();
		el.addClass('handout-maker');
		const c = made ? show(el, made.canvas, 'handout-maker-picture') : el.createEl('canvas', { cls: 'handout-maker-picture handout-maker-wait' });
		if (!made) { c.width = Math.round(w); c.height = Math.round(h); }
		c.setText(`${s.name}: ${H.body}`); // read out by screen readers; an aria-label would pop up as a tooltip
		c.setCssProps({ '--handout-maker-width': `${Math.round(w)}px` });
		c.addEventListener('click', () => this.edit());
		if (missing) el.createDiv({ cls: 'handout-maker-note', text: missing });
		if (note) el.createDiv({ cls: 'handout-maker-note', text: note });
		const say = odd(H.fields, s, parseSource(this.src).twice);
		if (say) el.createDiv({ cls: 'handout-maker-note handout-maker-odd', text: say }); // hidden by the styles outside an editor
		if (!P.settings.buttons) return;
		const bar = el.createDiv({ cls: 'handout-maker-bar' });
		const gate = (go: () => Promise<unknown>) => () => {
			if (P.allowed(H)) { P.attempt(go()); return; }
			new ProModal(P.app, P, `\u201c${s.name}\u201d is a Pro design. You can write with it and look at it here for free; Pro lets you save, copy and print it.`, H, () => P.attempt(go())).open();
		};
		const add = (icon: string, label: string, tip: string, go: () => void) => { const b = bar.createEl('button', { cls: 'handout-maker-button', attr: { 'aria-label': tip } }); setIcon(b.createSpan(), icon); b.createSpan({ text: label }); b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); go(); }); return b; };
		add('pencil', 'Edit', 'Change the words', () => this.edit()).addClass('handout-maker-edit'); // hidden by the styles outside an editor
		add('copy', 'Copy', 'Copy as a picture', gate(() => P.copy(H, el.win as Window & typeof globalThis)));
		add('image-down', 'Save', 'Save as a picture in your vault', gate(() => P.savePicture(H)));
		add('printer', 'Print', 'Make a page to print, at real size', gate(() => P.print([H], nameOf(H))));
		add('monitor-up', 'Players', Platform.isDesktopApp ? 'Show it on its own in a second window' : 'Show it on its own in a new tab', () => P.attempt(P.players(H)));
		if (atlasView(P.app)) add('map', 'Atlas', 'Show it in the player window or online table of Atlas VTT', () => P.attempt(P.atlas(H)));
		if (P.app.vault.getFileByPath(this.ctx.sourcePath)?.extension === 'md') add('dices', 'Shuffle', 'Same words, other stains, folds and details', () => P.attempt(this.reseed()));
		if (!ok) bar.createSpan({ cls: 'handout-maker-badge', text: 'Pro design' });
	}

	/** In an editor, a click on the picture opens its words. */
	private edit() {
		const el = this.containerEl;
		if (!el.closest('.cm-editor') || el.closest('.internal-embed')) return;
		const leaf = this.plugin.app.workspace.getLeavesOfType('markdown').find((l) => l.view.containerEl.contains(el));
		if (!(leaf?.view instanceof MarkdownView)) return;
		const ed = leaf.view.editor, line = wordsAt(ed.getValue(), this.src, this.ctx.getSectionInfo(el)?.lineStart);
		if (line === null) return;
		ed.setCursor({ line, ch: ed.getLine(line).length });
		ed.focus();
	}

	/** Writes a fresh `seed:` line into the block, so the paper comes out differently and stays that way. */
	private async reseed() {
		const { vault } = this.plugin.app, file = vault.getFileByPath(this.ctx.sourcePath), near = this.ctx.getSectionInfo(this.containerEl)?.lineStart;
		if (!file) return;
		const seed = Math.random().toString(36).slice(2, 7);
		let done = false;
		for (const l of this.plugin.app.workspace.getLeavesOfType('markdown')) if (l.view instanceof MarkdownView && l.view.file === file) await l.view.save();
		await vault.process(file, (text) => { const now = reseeded(text, this.src, seed, near); done = now !== null; return now ?? text; });
		if (!done) new Notice(`This block could not be changed from here. Add a line to it yourself: seed: ${seed}`, 10000);
	}
}

class Tab extends PluginSettingTab {
	constructor(app: App, private hm: HandoutMaker) { super(app, hm); }
	getSettingDefinitions(): SettingDefinitionItem[] {
		const P = this.hm;
		return [
			{ name: 'Start here', desc: `Open a note, then ${Platform.isMobile ? '' : 'press the scroll button on the left or '}run the command \u201cInsert a handout\u201d. The example note has one of each free design, to try things out.`, render: (s) => { s.addButton((b) => b.setButtonText('Make an example note').onClick(() => { P.attempt(P.examples()); })); } },
			{ name: 'Folder for saved handouts', desc: 'Pictures and pages to print go here. Leave it empty to use the top of the vault.', control: { type: 'text', key: 'folder' } },
			{ name: 'Paper', desc: 'For printing.', control: { type: 'dropdown', key: 'paper', options: { letter: 'Letter', a4: 'A4' } } },
			{ name: 'Picture sharpness', desc: 'Higher looks better when zoomed or printed, and makes bigger files.', control: { type: 'dropdown', key: 'dpi', options: { '150': 'Small files', '200': 'Normal', '300': 'Sharpest' } } },
			{ name: 'Buttons under each handout', control: { type: 'toggle', key: 'buttons' } },
			{
				type: 'group', heading: 'Pro', items: [
					{ name: 'Status', desc: P.pro ? 'Pro is on. Thank you!' : `${STYLES.filter((s) => s.free).length} of ${STYLES.length} designs are free to save and print. The rest can be tried in your notes.`, visible: () => true },
					{ name: 'Get Pro', desc: 'What is in it, and where to buy it.', visible: () => !P.pro, action: () => { new ProModal(P.app, P, 'One payment unlocks everything.', undefined, () => this.update()).open(); } },
					{ name: 'I have a key', visible: () => !P.pro, render: (s) => { keyRow(s, P, () => this.update()); } },
					{ name: 'Remove the key', desc: 'Also removes it from other devices that sync this vault with its settings.', visible: () => P.pro, render: (s) => { s.addButton((b) => b.setButtonText('Remove').onClick(async () => { P.settings.key = ''; P.pro = false; await P.save(); P.redraw(); this.update(); })); } },
				],
			},
			{ name: 'Help', desc: `Every design and field is listed at ${HELP.replace('https://', '')}. For a lost key, a refund or a question write to ${MAIL}`, action: () => { this.containerEl.win.open(HELP); } },
		];
	}
	getControlValue(key: string) { return this.hm.settings[key as keyof Settings]; }
	async setControlValue(key: string, value: unknown) {
		Object.assign(this.hm.settings, { [key]: value });
		await this.hm.save();
		if (key === 'buttons') this.hm.redraw();
	}
}
