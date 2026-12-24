import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blockFor, odd } from '../src/block';
import { meant } from '../src/kit';
import { parseSource } from '../src/parse';
import { STYLES, styleOf } from '../src/styles';

const said = (src: string) => { const { fields, twice } = parseSource(src); return odd(fields, styleOf(fields.style ?? 'letter')!, twice); };

test('nothing is odd about a sample, whatever word is picked from its choices', () => {
	for (const s of STYLES) {
		assert.equal(said(blockFor(s).replace(/^`+handout\n|\n`+$/g, '')), '', s.id);
		for (const [k, , kind] of s.fields) if (typeof kind === 'object') for (const w of kind) assert.equal(odd({ [k]: w }, s), '', `${s.id} ${k} ${w}`);
	}
});
test('another name for a colour is understood', () => {
	assert.equal(meant(['blue', 'violet'], 'Purple'), 'violet'); assert.equal(meant(['red', 'purple'], 'violet'), 'purple'); assert.equal(meant(['black', 'grey'], 'gray '), 'grey'); assert.equal(meant(['red'], 'pink'), undefined);
	assert.equal(said('style: card\ncolor: purple\n---\nx'), '');
});
test('the writer is told what was not understood', () => {
	assert.equal(said('style: card\ncolour: pink\n---\nx'), '\u201cpink\u201d is not a choice for colour. Try blue, red, green, violet, gold or black.');
	assert.equal(said('style: tome\ntittle: Of Lamps\n---\nx'), 'There is no \u201ctittle\u201d here. Did you mean \u201ctitle\u201d?');
	assert.equal(said('style: letter\nCorin: meet me at the mill'), 'This design does not use \u201ccorin\u201d. If that belongs to the text, put a line with --- above it.');
	assert.equal(said('style: letter\nreward: 5\nname: x\nseed: a\nsize: 120\n---\nx'), 'This design does not use \u201creward\u201d or \u201cname\u201d. If that belongs to the text, put a line with --- above it.');
});
test('a field that is there twice is mentioned', () => {
	assert.equal(said('style: letter\ndate: May\ndate: June\n---\nx'), '\u201cdate\u201d is there more than once. Only the last one counts.');
	assert.equal(said('style: contract\nsign: Ada\nsign: Bo\n---\nx'), '');
});
