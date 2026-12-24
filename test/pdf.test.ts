import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PAPER, makePdf, pack, slices } from '../src/pdf';

const fits = (pages: ReturnType<typeof pack>, paper: 'letter' | 'a4') => {
	const [W, H] = PAPER[paper];
	for (const p of pages) for (const a of p) {
		assert.ok(a.x >= 0.24 && a.y >= 0.24 && a.x + a.w <= W - 0.22 && a.y + a.h <= H - 0.22, JSON.stringify(a));
		for (const b of p) if (a !== b) assert.ok(a.x + a.w <= b.x + 0.02 || b.x + b.w <= a.x + 0.02 || a.y + a.h <= b.y + 0.02 || b.y + b.h <= a.y + 0.02, 'overlap');
	}
};
test('nine cards to a sheet, touching', () => {
	const cards = Array.from({ length: 10 }, () => ({ w: 2.5, h: 3.5, tight: true }));
	for (const paper of ['letter', 'a4'] as const) { const p = pack(cards, paper); assert.deepEqual(p.map((x) => x.length), [9, 1]); fits(p, paper); }
});
test('mixed sizes never overlap or leave the page, and all are there', () => {
	let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
	for (let n = 0; n < 200; n++) {
		const ps = Array.from({ length: 1 + Math.floor(r() * 12) }, () => ({ w: 0.8 + r() * 11, h: 0.8 + r() * 12, tight: r() < 0.3 })), paper = r() < 0.5 ? 'letter' : 'a4', p = pack(ps, paper);
		assert.deepEqual(p.flat().map((x) => x.i).sort((a, b) => a - b), ps.map((_, i) => i)); fits(p, paper);
	}
});
test('a wide piece is turned at full size, a huge one is shrunk', () => {
	const [[a]] = pack([{ w: 10, h: 5 }], 'letter') as [[{ turn: boolean; w: number; h: number }]]; assert.equal(a.turn, true); assert.equal(a.h, 10);
	const [[b]] = pack([{ w: 20, h: 20 }], 'letter') as [[{ w: number; h: number }]]; assert.ok(Math.abs(b.w - b.h) < 1e-9 && b.w <= 8.02);
});
test('cross-reference table points at the objects', () => {
	const pdf = makePdf([{ jpeg: new Uint8Array([1, 2, 3]), pw: 1, ph: 1, w: 3, h: 3 }], 'letter', 'T\u00e9st \ud83d\ude00'), text = Buffer.from(pdf).toString('latin1');
	const start = Number(/startxref\n(\d+)/.exec(text)![1]); assert.ok(text.startsWith('xref', start));
	[...text.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].forEach((m, i) => assert.ok(text.startsWith(`${i + 1} 0 obj`, Number(m[1]))));
});
test('every height is placed, on the page', () => {
	for (let h = 0.5; h < 60; h += 0.0173) for (const paper of ['letter', 'a4'] as const) { const p = pack([{ w: 5.5, h }, { w: 5.5, h: 3 }], paper); assert.equal(p.flat().length, 2, String(h)); fits(p, paper); }
});
test('a long handout is cut between lines, whole and in order', () => {
	const cuts = Array.from({ length: 200 }, (_, i) => ({ y: 40 + i * 29 }));
	for (let h = 300; h < 5000; h += 37) {
		const s = slices(h, cuts, 1008); assert.equal(s[0]![0], 0); assert.equal(s[s.length - 1]![1], h);
		s.forEach(([a, b], i) => { assert.ok(b > a); if (s.length > 1) assert.ok(b - a <= 1008); if (i) { assert.equal(a, s[i - 1]![1]); assert.ok(cuts.some((c) => c.y === a)); } });
	}
	assert.equal(slices(1050, cuts, 1008).length, 1); assert.deepEqual(slices(2500, [], 1008).map(([a]) => a), [0, 1008, 2016]);
	assert.deepEqual(slices(1500, [{ y: 500, good: true }, { y: 800, good: true }, { y: 900 }, { y: 1000 }], 1008).map(([a]) => a), [0, 800]); assert.deepEqual(slices(1500, [{ y: 700, good: true }, { y: 1000 }], 1008).map(([a]) => a), [0, 1000]);
	const p = pack([{ w: 5.5, h: 10.1, rank: 10.5 }, { w: 5.5, h: 10.4, rank: 10.5 }, { w: 5.5, h: 2, rank: 10.5 }], 'letter'); assert.deepEqual(p.map((x) => x[0]!.i), [0, 1, 2]);
});
test('copies of one picture are stored once and placed every time', () => {
	const jpeg = new Uint8Array([1, 2, 3]), card = { jpeg, pw: 1, ph: 1, w: 2.5, h: 3.5, tight: true }, t = Buffer.from(makePdf([...Array.from({ length: 9 }, () => ({ ...card })), { ...card, jpeg: new Uint8Array([4]) }], 'letter', 'x')).toString('latin1');
	assert.equal(t.match(/Subtype \/Image/g)!.length, 2); assert.equal(t.match(/\/I0 Do/g)!.length, 9); assert.equal(t.match(/\/I1 Do/g)!.length, 1);
	const start = Number(/startxref\n(\d+)/.exec(t)![1]); [...t.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].forEach((m, i) => assert.ok(t.startsWith(`${i + 1} 0 obj`, Number(m[1]))));
});
