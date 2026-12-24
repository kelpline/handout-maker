// Builds the one-file web page. Usage: node scripts/web.mjs <out folder>
import { build } from 'esbuild';
import { banner } from './licences.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const js = await build({ entryPoints: ['scripts/web/app.ts'], bundle: true, minify: true, format: 'iife', target: 'es2022', banner: { js: banner() }, write: false });
const code = js.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
writeFileSync(`${out}/index.html`, readFileSync('scripts/web/index.html', 'utf8').replace('/*APP*/', () => code));
console.log('ok', (code.length / 1e6).toFixed(2) + ' MB');
