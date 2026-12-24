// Composes the pictures for the README and the shop page from the designs themselves. Usage: node scripts/art.mjs <out folder for shop pictures> [names]
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';
import { chromium } from './browser.mjs';
const [out, ...only] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const js = await build({ stdin: { contents: "export * from './src/styles'; export {loadFonts} from './src/fonts'; export {table} from './scripts/table';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'iife', globalName: 'HM', write: false });
const b = await chromium.launch(), page = await b.newPage(); await page.setContent('<body></body>'); await page.addScriptTag({ content: js.outputFiles[0].text }); await page.evaluate(() => HM.loadFonts(document));
/** `put` is a list of [design, middle x, middle y, width, turn in degrees, how high it stands, other fields and text]. */
const scenes = {
	hero: { w: 1600, h: 900, k: 1, board: 230, put: [
		['newspaper', 1012, 205, 520, 3, 1], ['map', 440, 335, 740, -5, 1], ['decree', 60, 770, 430, 7, 1], ['wanted', 1418, 316, 410, 6, 1], ['letter', 800, 600, 440, -4, 1], ['photo', 1100, 700, 270, 9, 1], ['postcard', 1440, 800, 420, -7, 1],
		['scroll', 150, 330, 330, -7, 4], ['book', 420, 700, 300, 5, 9], ['potion', 640, 760, 170, -3, 9], ['phone', 1240, 610, 190, -8, 5], ['card', 985, 445, 170, 10, 1],
	] },
	fantasy: { w: 1280, h: 800, k: 1.5, board: 200, put: [
		['tome', 1010, 190, 470, 4, 1], ['contract', 700, 560, 470, -5, 1], ['decree', 250, 210, 480, -6, 1], ['menu', 1130, 620, 330, 8, 1], ['stone', 640, 170, 420, -2, 14], ['scroll', 230, 560, 300, 6, 4], ['potion', 465, 640, 165, -5, 9], ['card', 905, 640, 180, 9, 1],
	] },
	modern: { w: 1280, h: 800, k: 1.5, board: 200, put: [
		['dossier', 930, 190, 520, 4, 1], ['ransom', 210, 170, 430, -7, 1], ['record', 560, 330, 450, -3, 5], ['terminal', 210, 640, 480, 5, 12], ['datapad', 640, 730, 420, -4, 8], ['photo', 1130, 560, 300, 8, 1], ['phone', 900, 560, 200, -7, 5], ['badge', 335, 420, 170, 11, 3],
	] },
	cover: { w: 630, h: 500, k: 2, board: 170, put: [['map', 420, 90, 520, 5, 1], ['wanted', 140, 235, 310, -6, 1], ['scroll', 520, 270, 235, 7, 4], ['book', 325, 290, 215, -3, 8], ['potion', 432, 345, 128, 5, 8]], words: { title: 54, y: 474 } },
	'cover-pro': { w: 630, h: 500, k: 2, board: 170, put: [['newspaper', 395, 128, 540, 4, 1], ['record', 122, 232, 268, -6, 5], ['photo', 512, 292, 205, 9, 1], ['phone', 322, 262, 146, -4, 6], ['card', 430, 372, 104, -9, 1]], words: { title: 50, y: 474, say: 'Handout Maker Pro' } },
	banner: { w: 960, h: 300, k: 2, board: 120, put: [['map', 10, 150, 380, -7, 1], ['book', 128, 190, 160, 6, 6], ['wanted', 930, 150, 270, 6, 1], ['potion', 806, 205, 106, -6, 6]], words: { title: 54, y: 142, under: 'Write it in your notes. Put it in their hands.' } },
};
for (const [name, s] of Object.entries(scenes)) {
	if (only.length && !only.includes(name)) continue;
	const url = await page.evaluate(({ s, name }) => {
		const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = s.w * s.k; c.height = s.h * s.k; g.scale(s.k, s.k); g.imageSmoothingQuality = 'high';
		g.drawImage(HM.table(s.w, s.h, s.k, 'table ' + name, s.board), 0, 0, s.w, s.h);
		for (const [id, x, y, w, turn, high, more = {}] of s.put) {
			const q = HM.STYLES.find((d) => d.id === id), { body, ...fields } = more, H = { style: id, fields: { ...q.sample.fields, ...fields }, body: body ?? q.sample.body, seed: 'sample-' + id }, L = HM.layout(H), p = HM.draw(H, (w / L.w) * s.k * 1.25), h = (w * L.h) / L.w;
			// Two shadows, away from the lamp at the top left: a close dark one, and a wide soft one for how high it stands.
			for (const [far, soft, dark] of [[2 + high * 2.6, 9 + high * 5, 0.42], [1.5 + high * 0.7, 3 + high * 1.6, 0.5]]) { g.save(); g.shadowColor = `rgba(8,3,0,${dark})`; g.shadowBlur = soft * s.k; g.shadowOffsetX = far * 0.75 * s.k + 9000 * s.k; g.shadowOffsetY = far * s.k; g.translate(x - 9000, y); g.rotate((turn * Math.PI) / 180); g.drawImage(p, -w / 2, -h / 2, w, h); g.restore(); }
			g.save(); g.translate(x, y); g.rotate((turn * Math.PI) / 180); g.drawImage(p, -w / 2, -h / 2, w, h); g.restore();
		}
		if (s.words) {
			const { title, y, under, say = 'Handout Maker' } = s.words;
			if (under) { const v = g.createRadialGradient(s.w / 2, y, 0, s.w / 2, y, s.w * 0.34); v.addColorStop(0, 'rgba(10,4,1,.8)'); v.addColorStop(1, 'rgba(10,4,1,0)'); g.fillStyle = v; g.fillRect(0, 0, s.w, s.h); }
			else { const v = g.createLinearGradient(0, y - title * 2.1, 0, y - title * 0.5); v.addColorStop(0, 'rgba(10,4,1,0)'); v.addColorStop(1, 'rgba(10,4,1,.93)'); g.fillStyle = v; g.fillRect(0, y - title * 2.1, s.w, s.h); }
			g.textAlign = 'center'; g.shadowColor = '#000'; g.shadowBlur = 14 * s.k; g.shadowOffsetY = 2 * s.k; g.fillStyle = '#f6e7c4'; g.font = `700 ${title}px "HM Cinzel"`; g.fillText(say, s.w / 2, y);
			if (under) { g.font = '400 25px "HM Fell"'; g.fillText(under, s.w / 2, y + title * 0.86); }
		}
		return c.toDataURL('image/png');
	}, { s, name });
	writeFileSync(`${out}/${name}.png`, Buffer.from(url.split(',')[1], 'base64')); console.log(name);
}
await b.close();
if (!only.length || only.includes('hero')) execFileSync('python3', ['-I', '-c', `from PIL import Image; Image.open(${JSON.stringify(out + '/hero.png')}).convert('RGB').save('assets/hero.webp', quality=84)`]);
