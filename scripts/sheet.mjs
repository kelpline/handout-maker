// Renders sample handouts to PNG with Chromium. Usage: node scripts/sheet.mjs <out dir> [style ids]
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from './browser.mjs';
const out = process.argv[2], ids = process.argv.slice(3); mkdirSync(out, { recursive: true });
const js = await build({ stdin: { contents: "export * from './src/styles'; export {loadFonts} from './src/fonts'; export {parseSource} from './src/parse';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'iife', globalName: 'HM', write: false });
const b = await chromium.launch(); const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.setContent('<body></body>'); await p.addScriptTag({ content: js.outputFiles[0].text });
await p.evaluate(() => HM.loadFonts(document));
const list = ids.length ? ids : await p.evaluate(() => HM.STYLES.map((s) => s.id));
for (const id of list) {
	const r = await p.evaluate((id) => { const s = HM.styleOf(id), t = performance.now(); const c = HM.draw({ style: id, fields: s.sample.fields, body: s.sample.body, seed: 'sample-' + id }, 1.25); return [c.toDataURL('image/png'), Math.round(performance.now() - t), c.width, c.height]; }, id);
	writeFileSync(`${out}/${id}.png`, Buffer.from(r[0].split(',')[1], 'base64')); console.log(id, r[1] + 'ms', r[2] + 'x' + r[3]);
}
await b.close();
