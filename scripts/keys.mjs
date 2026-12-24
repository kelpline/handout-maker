// Makes a signing pair and a batch of Pro keys.
// Usage: node scripts/keys.mjs <out folder outside the repository> <how many>
// Writes keys.txt (one per line, for the shop) and adds the public half to src/pubkey.ts, beside the ones that are
// there, so that keys sold earlier go on working. The private half is never written to disk: to make more keys
// later, run this again and ship the new list.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const [out, n] = [process.argv[2], Number(process.argv[3] ?? 500)];
if (!out || resolve(out).startsWith(process.cwd())) { console.error('Give a folder outside this repository.'); process.exit(1); }
const s = crypto.subtle, b64 = (b) => Buffer.from(b).toString('base64url');
const pair = await s.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const pub = b64(await s.exportKey('raw', pair.publicKey)), seen = new Set(), keys = [];
while (keys.length < n) {
	const serial = crypto.getRandomValues(new Uint8Array(4)), hex = Buffer.from(serial).toString('hex');
	if (seen.has(hex)) continue; seen.add(hex);
	const sig = new Uint8Array(await s.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode('handout-maker-pro:1:' + hex)));
	keys.push('HM1-' + b64(Buffer.concat([serial, sig])));
}
mkdirSync(out, { recursive: true });
if (existsSync(`${out}/keys.txt`)) { console.error('There are keys in that folder already. Give a new one.'); process.exit(1); }
const old = [...readFileSync('src/pubkey.ts', 'utf8').matchAll(/'([\w-]{80,})'/g)].map((m) => m[1]);
writeFileSync(`${out}/keys.txt`, keys.join('\n') + '\n', { mode: 0o600 });
writeFileSync('src/pubkey.ts', `/** The public halves of the pairs that sign Pro keys. Never take one out: keys sold with it would stop working. */\nexport const PUBLIC_KEYS: string[] = [${[...old, pub].map((k) => `'${k}'`).join(', ')}];\n`);
console.log(`${keys.length} keys in ${out}/keys.txt`);
