// Draws the awkward cases (long names, long text, tiny text) so a person can look at them. Usage: node scripts/hard.mjs <out dir> [name...]
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from './browser.mjs';
const out = process.argv[2], only = process.argv.slice(3); mkdirSync(out, { recursive: true });
const long = 'The Most Honourable and Ancient Company of Lamplighters, Bellringers and Keepers of the Lower Harbour', word = 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch', para = 'The compass still points at Harrow, whichever way he faces. We drew lots for who should tell him, and the lot fell to me. ';
const L = (style, fields, body) => ({ style, fields, body, seed: 'hard-' + style });
const C = {
	letter: L('letter', { date: `Written at ${long}` }, `# A heading\n\n1. one\n\n${para.repeat(2)}\n\n-- Isolde`),
	letter_runes: L('letter', { date: '3 May', script: 'runes' }, 'Meet me at the mill.\n\n-- Isolde'),
	letter_long: L('letter', { date: '3 May' }, (para.repeat(3) + '\n\n').repeat(6) + '-- Isolde'),
	letter_big: L('letter', { size: '150' }, `# Big\n\n${para}\n\n-- Isolde`),
	journal: L('journal', { date: `Day 41, ${long}` }, para.repeat(3)),
	notice: L('notice', { title: long, from: long }, '- Rats\n- Large rats\n\n10. ten\n11. eleven\n\nTwo silver a tail.'),
	terminal: L('terminal', { title: long }, `${word}\n\n8. eight\n9. nine\n10. ten\n100. hundred`),
	wanted: L('wanted', { name: long, terms: long, reward: long, from: long, title: 'Wanted for questioning' }, para),
	wanted_word: L('wanted', { name: word, reward: '5' }, 'x'),
	decree_heading: L('decree', { from: long, sign: 'Aldric the Fourth of the Nine Rivers', title: long }, `## First\n\nBe it known.\n\nSecond paragraph follows a short one and must not touch the letter. ${para}`),
	decree_short: L('decree', {}, 'Go.\n\n- one\n- two'),
	newspaper: L('newspaper', { paper: long, date: long, price: 'Two Cents and a Farthing', edition: 'Extraordinary Late Evening Edition', headline: long, under: long, caption: long }, para.repeat(8)),
	telegram: L('telegram', { office: long, to: long, from: long, date: '9 Mar' }, 'Mr. Smith met J. Doe at 4 p.m. on St. John St. today. Come at once... Bring 1. rope. **Do not wait.**\n\n1. One thing.\n2. Two.\n\n-- P. Lind.'),
	dossier: L('dossier', { title: long, file: long, subject: long, date: long, stamp: 'EYES ONLY - PROPERTY OF THE BUREAU OF WEIGHTS', image: '' }, para),
	tome_heading: L('tome', { title: long, page: long, note: `${long}. ${long}. I counted nine.` }, `# Head\n\nShort.\n\nNext paragraph after a short one. ${para.repeat(2)}`),
	menu: L('menu', { title: long, under: long, foot: long }, `- Stew: 3 cp\n- Roast boar of the northern forest with turnips: 12 silver, or a good story told well\n- ${long}: 9 cp\n- Ale: free`),
	contract: L('contract', { title: long, sign: `${long}*, Bob, Ann*, ${long}`, seal: 'VK' }, '9. Nine\n10. Ten\n11. Eleven, which runs on for long enough that it has to wrap onto a second line of text.'),
	ransom: L('ransom', {}, `${word} we have him`),
	stone: L('stone', { title: long, emblem: 'eye' }, '- one\n- two\n\nThree keys'),
	card: L('card', { name: long, kind: long, cost: long }, 'Short text.'),
	card_long: L('card', { name: 'Lantern', kind: 'Item', cost: '3 gp' }, para.repeat(5)),
	card_huge: L('card', { name: 'Lantern', kind: 'Item' }, para.repeat(14)),
	playbill: L('playbill', { title: long }, `${para}\nTHE GREAT ZANDER AND HIS TROUPE OF ASTONISHING PERFORMING MECHANICAL ANIMALS FROM THE EAST\nSixpence`),
	playbill_small: L('playbill', { title: 'One Night Only', size: '60' }, 'at the Orpheum\nTHE GREAT ZANDER\nmaster of the unseen world'),
	datapad: L('datapad', { title: long, from: long, status: 'FLAGGED FOR IMMEDIATE INSPECTION' }, para),
};
const js = await build({ stdin: { contents: "export * from './src/styles'; export {loadFonts} from './src/fonts';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'iife', globalName: 'HM', write: false });
const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.setContent('<body></body>'); await p.addScriptTag({ content: js.outputFiles[0].text }); await p.evaluate(() => HM.loadFonts(document));
for (const [n, H] of Object.entries(C)) {
	if (only.length && !only.includes(n)) continue;
	const r = await p.evaluate((H) => { const d = HM.render(H, 1); return { png: d.canvas.toDataURL('image/png').split(',')[1], w: d.w, h: Math.round(d.h), k: d.k, note: d.note, cuts: d.cuts.length }; }, H);
	writeFileSync(`${out}/${n}.png`, Buffer.from(r.png, 'base64')); console.log(n, r.w + 'x' + r.h, 'k', r.k.toFixed(2), 'cuts', r.cuts, r.note ?? '');
}
await b.close();
