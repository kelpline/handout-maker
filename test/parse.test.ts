import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blocks, curly, hide, inline, links, parseSource, plain, shift, toRunes, stops } from '../src/parse';

test('fields, dashes, then text', () => {
	const s = parseSource('style: letter\nSigned By: Ana\n---\nDear friend,\n\nCome: soon.\n---\nEnd');
	assert.deepEqual(s.fields, { style: 'letter', 'signed-by': 'Ana' });
	assert.equal(s.body, 'Dear friend,\n\nCome: soon.\n---\nEnd');
});
test('text without fields stays whole', () => {
	const s = parseSource('Meet me at the old mill.\nBring gold.');
	assert.deepEqual(s.fields, {});
	assert.equal(s.body, 'Meet me at the old mill.\nBring gold.');
});
test('a rule inside plain text is not a header', () => {
	const s = parseSource('Hello there friend\n---\nmore');
	assert.equal(s.body, 'Hello there friend\n---\nmore');
});
test('fields without dashes end at a blank line', () => {
	const s = parseSource('style: scrap\n\nDear: you');
	assert.equal(s.fields.style, 'scrap'); assert.equal(s.body, 'Dear: you');
});
test('values keep colons and web addresses', () => assert.equal(parseSource('style: letter\ndate: 12:30\n---\nx').fields.date, '12:30'));
test('empty block', () => assert.deepEqual(parseSource(''), { fields: {}, body: '', twice: [] }));
test('a field that is there twice is named, and names under a contract add up', () => {
	const got = parseSource('style: contract\ndate: May\nsign: Ada\ndate: June\nsign: Bo\n---\nx');
	assert.deepEqual([got.fields.date, got.fields.sign, got.twice], ['June', 'Ada, Bo', ['date']]);
});
test('windows line ends', () => assert.equal(parseSource('style: letter\r\n---\r\nHi\r\n').body, 'Hi'));

test('inline marks', () => {
	assert.deepEqual(inline('a **b** *c* ~~d~~ ==e== ||f|| __g__'), [{ t: 'a ' }, { t: 'b', b: true }, { t: ' ' }, { t: 'c', i: true }, { t: ' ' }, { t: 'd', s: true }, { t: ' ' }, { t: 'e', h: true }, { t: ' ' }, { t: 'f', x: true }, { t: ' ' }, { t: 'g', u: true }]);
});
test('loose marks are kept as typed', () => {
	assert.equal(plain(inline('2 * 3 = 6 and a ** b')), '2 * 3 = 6 and a ** b');
	assert.equal(plain(inline('snake_case_name')), 'snake_case_name');
	assert.equal(plain(inline('\\*not italic\\*')), '*not italic*');
});
test('blanks to fill in, sums and folders stay as typed', () => {
	for (const t of ['Name: ____ Age: ____', 'Name: ___, age: ___.', '2 * 3 * 4 = 24', '=====', 'C:\\Users\\Ada', 'a || b']) assert.deepEqual(inline(t), [{ t }], t);
	assert.deepEqual(inline('___Ada___').map((r) => [r.t, !!r.u, !!r.i]), [['Ada', true, true]]);
});
test('blacked out with or without blanks inside the bars', () => {
	assert.deepEqual(inline('It was ||Ada||.').map((r) => [r.t, !!r.x]), [['It was ', false], ['Ada', true], ['.', false]]);
	assert.deepEqual(inline('It was || Ada ||.').map((r) => [r.t, !!r.x]), [['It was ', false], [' Ada ', true], ['.', false]]);
});
test('links become labels, comments vanish', () => {
	assert.equal(plain(inline('Ask [[NPCs/Mira|Mira]] or [[Tobin]] at [the inn](https://x.y) %%he lies%%now')), 'Ask Mira or Tobin at the inn now');
});
test('a comment over several lines is never drawn', () => assert.equal(blocks('One\n%% the\n\nsecret %%\nTwo').map((b) => plain(b.runs)).join('|'), 'One|Two'));
test('blocks', () => {
	assert.deepEqual(blocks('# T\nline\nline2\n\n- a\n2. b\n***\n-- Ana').map((b) => [b.k, plain(b.runs), b.mark ?? '']), [['h', 'T', ''], ['p', 'line\nline2', ''], ['li', 'a', '\u2022'], ['li', 'b', '2.'], ['hr', '', ''], ['sig', 'Ana', '']]);
});
test('ciphers', () => {
	assert.equal(shift('Attack at dawn, z!', 3), 'Dwwdfn dw gdzq, c!');
	assert.equal(shift(shift('Hello', 7), -7), 'Hello');
	assert.equal([...toRunes('caf\u00e9 z')].length, 6);
	assert.ok(!/[a-z]/i.test(toRunes('The quick brown fox jumps over the lazy dog')));
});
test('quotes', () => {
	assert.equal(curly('"Go," she said. **"Now."** It\'s Bob\'s \'map\', \'tis old, ("so")'), '\u201cGo,\u201d she said. **\u201cNow.\u201d** It\u2019s Bob\u2019s \u2018map\u2019, \u2019tis old, (\u201cso\u201d)');
	assert.equal(curly('"\'Run,\' he said"'), '\u201c\u2018Run,\u2019 he said\u201d');
});
test('telegram stops', () => {
	const eq = (a: string, b: string) => assert.equal(stops(a), b);
	eq('Come at once. Bring rope.', 'Come at once STOP Bring rope STOP');
	eq('Mr. Smith met J. Doe at 4 p.m. on St. John St. today.', 'Mr. Smith met J. Doe at 4 p.m. on St. John St. today STOP');
	eq('Wait... for it.', 'Wait... for it STOP'); eq('**Go alone.** Now.', '**Go alone STOP** Now STOP'); eq('"No." he said.', '"No STOP" he said STOP');
	eq('1. One thing.\n- Two.\n-- P. Lind.\n# Head. ing.', '1. One thing STOP\n- Two STOP\n-- P. Lind.\n# Head. ing.'); eq('Costs 4.12 now', 'Costs 4.12 now'); eq('\u00c9mile left.', '\u00c9mile left STOP');
});
test('what a writer hides is hidden in the fields too', () => {
	const s = parseSource('style: letter\ndate: 14th %%forged by Vex%%\ntitle: [[NPCs/Vex the traitor|Wanted]] <!-- soon -->\nfrom: [[NPCs/Secret villains/Mira#Her betrayal]]\nimage: [[Secret/Vex.png|300]]\n---\nHi %%one%% there %%never closed\n\nsecret');
	assert.deepEqual(s.fields, { style: 'letter', date: '14th', title: 'Wanted', from: 'Mira', image: '[[Secret/Vex.png|300]]' });
	assert.equal(s.body, 'Hi  there');
	assert.equal(parseSource('style: letter\n%% to do:\nmore %%\ndate: May\n---\nx').fields.date, 'May');
	assert.equal(parseSource('Just words %%and a note%%').body, 'Just words');
});
test('hiding takes out the comment and nothing else', () => {
	assert.equal(hide('a\n%%b%%\nc'), 'a\nc'); assert.equal(hide('%%a%%b%%c%%'), 'b'); assert.equal(hide('50% and 60%'), '50% and 60%');
	assert.equal(hide('a <!-- b\nc --> d'), 'a  d'); assert.equal(hide('%%x%%'), ''); assert.equal(hide('a\n  %%x%% kept'), 'a\n   kept');
});
test('links show no folders, headings or files', () => {
	assert.equal(links('[[A/B/Mira.md]] [[Mira#Her betrayal]] [[#The mill]] [[Mira#^ab12]] [[x|]] ![[Map of the lair.png]]![m](a.png)[inn](https://x.y)'), 'Mira Mira The mill Mira x inn');
	assert.equal(links('[a] (b) [[not closed'), '[a] (b) [[not closed');
	const t = Date.now(); links('['.repeat(60000)); inline('['.repeat(60000)); assert.ok(Date.now() - t < 500);
});
