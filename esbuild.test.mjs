import { build } from 'esbuild';
import { readdirSync, rmSync } from 'node:fs';
rmSync('.test-out', { recursive: true, force: true });
await build({ entryPoints: readdirSync('test').filter((f) => f.endsWith('.test.ts')).map((f) => 'test/' + f), bundle: true, platform: 'node', format: 'esm', outdir: '.test-out', outExtension: { '.js': '.test.mjs' }, external: ['node:*'] });
