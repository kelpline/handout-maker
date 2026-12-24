import { App, ItemView, Modal, Notice, SearchComponent, Setting } from 'obsidian';
import type HandoutMaker from './main';
import { wrong } from './key';
import { MAIL, PRICE, SHOP } from './pro';
import { STYLES, draw, layout, plan, type Handout, type Style } from './styles';

export const PLAYER_VIEW = 'handout-maker-players';

/** Copies a finished picture into a canvas of the element's own window, so pop-out windows show it too. */
export function show(el: HTMLElement, from: HTMLCanvasElement, cls: string): HTMLCanvasElement {
	const c = el.createEl('canvas', { cls });
	c.width = from.width; c.height = from.height;
	c.getContext('2d')?.drawImage(from, 0, 0);
	return c;
}

/** A blank window with nothing in it but the handout, for a second screen or a shared one. */
export class PlayerView extends ItemView {
	navigation = false;
	getViewType() { return PLAYER_VIEW; }
	getDisplayText() { return 'Handout'; }
	getIcon() { return 'scroll-text'; }
	async onOpen() { this.contentEl.addClass('handout-maker-stage'); this.blank(); return Promise.resolve(); }
	blank() { this.contentEl.empty(); this.contentEl.createDiv({ cls: 'handout-maker-stage-empty', text: 'The next handout will appear here.' }); }
	put(c: HTMLCanvasElement) { this.contentEl.empty(); show(this.contentEl, c, 'handout-maker-stage-picture'); }
}

/** Other words people look for a design by: a kind of game, a place, another name. */
const ALSO: Record<string, string> = {
	letter: 'fantasy medieval mail note secret', notice: 'fantasy tavern job quest sign flyer', scrap: 'horror clue message blood', journal: 'diary clue horror log', terminal: 'scifi computer console hacker log space cyberpunk', wanted: 'western bounty criminal fantasy',
	map: 'pirate island chart sea fantasy', newspaper: 'press noir 1920s cthulhu detective headline', scroll: 'fantasy spell prophecy parchment oath', book: 'grimoire spellbook cover tome fantasy', potion: 'bottle alchemy magic item poison label fantasy', phone: 'modern text chat sms smartphone horror',
	photo: 'picture polaroid modern horror evidence clue', dossier: 'file secret spy report modern noir redacted', record: 'hospital asylum medical patient police form horror', postcard: 'mail travel holiday stamp vintage', badge: 'id pass card modern access scifi security', plaque: 'memorial brass sign museum metal',
	decree: 'king queen law royal fantasy medieval proclamation', card: 'magic item loot weapon treasure fantasy', stone: 'grave tomb ruins dwarf runes carved fantasy', menu: 'tavern inn food drink prices', contract: 'devil deal pact agreement infernal', telegram: '1920s western noir wire war',
	ransom: 'kidnap crime threat modern horror', tome: 'grimoire lore spell book page fantasy', playbill: 'theatre circus show poster victorian', datapad: 'scifi space tablet cyberpunk screen',
};

/** Every design with its sample, to pick from. */
export class Gallery extends Modal {
	constructor(app: App, private plugin: HandoutMaker, private text: string, private pick: (s: Style) => void) { super(app); }
	onOpen() {
		this.modalEl.addClass('handout-maker-gallery');
		this.setTitle(this.text ? 'Turn the selected text into\u2026' : 'Pick a handout');
		const find = new SearchComponent(this.contentEl).setPlaceholder('Search designs');
		const grid = this.contentEl.createDiv({ cls: 'handout-maker-grid' }), none = this.contentEl.createDiv({ cls: 'handout-maker-note', text: 'No design fits that. Try one word, such as letter, horror or tavern.' }), all: [HTMLElement, string][] = [];
		none.hide();
		find.onChange((v) => { const q = v.toLowerCase().trim().split(/\s+/).map((w) => w.replace(/-/g, '').replace(/s$/, '')); let n = 0; for (const [b, words] of all) { const on = q.every((w) => words.includes(w)); b.toggle(on); if (on) n++; } none.toggle(!n); });
		const jobs: (() => void)[] = [];
		for (const s of STYLES) {
			const b = grid.createEl('button', { cls: 'handout-maker-tile' });
			const pic = b.createDiv({ cls: 'handout-maker-tile-picture' });
			const cap = b.createDiv({ cls: 'handout-maker-tile-name' });
			cap.createSpan({ text: s.name });
			if (!s.free && !this.plugin.pro) cap.createSpan({ cls: 'handout-maker-badge', text: 'Pro' });
			b.createDiv({ cls: 'handout-maker-tile-about', text: s.about });
			b.addEventListener('click', () => { this.close(); this.pick(s); });
			all.push([b, `${s.name} ${s.id} ${s.about} ${ALSO[s.id] ?? ''} ${s.free ? 'free' : 'pro'}`.toLowerCase().replace(/-/g, '')]);
			jobs.push(() => {
				const { drawn } = this.plugin, dpr = Math.min(2, Math.max(1.25, this.containerEl.win.devicePixelRatio || 1)), key = `sample ${s.id} ${dpr}`;
				let d = drawn.get(key);
				if (!d) { const p = plan(sample(s)); d = p.draw(Math.min(185 / p.w, 175 / p.h) * dpr); drawn.put(key, d, d.canvas.width * d.canvas.height); }
				show(pic, d.canvas, 'handout-maker-thumb');
			});
		}
		void this.plugin.ready().then(() => {
			const next = () => { const j = jobs.shift(); if (!j || !this.containerEl.isConnected) return; j(); this.containerEl.win.requestAnimationFrame(next); };
			next();
		});
	}
	onClose() { this.contentEl.empty(); }
}

const sample = (s: Style): Handout => ({ style: s.id, fields: s.sample.fields, body: s.sample.body, seed: 'sample-' + s.id });

/** Shown when a Pro design or a Pro command is used without a key. */
export class ProModal extends Modal {
	constructor(app: App, private plugin: HandoutMaker, private why: string, private subject?: Handout, private then?: () => void, private instead?: { text: string; go: () => void }) { super(app); }
	onOpen() {
		this.modalEl.addClass('handout-maker-pro');
		this.setTitle('Handout Maker Pro');
		const row = this.contentEl.createDiv({ cls: 'handout-maker-pro-row' });
		if (this.subject) { // small on purpose: what it will look like, not a copy to keep
			const { w, h } = layout(this.subject); show(row.createDiv({ cls: 'handout-maker-pro-picture' }), draw(this.subject, Math.min(230 / w, 300 / h) * Math.min(1.5, this.containerEl.win.devicePixelRatio || 1)), 'handout-maker-thumb');
		}
		const side = row.createDiv({ cls: 'handout-maker-pro-side' });
		side.createEl('p', { text: this.why });
		const ul = side.createEl('ul');
		for (const t of [`All ${STYLES.length} designs to copy, save, print and show to players, without the mark`, 'Item cards print nine to a sheet, with cut marks', `${PRICE} once. No subscription, works offline, on all your own devices`, 'You get a key straight away. Paste it below. Full refund within 14 days']) ul.createEl('li', { text: t });
		const row2 = new Setting(this.contentEl), other = this.instead;
		if (other) row2.addButton((b) => b.setButtonText(other.text).onClick(() => { this.close(); other.go(); }));
		row2.addButton((b) => b.setButtonText(`Get Pro for ${PRICE}`).setCta().onClick(() => { this.containerEl.win.open(SHOP); }));
		keyRow(new Setting(this.contentEl), this.plugin, () => { this.close(); this.then?.(); });
		const p = this.contentEl.createEl('p', { cls: 'handout-maker-note', text: 'Lost your key, want a refund or have a question? Write to ' });
		p.createEl('a', { text: MAIL, href: `mailto:${MAIL}` });
	}
	onClose() { this.contentEl.empty(); }
}

export function keyRow(s: Setting, plugin: HandoutMaker, done: () => void) {
	let value = '';
	s.setName('I have a key').setDesc('Paste it here. It is checked on this device and nothing is sent.');
	s.descEl.setAttribute('role', 'status');
	const check = async () => {
		if (!value.trim()) return;
		if (await plugin.unlock(value)) { new Notice('Pro is on. Thank you!'); done(); }
		else { s.setDesc(wrong(value)); s.descEl.addClass('handout-maker-wrong'); }
	};
	s.addText((t) => {
		t.setPlaceholder('HM1-\u2026').onChange((v) => { value = v; });
		for (const a of ['autocapitalize', 'autocomplete', 'autocorrect']) t.inputEl.setAttribute(a, 'off'); // a phone must not improve it
		t.inputEl.spellcheck = false; t.inputEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') void check(); });
	});
	s.addButton((b) => b.setButtonText('Unlock').onClick(() => void check()));
}
