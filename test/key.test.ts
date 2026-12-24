import assert from 'node:assert/strict';
import { test } from 'node:test';
import { message, tidy, validKey, wrong } from '../src/key';

const b64 = (b: ArrayBuffer | Uint8Array) => Buffer.from(b as Uint8Array).toString('base64url');
const make = async () => {
	const p = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair, serial = new Uint8Array([1, 2, 3, 4]);
	const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, p.privateKey, message(serial)));
	return { pub: b64(await crypto.subtle.exportKey('raw', p.publicKey)), key: 'HM1-' + b64(new Uint8Array([...serial, ...sig])) };
};
test('a real key works, also with an older pair', async () => {
	const a = await make(), b = await make();
	assert.equal(await validKey(a.key, [a.pub]), true); assert.equal(await validKey(a.key, [b.pub, a.pub]), true); assert.equal(await validKey(a.key, [b.pub]), false);
});
test('pasted with words, spaces and line breaks', async () => {
	const { pub, key } = await make();
	assert.equal(await validKey(`  ${key.slice(0, 40)}\n ${key.slice(40)} \n`, [pub]), true); assert.equal(tidy(`Your key: ${key}`), key);
});
test('changed or empty keys fail without throwing', async () => {
	const { pub, key } = await make(), i = 30, bad = key.slice(0, i) + (key[i] === 'A' ? 'B' : 'A') + key.slice(i + 1);
	for (const k of [bad, '', 'HM1-', 'HM1-!!!', key.slice(0, -1), 'nonsense']) assert.equal(await validKey(k, [pub]), false);
});
test('hidden characters and long dashes that crept in while copying', async () => {
	const { pub, key } = await make();
	assert.equal(await validKey(`\u200b${key.slice(0, 50)}\u00ad${key.slice(50)}\u2060\ufeff`, [pub]), true);
	assert.equal(await validKey(key.replace(/-/g, '\u2011'), [pub]), true); assert.equal(tidy(key.replace('HM1-', 'HM1\u2013')), key);
});
test('says what is wrong with a key', async () => {
	const { key } = await make();
	assert.match(wrong('hello'), /not a Pro key.*kelpline\.tools@gmail\.com/); assert.match(wrong(`Key: ${key.slice(0, 60)}`), /60 of its 95 characters/); assert.match(wrong(key), /may have changed/);
});
