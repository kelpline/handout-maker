// Writes DESIGNS.md, NOTICE.md, the pictures in assets/ and the small ones of the web page from the code itself. Usage: node scripts/docs.mjs
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { FONTS } from './licences.mjs';
import { chromium } from './browser.mjs';
mkdirSync('assets/designs', { recursive: true });
const js = await build({ stdin: { contents: "export * from './src/styles'; export {loadFonts} from './src/fonts'; export {blockFor} from './src/block';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'iife', globalName: 'HM', write: false });
const b = await chromium.launch(), p = await b.newPage(); await p.setContent('<body></body>'); await p.addScriptTag({ content: js.outputFiles[0].text }); await p.evaluate(() => HM.loadFonts(document));
const S = await p.evaluate(() => HM.STYLES.map((s) => {
	const H = { style: s.id, fields: s.sample.fields, body: s.sample.body, seed: 'sample-' + s.id }, c = HM.draw(H, 1.5), { w, h } = HM.layout(H), k = Math.min(276 / w, 344 / h), big = HM.draw(H, k * 2), t = document.createElement('canvas');
	t.width = Math.round(w * k); t.height = Math.round(h * k); const g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, t.width, t.height);
	return { thumb: t.toDataURL('image/webp', 0.68), tw: t.width, th: t.height, id: s.id, name: s.name, free: s.free, about: s.about, fields: s.fields, block: HM.blockFor(s), png: c.toDataURL('image/webp', 0.86).split(',')[1], w: Math.round(c.width / 1.5) };
}));
await b.close();
let md = '# Every design\n\nIn Obsidian each one starts with ```` ```handout ```` and `style:`. Then come its fields, a line of three dashes, and your text. In the browser the same fields are boxes to fill in, and your text goes in the big one. Leave out a field and the design uses its own words where it has some, such as Dead or Alive on a wanted poster. To have nothing there, write the field with nothing after it: `terms:`.\n\n';
const extra = '## Fields every design takes\n\n| Field | What it does |\n| --- | --- |\n| `size` | Text size in percent, 60 to 180 |\n| `script` | `runes` swaps letters for runes one for one; `shift 3` moves every letter three along the alphabet. Both can be worked out by players. Titles, names and dates stay readable |\n| `file` | The name to save it under. Left out, the design and its title make one. (On a typed report it is the file number.) |\n| `seed` | Any word. Changes the stains, folds and details; the **Shuffle** button writes one for you |\n\n## Inside the text\n\n`**bold**`, `*italic*`, `~~struck out~~`, `==highlighted==`, `__underlined__`, `||blacked out||`, `# headings`, lists, `---` for a rule, and `-- Name` for a signature. `[[Links]]` print as plain words. `%%Notes to yourself%%` never appear on the handout. A ransom note and a playbill set every word in a type of its own, so there only blacking out shows.\n\n`image` takes a picture from your vault, such as `[[Red Marta.png]]`. A design that needs a face and gets none draws a stranger.\n\nSeals and emblems: star, crown, skull, key, moon, flame, sword, eye, tree, anchor, or one or two letters.\n\n';
md += extra;
/** How to write for the designs that read their text in a way of their own. */
const TIPS = {
	map: 'Every line of a list is a place, such as `- Crookback (mountain)`. The word in brackets says what to draw. Without one the name decides, so Lantern Wood and Gull Point draw themselves. `- x: Dig here` is the red X; without one, the last place gets it. Any other text becomes a note, in a corner if it is short and under the map if it is longer.\n\nIt can draw a cove, cape, beach, volcano, mountain, hill, forest, tree, swamp, river, lake, waterfall, cave, village, lighthouse, tower, castle, church, ruins, stones, graves, skull, camp, well, gallows, crossroads, bridge, gate, shipwreck, reef, islet, whirlpool, monster, ship or field.',
	newspaper: '`## Boats Warned Off` starts another story.',
	phone: 'An empty line starts a new bubble, and a line that starts with `>` was sent from this phone. `[21:14]` or `--- Today` stands in the middle. `[photo]` on a line of its own is a picture.',
	record: '`Pulse: none` fills in a box, `[x] Restrained` is a box with a cross in it, `# Night notes` starts a new part, and the rest is written on the lines.',
	menu: '`## To Drink` is a heading, and `- Small beer: 1 cp` puts the price at the end of the line.',
	playbill: 'Every line of your text is set in a type of its own, as wide as the bill.',
};
for (const s of S) {
	writeFileSync(`assets/designs/${s.id}.webp`, Buffer.from(s.png, 'base64'));
	md += `## ${s.name}${s.free ? '' : ' (Pro)'}\n\n${s.about}\n\n<img src="assets/designs/${s.id}.webp" width="${Math.min(460, s.w)}" alt="${s.name}">\n\n| Field | What it is |\n| --- | --- |\n${s.fields.map(([a, c]) => `| \`${a}\` | ${c[0].toUpperCase() + c.slice(1)} |`).join('\n')}\n\n${TIPS[s.id] ? TIPS[s.id] + '\n\n' : ''}~~~\n${s.block}\n~~~\n\n`;
}
writeFileSync('DESIGNS.md', md.trimEnd() + '\n');
let n = '# Third-party notices\n\nHandout Maker is MIT licensed. The fonts inside it belong to their authors and keep their own licences. They are the Latin or runic subsets published by [Fontsource](https://fontsource.org). The full licence texts are in `assets/fonts/` and at the top of `main.js`.\n\n| Font | Licence | Copyright |\n| --- | --- | --- |\n';
for (const f of FONTS) n += `| ${f.name} | [${f.apache ? 'Apache 2.0' : 'SIL OFL 1.1'}](assets/fonts/${f.id}-LICENSE.txt) | ${f.copyright.replace(/\|/g, ' ')} |\n`;
writeFileSync('NOTICE.md', n);
writeFileSync('scripts/web/thumbs.ts', `/** Small pictures of the designs with their samples, made by scripts/docs.mjs: address, width and height. */\nexport const THUMBS: Record<string, [string, number, number]> = {\n${S.map((s) => `\t${s.id}: ['${s.thumb}', ${s.tw}, ${s.th}],`).join('\n')}\n};\n`);
console.log(S.length, 'designs, small pictures', Math.round(S.reduce((a, s) => a + s.thumb.length, 0) / 1000), 'kB');
