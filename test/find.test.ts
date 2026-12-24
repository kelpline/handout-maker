import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blocksIn, reseeded, wordsAt, withSeed } from '../src/find';
import { parseSource } from '../src/parse';

const F = '```';
test('finds blocks alone, in callouts, quotes and lists', () => {
	const t = `# Note\n${F}handout\nstyle: letter\n---\nA\n${F}\n\n> [!note] Hi\n> ${F}handout\n> style: notice\n> ---\n> B\n> ${F}\n\n- item\n    ${F}handout\n    style: scrap\n    ---\n    C\n      indented\n    ${F}\n\n- ${F}handout\n  style: menu\n  ${F}\n`;
	const got = blocksIn(t);
	assert.deepEqual(got.map((b) => parseSource(b.src).fields.style), ['letter', 'notice', 'scrap', 'menu']);
	assert.equal(parseSource(got[1]!.src).body, 'B'); assert.equal(parseSource(got[2]!.src).body, 'C\n  indented');
});
test('leaves out examples shown inside a longer fence, and other code', () => {
	assert.equal(blocksIn(`${F}${F}md\n${F}handout\nstyle: letter\n${F}\n${F}${F}\n~~~\n${F}handout\nx\n${F}\n~~~\n${F}js\nhandout\n${F}`).length, 0);
	assert.equal(blocksIn(`text ${F}handout${F} text\n\`\`\`handout\`\`\``).length, 0);
});
test('a quote that ends without a closing fence ends the block', () => {
	const t = `> ${F}handout\n> style: letter\n> x\n\n${F}handout\nstyle: menu\n${F}`, got = blocksIn(t);
	assert.equal(got.length, 2); assert.equal(got[0]!.src, 'style: letter\nx');
});
test('a new seed changes the seed and nothing else', () => {
	for (const src of ['style: letter\ndate: 1\n---\nDear John', 'style: letter\nseed: old\n---\nx', 'Dear John,\nmeet me', '\nstyle: letter\n---\nhello', 'style: letter\n\nSeed:barley is dear', '---\nSeed: barley', 'Note: this\nis text', 'style: letter\n---\nseed: 4 bags\nof grain', '', 'STYLE: menu\n- a: 1'])
		{ const now = withSeed(src, 'abc'); assert.ok(now !== null, src); const a = parseSource(src), b = parseSource(now); assert.equal(b.fields.seed, 'abc'); assert.equal(b.body, a.body, src); assert.equal(b.fields.style, a.fields.style); assert.equal(Object.keys(b.fields).filter((k) => k !== 'seed').length, Object.keys(a.fields).filter((k) => k !== 'seed').length); }
	assert.match(withSeed('style: letter\n---\nseed: 4 bags', 'abc')!, /seed: 4 bags/);
});
test('the seed goes into the right block, with the marks of its quote or list', () => {
	const a = 'style: notice\n---\nB', q = `x\n> ${F}handout\n> style: notice\n> ---\n> B\n> ${F}\nend`;
	assert.equal(reseeded(q, a, 's1', 1), `x\n> ${F}handout\n> style: notice\n> seed: s1\n> ---\n> B\n> ${F}\nend`);
	const twice = `${F}handout\n${a}\n${F}\n\n${F}handout\n${a}\n${F}`;
	assert.equal(reseeded(twice, a, 's1', 6)!.indexOf('seed'), twice.lastIndexOf('---')); assert.equal(reseeded(twice, a, 's1'), null);
	assert.equal(reseeded('nothing', a, 's1', 0), null);
	assert.equal(reseeded(`- x\n  ${F}handout\n  style: menu\n  ${F}`, '  style: menu', 'z', 2), `- x\n  ${F}handout\n  style: menu\n  seed: z\n  ${F}`); // as the editor hands it over
	const l = `- ${F}handout\n  style: menu\n  ${F}`; assert.equal(reseeded(l, 'style: menu', 'z', 0), `- ${F}handout\n  style: menu\n  seed: z\n  ${F}`);
});
test('a click lands on the first line of the words', () => {
	const t = `x\n> ${F}handout\n> style: notice\n> ---\n> B\n> ${F}\n\n${F}handout\nJust text\n${F}\n\n${F}handout\n${F}`;
	assert.equal(wordsAt(t, 'style: notice\n---\nB'), 4); assert.equal(wordsAt(t, 'Just text', 7), 8); assert.equal(wordsAt(t, '', 11), 12); assert.equal(wordsAt(t, 'gone', 0), null);
	assert.equal(wordsAt(`${F}handout\nstyle: menu\n---\n${F}`, 'style: menu\n---'), 3);
});
test('handouts inside a comment are marked', () => {
	const b = (x: string) => `${F}handout\nstyle: ${x}\n---\nhi %%x%%\n${F}\n`;
	assert.deepEqual(blocksIn(`${b('a')}\n%%\n${b('b')}%%\n${b('c')}<!--\n${b('d')}-->\nfifty %% ${'\n'}%%\n${b('e')}\n%% open\n${b('f')}`).map((q) => [parseSource(q.src).fields.style, q.hidden]), [['a', false], ['b', true], ['c', false], ['d', true], ['e', false], ['f', true]]);
});
