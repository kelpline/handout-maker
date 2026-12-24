/** Every handout style: its fields, a sample, and how to draw it. Sizes are in units of 1/96 inch. */
import { body, f, gaps, hand, has, ink, look, M, num, picture, tint, up, waxOf, WAXES, zoom, type Handout, type Page, type Style } from './kit';
import { barred, blocks, curly, hide, plain, shown, stops } from './parse';
import type { Cut } from './pdf';
import { between, pick, rng, type Rng } from './rng';
import { columns, endOf, fit, flow, font, letters, line, paintFlow, paintItem, put, rows, type Ctx, type Look } from './text';
import { blob, box, corner, duotone, edge, emblem, flourish, mix, nail, newCanvas, path, rgba, setFlat, settle, sheet, splat, stamp, wax, type Pt } from './paper';
import { chalk, foil, frame, glass, medal, photo as print, ribbon, shell, slab, spill, sunk, wire } from './things';
import { badge } from './designs/badge';
import { book } from './designs/book';
import { map } from './designs/map';
import { phone } from './designs/phone';
import { photo } from './designs/photo';
import { plaque } from './designs/plaque';
import { postcard } from './designs/postcard';
import { potion } from './designs/potion';
import { record } from './designs/record';
import { scroll } from './designs/scroll';

export type { Handout, Kind, Page, Style } from './kit';

/* ---------- free ---------- */

const letter: Style = {
	id: 'letter', name: 'Letter', free: true, about: 'A folded letter on parchment, in a hand you choose, with a wax seal.',
	fields: [['hand', 'flowing, old, scrawl, formal or plain', ['flowing', 'old', 'scrawl', 'formal', 'plain']], ['seal', 'star, crown, skull, key, moon, flame, sword, eye, tree, anchor, or one or two letters; no for none', 'emblem'], ['wax', 'red, blue, green, black, gold, purple or white', WAXES], ['ink', 'brown, black, blue, red, green or violet', ['brown', 'black', 'blue', 'red', 'green', 'violet']], ['date', 'a line at the top right']],
	sample: { fields: { date: '14th of Highsun', seal: 'key', hand: 'flowing' }, body: 'My dear Corin,\n\nThe thing you asked me to find is under the mill at Saltmarsh, where your father hid it. Go at low tide and **go alone**. The miller is not to be trusted, whatever he tells you about the bell.\n\nBurn this when you have read it.\n\n-- Isolde' },
	make(H, m) {
		const W = 528, pad = 58, hd = hand(H, 'flowing'), L = look(H, { ...hd, color: ink(H), wobble: 1, sigFamily: hd.family, sigSize: hd.size * 1.3, hFamily: hd.family, hWeight: 400 });
		const fl = flow(m, body(H), L, W - pad * 2, H.seed), date = f(H, 'date'), D = rows(m, date, hd.family, W - pad * 2, hd.size * zoom(H), { floor: 0.75 }), top = pad + (date ? 38 + D.extra : 0), seal = f(H, 'seal', 'star');
		const h = Math.max(W * 0.95, top + fl.h + (has(seal) ? 128 : pad));
		return { w: W + M * 2, h: h + M * 2, cuts: gaps({ top: M + top, f: fl }), paint: (c) => {
			const r = rng(H.seed), p = path(edge(W, h, r, { amp: 2.4, fine: 1 }), M, M);
			sheet(c, p, M, M, W, h, H.seed, { base: '#eadbb8', dark: '#8a6331', light: '#fff6df', folds: { h: [1 / 3, 2 / 3] }, spots: 4, edgeDark: 0.4 });
			if (date) put(c, D, M + W - pad, M + pad + 12, L.color, { align: 'right' });
			paintFlow(c, fl, M + pad, M + top, L);
			if (has(seal)) wax(c, M + W * 0.5, M + h - 62, 34, waxOf(H), seal, r);
		} };
	},
};

const scrap: Style = {
	id: 'scrap', name: 'Torn scrap', free: true, about: 'A scrap ripped from something bigger, scrawled in a hurry. Add blood if you must.',
	fields: [['hand', 'scrawl, plain, old, flowing or formal', ['scrawl', 'plain', 'old', 'flowing', 'formal']], ['blood', 'yes for a splash of it', 'yes'], ['ink', 'black, brown, blue, red, green or violet', ['black', 'brown', 'blue', 'red', 'green', 'violet']]],
	sample: { fields: { blood: 'yes' }, body: "they are **in the walls**\n\nthird bell. DON'T let it hear you count\n\n~~trust Aldous~~" },
	make(H, m) {
		const W = 390, pad = 44, hd = hand(H, 'scrawl'), L = look(H, { ...hd, color: ink(H, 'black'), wobble: 2.4, hFamily: hd.family, hWeight: 400, sigFamily: hd.family });
		const fl = flow(m, body(H), L, W - pad * 2, H.seed), h = Math.max(190, fl.h + pad * 2 + 8);
		return { w: W + M * 2 + 14, h: h + M * 2 + 14, cuts: gaps({ top: M + 7 + pad, f: fl }), paint: (c) => {
			const r = rng(H.seed), x = M + 7, y = M + 7;
			c.save(); c.translate(x + W / 2, y + h / 2); c.rotate(-0.018); c.translate(-W / 2, -h / 2);
			const p = path(edge(W, h, r, { amp: 9, fine: 3.2, bites: 6, bite: 12, sides: [1.5, 1, 0.6, 1.3] }));
			sheet(c, p, 0, 0, W, h, H.seed, { base: '#e6d6b4', dark: '#7d5a30', light: '#fff4db', crumple: 0.9, spots: 5, folds: { v: [0.52], h: [0.47], a: 0.8 } });
			c.save(); c.clip(p);
			c.strokeStyle = rgba('#fffaf0', 0.8); c.lineWidth = 3.4; c.stroke(p); // bare fibres along the tear
			if (has(f(H, 'blood', 'no'))) { c.globalCompositeOperation = 'multiply'; splat(c, W * 0.84, h * 0.82, 27, '#7e1210', r, 0.82); splat(c, W * 0.1, h * 0.16, 7, '#7e1210', r, 0.7); }
			c.restore();
			paintFlow(c, fl, pad, pad, L); c.restore();
		} };
	},
};

const notice: Style = {
	id: 'notice', name: 'Notice', free: true, about: 'A printed notice nailed to the board outside the tavern.',
	fields: [['title', 'the big line at the top'], ['from', 'who put it up']],
	sample: { fields: { title: 'Help Wanted', from: 'Ask for Brannoc at the Gilded Eel' }, body: 'Rats in the cellar of the Gilded Eel.\n**Large rats.**\n\nTwo silver a tail, ale included. Bring your own light and do not mind the singing.' },
	make(H, m) {
		const W = 440, pad = 42, L = look(H, { family: 'HM Fell', size: 21, lead: 29, color: '#2c2118', align: 'center', hAlign: 'center', hFamily: 'HM Fell SC', hWeight: 400, sigFamily: 'HM Fell', sigSize: 20 });
		const title = f(H, 'title', 'Notice'), from = f(H, 'from'), T = rows(m, title, 'HM Fell SC', W - pad * 1.7, 66, { floor: 0.5, lead: 0.95 }), F = rows(m, from, 'HM Fell', W - pad * 2, 18, { floor: 0.8, italic: true }), fl = flow(m, body(H), L, W - pad * 2, H.seed);
		const top = pad + 22 + T.size + T.extra, h = Math.max(300, top + 34 + fl.h + (from ? 66 + F.extra : 20) + pad * 0.6);
		return { w: W + M * 2, h: h + M * 2, cuts: gaps({ top: M + top + 32, f: fl }), paint: (c) => {
			const r = rng(H.seed), p = path(edge(W, h, r, { amp: 4, fine: 1.4, bites: 3, bite: 7 }), M, M);
			sheet(c, p, M, M, W, h, H.seed, { base: '#e8dab9', dark: '#8b6a3c', light: '#fffbe8', spots: 7, crumple: 0.25, rings: 1, folds: { h: [0.5], v: [0.5], a: 0.55 } });
			const cx = M + W / 2;
			put(c, T, cx, M + top - 6, '#241a12', { align: 'center', up: true });
			flourish(c, M + pad * 1.4, M + top + 14, W - pad * 2.8, '#3a2b1c', 1.4);
			paintFlow(c, fl, M + pad, M + top + 32, L);
			if (from) { flourish(c, M + W * 0.32, M + top + 48 + fl.h, W * 0.36, '#3a2b1c', 1); put(c, F, cx, M + top + 74 + fl.h, '#3a2b1c', { align: 'center' }); }
			nail(c, cx + between(r, -6, 6), M + 20, 7);
		} };
	},
};

const journal: Style = {
	id: 'journal', name: 'Journal page', free: true, about: 'A page out of a diary: ruled lines, a dated entry, an ink blot.',
	fields: [['date', 'heads the page'], ['hand', 'old, flowing, scrawl, formal or plain', ['old', 'flowing', 'scrawl', 'formal', 'plain']], ['ink', 'blue, black, brown, red, green or violet', ['blue', 'black', 'brown', 'red', 'green', 'violet']], ['torn', 'yes if it was ripped out', 'yes']],
	sample: { fields: { date: 'Day 41', torn: 'yes' }, body: 'The compass still points at Harrow, whichever way he faces. We drew lots for who should tell him.\n\nWater for nine days. **Six of us now**, though I count seven at supper.' },
	make(H, m) {
		const W = 480, pad = 54, hd = hand(H, 'old'), gap = Math.round(hd.lead * 0.95 * zoom(H));
		const L: Look = { ...look(H, { ...hd, color: ink(H, 'blue'), wobble: 1.3, hFamily: hd.family, hWeight: 400, sigFamily: hd.family }), lead: gap, para: gap };
		const fl = flow(m, body(H), L, W - pad - 78, H.seed), date = f(H, 'date'), D = { ...rows(m, date, hd.family, W - pad - 78, hd.size * zoom(H) * 1.15, { floor: 0.75 }), lead: gap }, dn = date ? D.rows.length + 1 : 0, lines = Math.max(11, Math.ceil(fl.h / gap) + 2 + dn), h = 58 + lines * gap + 30, torn = has(f(H, 'torn', 'no')), y0 = M + 58 + gap * dn + gap * 0.12;
		return { w: W + M * 2, h: h + M * 2, cuts: gaps({ top: y0, f: fl }), paint: (c) => {
			const r = rng(H.seed), p = path(edge(W, h, r, { amp: 2, fine: 0.8, bites: torn ? 9 : 0, bite: 9, sides: [0.6, 0.6, 0.6, torn ? 5 : 0.4] }), M, M);
			sheet(c, p, M, M, W, h, H.seed, { base: '#efe6cf', dark: '#8c7347', light: '#fffdf2', spots: 5, rings: 1, mottle: 0.8, stains: 1, spine: 0.8 });
			c.save(); c.clip(p);
			c.strokeStyle = rgba('#56749a', 0.38); c.lineWidth = 0.8; for (let i = 0; i <= lines; i++) { const y = M + 58 + i * gap; c.beginPath(); c.moveTo(M, y); c.lineTo(M + W, y + between(r, -0.4, 0.4)); c.stroke(); }
			c.strokeStyle = rgba('#a8433c', 0.42); c.beginPath(); c.moveTo(M + 66, M); c.lineTo(M + 66, M + h); c.stroke();
			c.restore();
			if (date) put(c, D, M + 78, M + 58 + gap - gap * 0.18, L.color);
			paintFlow(c, fl, M + 78, y0, L);
			c.save(); c.globalCompositeOperation = 'multiply'; splat(c, M + W - 58, M + h - 62, 8, L.color, r, 0.8); c.restore();
		} };
	},
};

const terminal: Style = {
	id: 'terminal', name: 'Terminal', free: true, about: 'A glowing screen on a dead ship. Green, amber, blue or red.',
	fields: [['title', 'the bar along the top'], ['colour', 'green, amber, blue, red or white', ['green', 'amber', 'blue', 'red', 'white']]],
	sample: { fields: { title: 'MV PERSEVERANCE // LOG 0417' }, body: '> CRYO BAY 3 ........ OPEN\n> CREW ABOARD ....... 12\n> LIFE SIGNS ........ 13\n\nSHIP: PLEASE DO NOT GO TO DECK C.\n\nSHIP: IT HAS LEARNED TO USE THE DOORS.' },
	make(H, m) {
		const W = 560, pad = 40, col = tint(H, { green: '#5dff9a', amber: '#ffb648', blue: '#7fd4ff', red: '#ff6a5e', white: '#e8f1ea' }, 'green');
		const L = look(H, { family: 'HM Term', size: 23, lead: 26, color: col, hFamily: 'HM Term', hWeight: 400, hSize: 34, sigFamily: 'HM Term', sigSize: 23, bar: rgba(col, 0.75) });
		// A screen keeps the lines as typed, so a leading ">" stays.
		const src = { ...H, body: H.body.replace(/\t/g, '    ').replace(/^>/gm, '\u203a').replace(/^ +(?=\S)/gm, (q) => '\u200b' + '\u00a0'.repeat(q.length)).replace(/ {2,}/g, (q) => ' ' + '\u00a0'.repeat(q.length - 1)) };
		const fl = flow(m, body(src), L, W - pad * 2, H.seed), title = f(H, 'title'), T = rows(m, title, 'HM Term', W - pad * 2, 26, { floor: 0.8, lead: 1 }), top = title ? 86 + T.extra : 44, h = Math.max(260, top + fl.h + 74);
		return { w: W + M * 2, h: h + M * 2, cuts: gaps({ top: M + top, f: fl }), paint: (c, k) => {
			const B = 21, X = M + B, Y = M + B, sw = W - B * 2, sh = h - B * 2, s = box(X, Y, sw, sh, 24);
			shell(c, M, M, W, h, 20, { x: X, y: Y, w: sw, h: sh, rad: 24 }, H.seed, { base: '#3d403b', round: 6, screws: 4.2, inset: 11, worn: 0.35 });
			c.save(); c.clip(s); const dark = mix(col, '#000000', 0.94);
			const g = c.createRadialGradient(M + W / 2, M + h * 0.46, 20, M + W / 2, M + h / 2, W * 0.66); g.addColorStop(0, mix(col, '#000000', 0.8)); g.addColorStop(1, dark); c.fillStyle = g; c.fillRect(M, M, W, h);
			c.save(); c.shadowColor = rgba(col, 0.85); c.shadowBlur = 7 * k;
			if (title) { put(c, T, M + pad, M + 60, col); c.fillStyle = col; c.fillRect(M + pad, M + 70 + T.extra, W - pad * 2, 1.6); }
			paintFlow(c, fl, M + pad, M + top, L); c.fillStyle = col; c.fillRect(M + pad, M + top + fl.h + 12, 12, 20); c.restore();
			c.fillStyle = 'rgba(0,0,0,0.3)'; for (let y = M; y < M + h; y += 3) c.fillRect(M, y, W, 1.25);
			// A slow band of light rolls down an old tube.
			const roll = M + h * between(rng(H.seed), 0.2, 0.8), z = c.createLinearGradient(0, roll - 46, 0, roll + 20); z.addColorStop(0, rgba(col, 0)); z.addColorStop(0.8, rgba(col, 0.055)); z.addColorStop(1, rgba(col, 0)); c.fillStyle = z; c.fillRect(M, roll - 46, W, 66);
			const v = c.createRadialGradient(M + W / 2, 0, Math.min(W, h) * 0.34, M + W / 2, 0, W * 0.66); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.62)'); c.fillStyle = v; const ty = Math.max(1, h / W); c.save(); c.translate(0, M + h / 2); c.scale(1, ty); c.fillRect(M, -h / 2 / ty, W, h / ty); c.restore();
			c.restore(); sunk(c, X, Y, sw, sh, 13, 0.95, 24); glass(c, X, Y, sw, sh, 24, H.seed, 0.75); spill(c, X, Y, sw, sh, 24, col, 12, 0.38);
		} };
	},
};

/* ---------- Pro ---------- */

const wanted: Style = {
	id: 'wanted', name: 'Wanted poster', free: false, about: 'A wanted poster with your own portrait, a crime and a price.',
	fields: [['name', 'who is wanted'], ['image', 'a picture in your vault; leave it out for a hooded stranger', 'picture'], ['terms', 'the line under it'], ['reward', 'the price'], ['from', 'who is paying'], ['title', 'the large word at the top']],
	sample: { fields: { name: 'Red Marta', terms: 'Dead or Alive', reward: '500 Gold Crowns', from: 'By order of the Harbour Watch', title: 'Wanted' }, body: 'For the theft of the Tide Bell and the sinking of three honest ships' },
	make(H, m) {
		const W = 460, pad = 34, title = up(f(H, 'title', 'Wanted')), terms = up(f(H, 'terms', 'Dead or Alive')), name = f(H, 'name'), reward = f(H, 'reward'), from = f(H, 'from');
		const inner = W - pad * 2, L = look(H, { family: 'HM Fell', size: 20, lead: 26, color: '#2b1d10', align: 'center', hAlign: 'center' }), fl = flow(m, body(H), L, inner - 16, H.seed);
		const T = rows(m, title, 'HM Rye', inner - 4, 120, { floor: 0.42, lead: 0.95 }), N = rows(m, up(name), 'HM Rye', inner - 16, 44, { floor: 0.55, lead: 1 }), R = rows(m, reward, 'HM Rye', inner - 20, 46, { floor: 0.5, lead: 1 }), Q = rows(m, terms, 'HM Sancreek', inner * 0.66, 27, { floor: 0.55, track: 0.08, lead: 1 }), B = rows(m, from, 'HM Fell', inner, 19, { floor: 0.8, italic: true });
		const pw = 270, ph = 288, y1 = pad + T.size * 0.88 + T.extra + 10, y2 = y1 + (terms ? 34 + Q.extra : 4), y3 = y2 + 10 + ph, y4 = y3 + (name ? N.size + N.extra + 24 : 12), y5 = y4 + 10 + fl.h, y6 = y5 + (reward ? 40 + R.size + R.extra : 0), h = y6 + (from ? 48 + B.extra : 12) + pad;
		return { w: W + M * 2, h: h + M * 2, cuts: [M + y3 + 14, ...gaps({ top: M + y4 + 8, f: fl }), M + y5 + 6], paint: (c, k) => {
			const r = rng(H.seed), p = path(edge(W, h, r, { amp: 5, fine: 1.8, bites: 7, bite: 9 }), M, M), I = '#2b1d10', cx = M + W / 2;
			sheet(c, p, M, M, W, h, H.seed, { base: '#dfc48f', dark: '#7a4f22', light: '#fbe9bf', spots: 12, crumple: 0.55, folds: { h: [0.34, 0.67], v: [0.5], a: 0.8 }, edgeDark: 0.55, vignette: 1.3 });
			c.save(); c.globalCompositeOperation = 'multiply';
			put(c, T, cx, M + pad + T.size * 0.8, I, { align: 'center' });
			if (terms) { const w = put(c, Q, cx, M + y1 + 24, I, { align: 'center' }), e = Q.extra / 2; c.fillStyle = I; for (const q of [-1, 1]) { const x0 = cx + q * (w / 2 + 14), x1 = cx + q * (inner / 2 - 2); c.fillRect(Math.min(x0, x1), M + y1 + 12 + e, Math.abs(x1 - x0), 2.4); c.fillRect(Math.min(x0, x1), M + y1 + 17 + e, Math.abs(x1 - x0), 1); } }
			const px = cx - pw / 2, py = M + y2 + 8; c.drawImage(picture(H, pw, ph, Math.min(4, k), '#2a1b0d', '#e6cd9c', 'lines'), px, py, pw, ph);
			c.strokeStyle = I; c.lineWidth = 3.4; c.strokeRect(px - 5, py - 5, pw + 10, ph + 10); c.lineWidth = 1; c.strokeRect(px - 10, py - 10, pw + 20, ph + 20);
			if (name) put(c, N, cx, M + y3 + N.size * 0.86 + 20, I, { align: 'center' });
			paintFlow(c, fl, M + pad + 8, M + y4 + 8, L);
			if (reward) { const w = line(c, 'REWARD', cx, M + y5 + 30, 'HM Sancreek', 24, I, { align: 'center', track: 0.22 }); c.fillStyle = I; for (const q of [-1, 1]) { const x0 = cx + q * (w / 2 + 14), x1 = cx + q * (inner / 2 - 2); c.fillRect(Math.min(x0, x1), M + y5 + 21, Math.abs(x1 - x0), 1.8); } put(c, R, cx, M + y5 + 36 + R.size * 0.86, '#5f1711', { align: 'center' }); }
			if (from) put(c, B, cx, M + y6 + 32, I, { align: 'center' });
			c.restore();
			for (const [x, y] of [[20, 20], [W - 20, 20], [20, h - 20], [W - 20, h - 20]] as Pt[]) hole(c, M + x + between(r, -3, 3), M + y + between(r, -3, 3), 3.4);
		} };
	},
};
function hole(c: Ctx, x: number, y: number, R: number) { settle(); c.save(); c.fillStyle = 'rgba(70,40,15,0.35)'; c.beginPath(); c.arc(x, y, R * 1.9, 0, 6.29); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(x, y, R, 0, 6.29); c.fill(); c.restore(); }

const decree: Style = {
	id: 'decree', name: 'Royal decree', free: false, about: 'A proclamation with a crest, blackletter title, signature and ribboned seal.',
	fields: [['title', 'the blackletter line'], ['crest', 'an emblem, or one or two letters; no for none', 'emblem'], ['from', 'the line under the title'], ['sign', 'the signature'], ['wax', 'red, blue, green, black, gold, purple or white', WAXES]],
	sample: { fields: { title: 'By Royal Decree', from: 'Aldric the Fourth, King of the Nine Rivers', crest: 'crown', sign: 'Aldric R.', wax: 'red' }, body: 'Let it be known that from the first frost **no bell shall be rung** within the walls of Harrowgate, by night or by day, for any cause whatsoever.\n\nWhoso rings a bell shall answer for what comes to it.' },
	make(H, m) {
		const W = 560, pad = 70, I = '#2a1a10', L = look(H, { family: 'HM Fell', size: 20, lead: 28, color: I, align: 'justify', sigFamily: 'HM Sign', sigSize: 46, hAlign: 'center', hFamily: 'HM Black', hWeight: 700 });
		const bs = body(H), first = bs.find((b) => b.k === 'p'), cap = first && !f(H, 'script') && !first.runs[0]!.x && !first.runs[0]!.s && /^[A-Za-z]/.test(plain(first.runs)) ? plain(first.runs)[0]! : '';
		if (cap && first) first.runs = first.runs.map((x, i) => (i === 0 ? { ...x, t: x.t.slice(1) } : x));
		const title = f(H, 'title', 'By Royal Decree'), from = f(H, 'from'), crest = f(H, 'crest', 'crown'), sign = f(H, 'sign'), T = rows(m, title, 'HM Black', W - pad * 1.9, 58, { floor: 0.55, weight: 700, lead: 1 }), F = rows(m, from, 'HM Fell', W - pad * 2, 19, { floor: 0.8, italic: true }), S = rows(m, sign, 'HM Sign', 240, 58, { floor: 0.5, lead: 0.8 });
		const fl = flow(m, bs, L, W - pad * 2, H.seed, cap ? { drop: { w: L.lead! * 2.05, lines: 2 } } : {});
		const y0 = pad - 6 + (has(crest) ? 66 : 0), y1 = y0 + T.size + T.extra + 8, y2 = y1 + (from ? 30 + F.extra : 8), y3 = y2 + 26, h = y3 + fl.h + 150 + S.extra;
		return { w: W + M * 2, h: h + M * 2, cuts: gaps({ top: M + y3, f: fl }), paint: (c) => {
			const r = rng(H.seed), p = path(edge(W, h, r, { amp: 3, fine: 1.2 }), M, M), cx = M + W / 2, red = '#7e1a17';
			sheet(c, p, M, M, W, h, H.seed, { base: '#efe1bd', dark: '#946c33', light: '#fffaea', folds: { h: [0.25, 0.5, 0.75], a: 0.5 }, edgeDark: 0.35 });
			c.strokeStyle = I; c.lineWidth = 1; c.strokeRect(M + 25.5, M + 25.5, W - 51, h - 51); c.lineWidth = 0.7; c.strokeRect(M + 32.5, M + 32.5, W - 65, h - 65);
			foil(c, M, M, W, h, H.seed, (g) => { for (const [x, y, a, b] of [[36, 36, 1, 1], [W - 36, 36, -1, 1], [36, h - 36, 1, -1], [W - 36, h - 36, -1, -1]] as const) corner(g, x, y, 46, a, b, '#000'); g.lineWidth = 2.4; g.strokeRect(29, 29, W - 58, h - 58); if (has(crest)) emblem(g, crest, W / 2, pad + 21, 29, '#000'); });
			put(c, T, cx, M + y0 + T.size * 0.82, I, { align: 'center' });
			if (from) put(c, F, cx, M + y1 + 20, I, { align: 'center' });
			flourish(c, M + pad + 40, M + y2 + 8, W - pad * 2 - 80, red, 1.2);
			if (cap) { const s = L.lead! * 2; const x = M + pad, y = M + y3 + (fl.drop ?? 0) + 2; c.fillStyle = red; c.fillRect(x, y, s - 6, s - 6); foil(c, x, y, s - 6, s - 6, H.seed + 'i', (g) => { g.lineWidth = 1.5; g.strokeRect(2.6, 2.6, s - 11.2, s - 11.2); line(g, cap, (s - 6) / 2, s * 0.71, 'HM Black', s * 0.82, '#000', { align: 'center', weight: 700 }); }, '#e2b95a'); }
			paintFlow(c, fl, M + pad, M + y3, L);
			const by = M + h - 104;
			if (sign) { put(c, S, M + W - pad - 8, by + 26, I, { align: 'right', up: true }); c.strokeStyle = rgba(I, 0.6); c.lineWidth = 0.8; c.beginPath(); c.moveTo(M + W - pad - 210, by + 38); c.lineTo(M + W - pad, by + 38); c.stroke(); }
			const sx = M + pad + 46, col = waxOf(H); for (const q of [1, -1]) ribbon(c, sx + q * 4, by + 14, 21, 72, -q * 0.26, mix(col, '#000000', 0.08), H.seed);
			wax(c, sx, by + 6, 35, col, has(crest) ? crest : 'star', r);
		} };
	},
};

const news: Style = {
	id: 'newspaper', name: 'Newspaper', free: false, about: 'A front page with a masthead, headline, halftone photo and columns.',
	fields: [['paper', 'the name of the paper'], ['date', 'under the masthead, in the middle'], ['price', 'under the masthead, on the right'], ['edition', 'under the masthead, on the left'], ['headline', 'the big one'], ['under', 'the line under the headline'], ['image', 'a picture in your vault', 'picture'], ['caption', 'under the picture'], ['columns', '1 to 4; left out, it follows the length', ['', '1', '2', '3', '4']]],
	sample: { fields: { paper: 'The Arkmouth Courier', date: 'Tuesday, October 14, 1924', price: 'Two Cents', edition: 'Late Edition', headline: 'Lighthouse Goes Dark; Keeper Missing', under: 'Fishermen report singing on the rocks', caption: 'Mr. Obed Thorne, last seen Sunday' }, body: 'The lamp at Gull Point failed shortly after midnight on Sunday, and when Mr. Silas Crane rowed out at first light he found the door barred from the inside and the table laid for two.\n\nThe keeper, Mr. Obed Thorne, has served at the Point for thirty-one years. His logbook is complete until the night in question. The last entry is a single word, which the constable declined to share with this newspaper.\n\n## Boats Warned Off\n\nThe harbour master has asked all vessels to keep two miles clear of the Point until the lamp is relit. Several crews say they will not go near it whether it is lit or not.\n\nAnyone with news of Mr. Thorne is asked to call at the station house on Water Street.' },
	make(H, m) {
		const W = 672, pad = 34, I = '#211d18', inner = W - pad * 2, L = look(H, { grid: true, family: 'HM News', size: 13.2, lead: 16.6, color: I, align: 'justify', para: 0, indent: 13, hFamily: 'HM Headline', hSize: 17, hAlign: 'center', sigFamily: 'HM News', sigSize: 13 });
		const paper = f(H, 'paper', 'The Daily Courier'), hl = f(H, 'headline', f(H, 'title')), under = f(H, 'under'), cap = f(H, 'caption'), pic = !!(H.pic || cap), gap = 20;
		const words = H.body.split(/\s+/).length, n = Math.max(1, Math.min(4, Math.round(num(f(H, 'columns'), words > 90 ? 3 : words > 40 ? 2 : 1)))), cw = (inner - gap * (n - 1)) / n;
		const P = rows(m, paper, 'HM Black', inner - 10, 74, { floor: 0.5, weight: 700, lead: 0.95 }), HL: Look = { family: 'HM Headline', size: 40, lead: 42, color: I, weight: 700, align: 'center' };
		if (hl) { const one = fit(m, hl, 'HM Headline', inner, 60, 9, 700); HL.size = one >= 30 ? one : 38; HL.lead = HL.size * 1.06; }
		const small = (k: string, w: number, d = '') => rows(m, f(H, k, d), 'HM News', w, 12, { floor: 0.85 }), E = small('edition', inner * 0.25, 'Late Edition'), D = small('date', inner * 0.44), C = small('price', inner * 0.25), e = Math.max(E.extra, D.extra, C.extra), U = rows(m, under, 'HM News', inner, 19, { floor: 0.8, italic: true });
		const hf = flow(m, hl ? [{ k: 'p', runs: [{ t: hl }] }] : [], HL, inner, H.seed), y1 = pad + P.size * 0.92 + P.extra + 8, y2 = y1 + 30 + e, y3 = y2 + (hl ? hf.h + 12 : 4), y4 = y3 + (under ? 30 + U.extra : 0), top = y4 + 12;
		const iw = pic ? (n >= 3 ? cw : n === 2 ? cw : inner * 0.5) : 0, Z = rows(m, cap, 'HM News', iw, 11.5, { floor: 0.85, italic: true }), below = cap ? 24 + Z.extra : 8, ih = pic ? Math.ceil((iw * 1.05 + below) / L.lead!) * L.lead! : 0; // whole lines, so the columns keep in step
		const text = flow(m, body(H), L, cw, H.seed);
		// The picture fills the top of the middle (or last) column; the text is balanced round it.
		const pc = n === 1 ? -1 : n >= 3 ? 1 : 1, cols = n === 1 || !pic ? columns(text, n) : around(text, n, pc, ih);
		const colH = Math.max(...cols.map((q, i) => q.h + (i === pc && pic ? ih : 0))) + (n === 1 && pic ? ih : 0), h = top + colH + pad;
		return { w: W + M * 2, h: h + M * 2, cuts: gaps(...cols.map((q, i) => ({ top: M + top + (n === 1 ? ih : pic && i === pc ? ih : 0), f: q }))).filter((q) => !pic || q.y > M + top + ih - 1), paint: (c, k) => {
			const r = rng(H.seed), p = path(edge(W, h, r, { amp: 1.6, fine: 0.9, bites: 3, bite: 6 }), M, M), x = M + pad, cx = M + W / 2;
			sheet(c, p, M, M, W, h, H.seed, { base: '#e4dcc6', dark: '#8f7c57', light: '#fbf6e6', mottle: 0.75, folds: { h: [0.5], v: [0.5], a: 0.75 }, fibres: 1.6, spots: 4 });
			c.save(); c.translate(M * 2 + W, 0); c.scale(-1, 1); c.globalAlpha = 0.05; cols.forEach((q, i) => paintFlow(c, q, x + ((i + 1) % n) * (cw + gap), M + pad + 26 + (i % 2) * 34, L)); c.restore();
			put(c, P, cx, M + pad + P.size * 0.72, I, { align: 'center' });
			c.fillStyle = I; c.fillRect(x, M + y1, inner, 2.2); c.fillRect(x, M + y1 + 4.4, inner, 0.7); c.fillRect(x, M + y1 + 24 + e, inner, 0.7); c.fillRect(x, M + y1 + 26.6 + e, inner, 2.2);
			put(c, E, x + 3, M + y1 + 18.5, I); put(c, D, cx, M + y1 + 18.5, I, { align: 'center' }); put(c, C, x + inner - 3, M + y1 + 18.5, I, { align: 'right' });
			paintFlow(c, hf, x, M + y2 + 8, HL);
			if (under) put(c, U, cx, M + y3 + 18, I, { align: 'center' });
			c.fillStyle = I; c.fillRect(x, M + y4 + 4, inner, 0.7);
			const img = (ix: number, iy: number, w: number) => { const hh = ih - below; c.drawImage(picture(H, w, hh, Math.max(2, Math.min(4, k)), I, '#e4dcc6', 2.5), ix, iy, w, hh); c.strokeStyle = I; c.lineWidth = 0.8; c.strokeRect(ix, iy, w, hh); if (cap) put(c, Z, ix + w / 2, iy + hh + 14, I, { align: 'center' }); };
			if (n === 1) { if (pic) img(cx - iw / 2, M + top + 2, iw); paintFlow(c, cols[0]!, x, M + top + ih, L); }
			else cols.forEach((q, i) => { const X = x + i * (cw + gap), s = pic && i === pc ? ih : 0; if (s) img(X, M + top + 2, cw); paintFlow(c, q, X, M + top + s, L); if (i) { c.fillStyle = rgba(I, 0.75); c.fillRect(X - gap / 2, M + top, 0.7, colH); } });
		} };
	},
};
/** Fills `n` columns to one depth when column `at` starts `skip` lower than the others. */
function around(text: ReturnType<typeof flow>, n: number, at: number, skip: number) {
	const run = (cap: number) => {
		const cols: (typeof text.lines)[] = []; let i = 0;
		for (let q = 0; q < n; q++) { const room = q === at ? cap - skip : cap, top = text.lines[i]?.y ?? 0; let j = i; while (j < text.lines.length && text.lines[j]!.y + text.lines[j]!.h - top <= room + 0.01) j++; if (j > i) j = endOf(text.lines, i, j); cols.push(text.lines.slice(i, j)); i = j; }
		return { cols, done: i >= text.lines.length };
	};
	let lo = 0, hi = text.h + skip + 1; for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (run(mid).done) hi = mid; else lo = mid; }
	return run(hi).cols.map((ls) => { const top = ls[0]?.y ?? 0, lines = ls.map((l) => ({ ...l, y: l.y - top, items: l.items.map((t) => ({ ...t, y: t.y - top })) })), e = lines[lines.length - 1]; return { lines, h: e ? e.y + e.h : 0, w: text.w }; });
}

const telegram: Style = {
	id: 'telegram', name: 'Telegram', free: false, about: 'Typed strips pasted on a form. Full stops turn into STOP by themselves.',
	fields: [['office', 'the company at the top'], ['to', 'who it is for'], ['from', 'who sent it'], ['date', 'when'], ['stop', 'no to leave full stops alone', 'no']],
	sample: { fields: { office: 'Meridian Telegraph Company', to: 'Miss E. Hartwell, Hotel Metropole, Cairo', from: 'Prof. Lindqvist', date: '9 Mar 1926  4.12 PM' }, body: 'Do not open the third case. Repeat do not. Two of the diggers have started speaking it. Coming by first boat.' },
	make(H, m) {
		const W = 624, pad = 34, I = '#26221d', L = look(H, { family: 'HM Type', size: 19, lead: 34, color: I, caps: true, wobble: 0.5 });
		const stop = has(f(H, 'stop', 'yes')), text = stop && !f(H, 'script') ? stops(H.body) : H.body, bs = body({ ...H, body: text }), fl = flow(m, bs, L, W - pad * 2 - 26, H.seed);
		const O = rows(m, up(f(H, 'office', 'Meridian Telegraph Company')), 'HM Gothic', W - pad * 2 - 40, 36, { floor: 0.6, track: 0.06, lead: 1 }), e = O.extra; let at = 122 + e;
		const lines = ([['TO', f(H, 'to')], ['FROM', f(H, 'from')], ['DATE', f(H, 'date')]] as const).filter((q) => q[1]).map(([a, b]) => { const R = rows(m, up(b), 'HM Type', W - pad * 2 - 70, 16, { floor: 0.85, lead: 1.25 }), y = at; at += 30 + R.extra; return { a, R, y }; });
		const top = at, h = Math.max(330, top + 20 + fl.h + 56);
		return { w: W + M * 2, h: h + M * 2, cuts: gaps({ top: M + top, f: fl }), paint: (c, k) => {
			const r = rng(H.seed), p = path(edge(W, h, r, { amp: 1.2, fine: 0.6, bites: 1, bite: 6 }), M, M), x = M + pad, inner = W - pad * 2, B = '#2c4a63';
			sheet(c, p, M, M, W, h, H.seed, { base: '#ecd9a0', dark: '#a07a34', light: '#fff6d6', mottle: 0.7, folds: { v: [0.5], h: [0.5], a: 0.8 }, rings: 1, crumple: 0.16 });
			c.strokeStyle = B; c.lineWidth = 1.6; c.strokeRect(M + 16, M + 16, W - 32, h - 32); c.lineWidth = 0.6; c.strokeRect(M + 20, M + 20, W - 40, h - 40);
			put(c, O, M + W / 2, M + 62, B, { align: 'center' });
			line(c, 'TELEGRAM', M + W / 2, M + 88 + e, 'HM News', 14, B, { align: 'center', track: 0.7, weight: 700 }); c.fillStyle = B; c.fillRect(x, M + 98 + e, inner, 1.4);
			for (const q of lines) { const y = M + q.y; line(c, q.a, x + 4, y, 'HM News', 11, B, { weight: 700, track: 0.1 }); put(c, q.R, x + 62, y + 1, I); c.fillStyle = rgba(B, 0.5); c.fillRect(x + 56, y + 7 + q.R.extra, inner - 60, 0.7); }
			for (const ln of fl.lines) {
				if (!ln.items.length) continue; const e = ln.items[ln.items.length - 1]!, w = e.x + e.w + 18, y = M + top + ln.y;
				c.save(); c.translate(x + 4 + between(r, 0, 5) + w / 2, y + ln.h / 2); c.rotate(between(r, -0.007, 0.007)); c.translate(-w / 2, -ln.h / 2);
				const tape = path(edge(w, ln.h - 7, r, { amp: 0.5, fine: 0.35 }), 0, 3.5); sheet(c, tape, 0, 3.5, w, ln.h - 7, H.seed + ln.y, { base: mix('#f8eecd', '#efe0b2', r()), dark: '#a88b4c', light: '#fffbe9', mottle: 0.5, fibres: 0.6, vignette: 0.5, shadow: 2.6, wave: 0.7, thick: 0.7, tooth: 0.7 });
				for (const it of ln.items) paintItem(c, { ...it, y: it.y - ln.y }, 9, 0, L); settle(); c.restore();
			}
			stamp(c, 'RECEIVED', M + W - 108, M + h - 62, 22, -0.12, '#a13a2d', r);
		} };
	},
};

const dossier: Style = {
	id: 'dossier', name: 'Typed report', free: false, about: 'A typed file with a clipped photo, a rubber stamp and blacked-out words.',
	fields: [['title', 'the first line'], ['file', 'the file number'], ['subject', 'who or what'], ['date', 'when'], ['image', 'a clipped photo', 'picture'], ['stamp', 'what the stamp says, or no']],
	sample: { fields: { title: 'Field Report', file: '27-B / 1931', subject: 'The Wexcombe Disturbances', date: '3 November 1931', stamp: 'TOP SECRET', image: '' }, body: 'Agents ||Pell and Marsh|| reached the village at 0540. The church clock was running backwards. No villager would say since when.\n\nThe well was sealed on arrival. It was **not** sealed at departure.\n\nRecommend the file stay closed and that ||nobody named Ruth|| be sent there again.' },
	make(H, m) {
		const W = 600, pad = 64, I = '#25221f', L = look(H, { family: 'HM Type', size: 16, lead: 24, color: I, wobble: 0.45, hFamily: 'HM Type', hSize: 18, hWeight: 400, sigFamily: 'HM Sign', sigSize: 44 });
		const photo = H.fields.image !== undefined || !!H.pic, wide = photo ? 290 : W - pad * 2, T = rows(m, up(f(H, 'title', 'Report')), 'HM Type', wide, 25, { floor: 0.7, track: 0.05 }); let at = pad + 34 + T.extra;
		const lines = ([['FILE', f(H, 'file')], ['SUBJECT', f(H, 'subject')], ['DATE', f(H, 'date')]] as const).filter((q) => q[1]).map(([a, b]) => { const R = rows(m, b, 'HM Type', wide - 84, 15, { floor: 0.85, lead: 1.25 }), y = at; at += 26 + R.extra; return { a, R, y }; });
		const fl = flow(m, body(H), L, W - pad * 2, H.seed), y1 = at + 20, top = photo ? Math.max(y1, 236) : y1, h = Math.max(520, top + fl.h + 110), st = up(f(H, 'stamp', 'CONFIDENTIAL')), ss = fit(m, st, 'HM Gothic', W * 0.6, 40, 5, 400, 0.06), sw = (m.font = font('HM Gothic', ss), m.measureText(st).width) + letters(st).length * ss * 0.06 + ss;
		return { w: W + M * 2, h: h + M * 2, cuts: gaps({ top: M + top, f: fl }), paint: (c, k) => {
			const r = rng(H.seed), p = path(edge(W, h, r, { amp: 0.8, fine: 0.4 }), M, M), x = M + pad;
			sheet(c, p, M, M, W, h, H.seed, { base: '#ece5d0', dark: '#94835c', light: '#fffdf0', mottle: 0.6, rings: 1, crumple: 0.1, folds: { h: [0.5], a: 0.5 }, stains: 1 });
			put(c, T, x, M + pad + 8, I, { rough: r }); c.fillStyle = I; c.fillRect(x, M + pad + 16 + T.extra, wide, 1.2);
			for (const q of lines) { line(c, q.a + ':', x, M + q.y + 10, 'HM Type', 14, I); put(c, q.R, x + 84, M + q.y + 10, I); }
			paintFlow(c, fl, x, M + top, L);
			if (photo) {
				const pw = 128, ph = 150; settle(); c.save(); c.translate(M + W - 108, M + 120); c.rotate(0.055); print(c, picture(H, pw, ph, Math.min(3, k) * 1.4, '#231d16', '#ded2b8'), -pw / 2, -ph / 2, pw, ph, 8, H.seed);
				wire(c, new Path2D('M9 19 L9 50 Q9 59 17 59 Q25 59 25 50 L25 12 Q25 3 16 3 Q7 3 4 11 L3 14'), -28, -ph / 2 - 33, 30, 64, 2.7); c.restore();
			}
			if (has(st)) stamp(c, st, M + Math.min(W * 0.68, W - 34 - sw / 2), M + h - 74, ss, -0.16, '#a32a22', r);
			for (const q of [0.2, 0.5, 0.8]) hole(c, M + 20, M + h * q, 6);
		} };
	},
};
const tome: Style = {
	id: 'tome', name: 'Page from a tome', free: false, about: 'A leaf from an old book, with a painted first letter and notes in the margin.',
	fields: [['title', 'the chapter'], ['page', 'the page number'], ['note', 'something scribbled in the margin'], ['colour', 'blue, red, green or violet, for the first letter', ['blue', 'red', 'green', 'violet']]],
	sample: { fields: { title: 'Of the Lamps Below', page: 'cxvii', note: 'He is wrong. I counted nine.', colour: 'blue' }, body: 'There are eight lamps beneath the city, and each was lit by a different hand. While they burn the river keeps its bed. The first is under the granary. The second moves.\n\n*Speak no name in their light*, for the lamps have been alone a long while, and they are listening for someone to answer to.' },
	make(H, m) {
		const W = 500, h0 = 640, I = '#2d2015', lp = 78, rp = 92, L = look(H, { family: 'HM Almendra', size: 20.5, lead: 28, color: I, align: 'justify', hFamily: 'HM Uncial', hWeight: 400, hColor: '#7b1f1a', sigFamily: 'HM Almendra', sigSize: 20 });
		const bs = body(H), first = bs.find((b) => b.k === 'p'), cap = first && !f(H, 'script') && !first.runs[0]!.x && !first.runs[0]!.s && /^[A-Za-z]/.test(plain(first.runs)) ? plain(first.runs)[0]! : ''; if (cap && first) first.runs = first.runs.map((x, i) => (i === 0 ? { ...x, t: x.t.slice(1) } : x));
		const title = f(H, 'title'), T = rows(m, title, 'HM Uncial', W - lp - rp, 34, { floor: 0.65, lead: 1.05 }), fl = flow(m, bs, L, W - lp - rp, H.seed, cap ? { drop: { w: L.lead! * 3 + 4, lines: 3 } } : {}), top = 70 + (title ? T.size + T.extra + 30 : 0), G = rows(m, f(H, 'page'), 'HM Almendra', W - lp - rp, 17, { floor: 0.8 }); let h = Math.max(h0, top + fl.h + 84 + G.extra);
		const note = f(H, 'note'), NL: Look = { family: 'HM Hand Scrawl', size: 22, lead: 20, color: '#5c1d1a', wobble: 2 }, room = h - top - 70; let nf = flow(m, note ? blocks(note) : [], NL, rp - 26, H.seed + 'n');
		while (nf.h > room && NL.size > 12) { NL.size -= 1; NL.lead = NL.size * 0.92; nf = flow(m, blocks(note), NL, rp - 26, H.seed + 'n'); }
		h = Math.max(h, top + nf.h + 84 + G.extra); const ny = Math.max(top, Math.min(top + fl.h * 0.42, h - 70 - nf.h));
		return { w: W + M * 2, h: h + M * 2, cuts: gaps({ top: M + top, f: fl }), paint: (c) => {
			const r = rng(H.seed), p = path(edge(W, h, r, { amp: 2, fine: 0.9, bites: 2, bite: 6, sides: [1, 1, 1, 0.3] }), M, M), x = M + lp;
			sheet(c, p, M, M, W, h, H.seed, { base: '#ecdcb6', dark: '#8a6430', light: '#fff8e2', spots: 9, mottle: 1.1, stains: 1, spine: 1 });
			if (title) { put(c, T, x, M + 66 + T.size * 0.6, '#7b1f1a'); c.fillStyle = rgba('#7b1f1a', 0.8); c.fillRect(x, M + 66 + T.size * 0.6 + T.extra + 12, W - lp - rp, 1.2); }
			if (cap) initial(c, x, M + top + (fl.drop ?? 0) + 3, L.lead! * 3 - 8, cap, tint(H, { red: '#8c2320', blue: '#234a86', green: '#256043', violet: '#5a3380' }, 'blue'), r);
			paintFlow(c, fl, x, M + top, L);
			if (note) { c.save(); c.translate(M + W - rp + 14, M + ny); c.rotate(-Math.min(0.05, 6 / Math.max(1, nf.h))); paintFlow(c, nf, 0, 0, NL); c.restore(); }
			if (f(H, 'page')) put(c, G, x + (W - lp - rp) / 2, M + h - 38, I, { align: 'center', up: true });
		} };
	},
};
function initial(c: Ctx, x: number, y: number, s: number, ch: string, col: string, r: Rng) {
	const gold = '#cfa143', pale = '#f3e3b8';
	c.save(); foil(c, x, y, s, s, ch + s, (g) => g.fillRect(0, 0, s, s), gold); c.fillStyle = col; c.fillRect(x + 4, y + 4, s - 8, s - 8); c.beginPath(); c.rect(x + 4, y + 4, s - 8, s - 8); c.clip();
	c.strokeStyle = rgba('#e6c065', 0.95); c.lineWidth = 1.5; c.lineCap = 'round';
	for (let i = 0; i < 9; i++) {
		const cx = x + s * (0.17 + 0.33 * (i % 3)), cy = y + s * (0.17 + 0.33 * Math.floor(i / 3)), a0 = r() * 6.28, dir = r() < 0.5 ? 1 : -1; c.beginPath();
		for (let t = 0; t <= 30; t++) { const q = (t / 30) * 8.4, R = s * 0.165 * (1 - t / 34), px = cx + Math.cos(a0 + dir * q) * R, py = cy + Math.sin(a0 + dir * q) * R; if (t) c.lineTo(px, py); else c.moveTo(px, py); } c.stroke();
		c.fillStyle = i % 2 ? '#a8322c' : pale; c.beginPath(); c.arc(cx, cy, s * 0.03, 0, 6.29); c.fill();
	}
	c.restore(); c.save(); c.strokeStyle = rgba('#2a1a08', 0.8); c.lineWidth = 1; c.strokeRect(x, y, s, s); c.font = font('HM Uncial', s * 0.8); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.lineWidth = s * 0.09; c.strokeStyle = col; c.strokeText(ch, x + s / 2, y + s * 0.77); c.restore(); foil(c, x, y, s, s, ch + 'l', (g) => { g.font = font('HM Uncial', s * 0.8); g.textAlign = 'center'; g.fillText(ch, s / 2, s * 0.77); }, '#efcf7c');
}

const menu: Style = {
	id: 'menu', name: 'Tavern menu', free: false, about: 'A chalked board in a wooden frame. "- Stew: 3 cp" lines the prices up.',
	fields: [['title', 'the name of the house'], ['under', 'the line below it'], ['foot', 'the line at the bottom']],
	sample: { fields: { title: 'The Gilded Eel', under: 'Hot food till the lamps go out', foot: 'No weapons on the tables' }, body: '## To Eat\n- Eel pie: 4 cp\n- Yesterday\u2019s stew: 2 cp\n- Tomorrow\u2019s stew: 9 cp\n\n## To Drink\n- Small beer: 1 cp\n- Dwarven black: 6 cp\n- What the wizard left: free' },
	make(H, m) {
		const W = 440, pad = 56, I = '#f1eee2', L = look(H, { family: 'HM Hand Plain', size: 26, lead: 34, color: I, hFamily: 'HM Pirata', hSize: 36, hWeight: 400, hColor: '#f2cf7a', hAlign: 'center', align: 'center' }), inner = W - pad * 2;
		const title = f(H, 'title', 'The Tavern'), under = f(H, 'under'), foot = f(H, 'foot'), T = rows(m, title, 'HM Pirata', inner + 10, 58, { floor: 0.6, lead: 1 }), U = rows(m, under, 'HM Hand Plain', inner, 22, { floor: 0.8, lead: 1 }), ft = rows(m, foot, 'HM Hand Plain', inner, 21, { floor: 0.8, lead: 1 });
		type Row = { h: number; draw: (c: Ctx, y: number, r: Rng) => void }; const list: Row[] = [];
		for (const b of body(H)) {
			const t = plain(b.runs), q = b.k === 'li' ? /^(.*?)\s*:\s+(.+)$/.exec(t) : null, part = (z: number) => { let n = 0; return b.runs.map((r) => { const c = { ...r, t: r.t.slice(0, Math.max(0, z - n)) }; n += r.t.length; return c; }).filter((r) => r.t); }, marked = (z: number) => { let n = 0; return b.runs.some((r) => { n += r.t.length; return n > z && !!(r.s || r.x || r.h || r.u); }); }, pw = q ? (m.font = font(L.family, L.size, 700), m.measureText(q[2]!).width) : 0;
			if (q && pw < inner * 0.42 && !marked(t.length - q[2]!.length)) { const nm = flow(m, [{ k: 'p', runs: part(q[1]!.length) }], { ...L, align: 'left' }, inner - pw - 24, H.seed); list.push({ h: nm.h + 3, draw: (c, y, r) => { paintFlow(c, nm, M + pad, y, L); const e = nm.lines[nm.lines.length - 1]!, z = e.items[e.items.length - 1], x0 = M + pad + (z ? z.x + z.w : 0) + 8, base = y + e.y + L.lead! * 0.5 + L.size * 0.33; c.fillStyle = rgba(I, 0.55); for (let x = x0; x < M + W - pad - pw - 8; x += 7) { c.beginPath(); c.arc(x, base - 2 + between(r, -0.6, 0.6), 0.95, 0, 6.29); c.fill(); } line(c, q[2]!, M + W - pad, base, L.family, L.size, '#f2cf7a', { align: 'right', weight: 700 }); } }); }
			else { const fl = flow(m, [b], b.k === 'li' ? { ...L, align: 'left' } : L, inner, H.seed), pre = b.k === 'h' && list.length ? 16 : b.k === 'p' && list.length ? 8 : 0; list.push({ h: fl.h + pre + 4, draw: (c, y) => paintFlow(c, fl, M + pad, y + pre, L) }); }
		}
		const tb = T.size + T.extra, top = 52 + tb + (under ? 32 + U.extra : 8) + 22, bh = list.reduce((a, q) => a + q.h, 0), h = Math.max(360, top + bh + (foot ? 86 + ft.extra : 58)); let at = M + top;
		return { w: W + M * 2, h: h + M * 2, cuts: list.map((q) => (at += q.h)), paint: (c, k) => {
			const r = rng(H.seed), cx = M + W / 2, F = 24, s = box(M + F - 2, M + F - 2, W - F * 2 + 4, h - F * 2 + 4);
			frame(c, M, M, W, h, F, H.seed);
			sheet(c, s, M + F - 2, M + F - 2, W - F * 2 + 4, h - F * 2 + 4, H.seed, { base: '#262b29', dark: '#0b0e0d', light: '#7d8a84', mottle: 0.8, grain: 0.55, fibres: 0, shadow: 0, vignette: 0.5, wave: 0.35, tooth: 1.3, thick: 0 });
			// What was wiped off last night.
			c.save(); c.clip(s); for (let i = 0; i < 16; i++) { const x = M + r() * W, y = M + r() * h, a = between(r, -0.35, 0.35), l = between(r, 60, 190), z = between(r, 14, 44); c.save(); c.translate(x, y); c.rotate(a); const g = c.createLinearGradient(0, -z / 2, 0, z / 2); g.addColorStop(0, 'rgba(226,232,226,0)'); g.addColorStop(0.5, `rgba(226,232,226,${between(r, 0.02, 0.075)})`); g.addColorStop(1, 'rgba(226,232,226,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, l, z / 2, 0, 0, 6.29); c.fill(); c.restore(); } c.restore();
			chalk(c, M + F, M + F, W - F * 2, h - F * 2, H.seed, (g) => {
				put(g, T, cx, M + 46 + T.size * 0.78, I, { align: 'center' }); if (under) put(g, U, cx, M + 46 + tb + 18, rgba(I, 0.9), { align: 'center' });
				flourish(g, M + pad + 20, M + top - 14, inner - 40, '#f2cf7a', 1.6); let y = M + top; for (const q of list) { q.draw(g, y, r); y += q.h; }
				if (foot) put(g, ft, cx, M + h - 46, rgba(I, 0.85), { align: 'center', up: true });
			});
			settle(); sunk(c, M + F - 2, M + F - 2, W - F * 2 + 4, h - F * 2 + 4, 10, 0.75);
		} };
	},
};
const contract: Style = {
	id: 'contract', name: 'Contract', free: false, about: 'Numbered terms, a line for each party to sign, and a thumbprint in blood.',
	fields: [['title', 'the top line'], ['sign', 'who signs, split by commas; add * after a name already signed'], ['thumb', 'yes for a bloody thumbprint', 'yes'], ['seal', 'an emblem, or one or two letters', 'emblem'], ['wax', 'black, red, blue, green, gold, purple or white', ['black', 'red', 'blue', 'green', 'gold', 'purple', 'white']]],
	sample: { fields: { title: 'Articles of Bargain', sign: 'Mr. Vane*, The Undersigned', thumb: 'yes', seal: 'eye' }, body: 'Between **Mr. Vane**, hereafter the Lender, and the Undersigned, hereafter the Borrower:\n\n1. The Borrower shall have seven years of good fortune.\n2. The Lender shall have the eighth.\n3. No bridge, church or running water shall excuse the Borrower from Article 2.' },
	make(H, m) {
		const W = 560, pad = 66, I = '#2a1d12', L = look(H, { family: 'HM Fell', size: 18.5, lead: 26, color: I, align: 'left' }), fl = flow(m, body(H), L, W - pad * 2, H.seed), title = f(H, 'title', 'Contract'), T = rows(m, title, 'HM Pirata', W - pad * 2, 52, { floor: 0.6, lead: 0.95 }), cw = (W - pad * 2 - 34) / 2, tb = T.size * 0.62 + T.extra;
		const who = f(H, 'sign').split(',').map((s) => s.trim()).filter(Boolean).map((s) => { const t = s.replace(/\*$/, '').trim(); return { done: s.endsWith('*'), N: rows(m, t, 'HM Fell', cw, 14.5, { floor: 0.85, italic: true }), S: rows(m, t, 'HM Sign', cw - 24, 50, { floor: 0.5, lead: 0.7 }), y: 0 }; });
		const top = pad + T.size + T.extra + 34, y2 = top + fl.h + 62, seal = f(H, 'seal', 'no'); let at = y2; const rowsAt: number[] = [];
		for (let i = 0; i < who.length; i += 2) { const pair = who.slice(i, i + 2); rowsAt.push(M + at - 52); at += Math.max(...pair.map((q) => (q.done ? q.S.extra : 0))); for (const q of pair) q.y = at; at += 76 + Math.max(...pair.map((q) => q.N.extra)); }
		const h = Math.max(520, at + 70);
		return { w: W + M * 2, h: h + M * 2, cuts: [...gaps({ top: M + top, f: fl }), ...rowsAt], paint: (c) => {
			const r = rng(H.seed), p = path(edge(W, h, r, { amp: 3, fine: 1.2, bites: 2, bite: 6 }), M, M);
			sheet(c, p, M, M, W, h, H.seed, { base: '#e9dab4', dark: '#87602c', light: '#fff6de', folds: { h: [1 / 3, 2 / 3], a: 0.8 }, spots: 6, edgeDark: 0.4 });
			put(c, T, M + W / 2, M + pad + T.size * 0.62, I, { align: 'center' }); flourish(c, M + pad, M + pad + tb + 24, W - pad * 2, I, 1.2); paintFlow(c, fl, M + pad, M + top, L);
			let last: Pt = [M + W - pad - cw / 2, M + y2];
			who.forEach((n, i) => { const x = M + pad + (i % 2) * (cw + 34), y = M + n.y; c.fillStyle = rgba(I, 0.8); c.fillRect(x, y, cw, 0.9); put(c, n.N, x + 2, y + 17, I); if (n.done) put(c, n.S, x + 12, y - 5, '#1f1a2b', { up: true }); else last = [x + cw * 0.5, y - 14]; });
			if (has(f(H, 'thumb', 'no'))) thumb(c, last[0], last[1], 21, r); if (has(seal)) wax(c, M + pad + 34, M + h - 62, 31, waxOf(H, 'black'), seal, r);
		} };
	},
};
function thumb(c: Ctx, x: number, y: number, R: number, r: Rng) {
	c.save(); c.translate(x, y); c.rotate(0.28); c.globalCompositeOperation = 'multiply'; blob(c, 0, 0, R, r, 0.05); c.save(); c.scale(1, 1.35); c.fillStyle = 'rgba(126,16,14,0.42)'; c.fill(); c.clip(); c.strokeStyle = 'rgba(112,10,10,0.86)'; c.lineWidth = 1.5;
	for (let i = 1; i < 14; i++) { const q = i * 2.15; c.beginPath(); for (let a = 0; a <= 40; a++) { const t = (a / 40) * 6.283, w = 1 + 0.07 * Math.sin(t * 3 + i * 0.4) + 0.05 * Math.sin(t * 5 + i); const px = Math.cos(t) * q * w * 0.86, py = Math.sin(t) * q * w - 2 + i * 0.22; if (a && r() > 0.07) c.lineTo(px, py); else c.moveTo(px, py); } c.stroke(); } c.restore(); c.restore();
}

const ransom: Style = {
	id: 'ransom', name: 'Ransom note', free: false, about: 'Letters cut out of old papers and glued down one by one.',
	fields: [['paper', 'white or brown', ['white', 'brown']]],
	sample: { fields: {}, body: 'We have the prince.\n\nLeave the crown at the old well by midnight or you get him back in pieces' },
	make(H, m) {
		const W = 540, pad = 38, inner = W - pad * 2, r0 = rng(H.seed + 'cut'), base = 33 * zoom(H);
		const FACES = ['HM Fat', 'HM Gothic', 'HM Rye', 'HM Headline', 'HM Type', 'HM News', 'HM Marker', 'HM Sancreek', 'HM Black', 'HM Cinzel', 'HM Orbitron'], INKS: [string, string][] = [['#f4efdf', '#1d1a17'], ['#1d1a17', '#f4efdf'], ['#b3261e', '#fff4e0'], ['#f2d15c', '#1d1a17'], ['#e9e2d0', '#a3231b'], ['#2f5a8a', '#f6f1e2'], ['#d8d2c2', '#26221e'], ['#3e6b4a', '#f8f3e0']];
		type Cut = { t: string; x: number; y: number; w: number; h: number; s: number; font: string; ink: [string, string]; rot: number }; const cuts: Cut[] = []; let x = 0, y = 0; const lead = base * 1.62;
		for (const para of body(H)) {
			for (const word of barred(para.runs).split(/\s+/).filter(Boolean)) {
				const w: Cut[] = []; let ww = 0; for (const ch of letters(word)) { const face = pick(r0, FACES), s = base * between(r0, 0.82, 1.2), t = r0() < 0.62 ? up(ch) : ch.toLowerCase(), ft = font(face, s, face === 'HM Headline' || face === 'HM News' || face === 'HM Black' || face === 'HM Cinzel' || face === 'HM Orbitron' ? 700 : 400); m.font = ft; const q = Math.max(s * 0.34, m.measureText(t).width) + s * 0.26; w.push({ t, x: ww, y: 0, w: q, h: s * 1.2, s, font: ft, ink: pick(r0, INKS), rot: between(r0, -0.11, 0.11) }); ww += q + between(r0, -1, 1.6); }
				if (x && x + ww > inner) { x = 0; y += lead; } let back = 0; for (const q of w) { if (q.x - back + q.w > inner) { back = q.x; y += lead; } cuts.push({ ...q, x: x + q.x - back, y: y + between(r0, -3, 3) }); } x += ww - back + base * 0.46;
			} x = 0; y += lead * 1.32;
		}
		const h = Math.max(240, y - lead * 0.32 + pad * 2 + 4), brown = f(H, 'paper', 'white').toLowerCase().startsWith('b'), low = [...new Set(cuts.map((q) => Math.round(q.y / 8)))].map((q) => M + pad + q * 8 - 4);
		return { w: W + M * 2, h: h + M * 2, cuts: low, paint: (c, k) => {
			const r = rng(H.seed), p = path(edge(W, h, r, { amp: 1.4, fine: 0.6 }), M, M); sheet(c, p, M, M, W, h, H.seed, brown ? { base: '#c3a473', dark: '#6d4c24', light: '#ead2a4', crumple: 0.7, folds: { v: [0.5], h: [0.5] } } : { base: '#efece2', dark: '#8b8472', light: '#ffffff', mottle: 0.6, crumple: 0.7, folds: { v: [0.5], h: [0.5] } });
			for (const q of cuts) { c.save(); c.translate(M + pad + q.x + q.w / 2, M + pad + q.y + lead / 2); c.rotate(q.rot); c.shadowColor = 'rgba(0,0,0,0.42)'; c.shadowBlur = 2.6 * k; c.shadowOffsetX = 0.7 * k; c.shadowOffsetY = 1.3 * k; const a = q.w / 2, b = q.h / 2, j = () => between(r, -1.7, 1.7); c.fillStyle = q.ink[0]; c.beginPath(); c.moveTo(-a + j(), -b + j()); c.lineTo(a + j(), -b + j()); c.lineTo(a + j(), b + j()); c.lineTo(-a + j(), b + j()); c.closePath(); c.fill(); c.shadowColor = 'transparent'; c.fillStyle = q.ink[1]; c.font = q.font; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(q.t, 0, q.s * 0.34); c.restore(); }
		} };
	},
};

const stone: Style = {
	id: 'stone', name: 'Carved stone', free: false, about: 'Words cut into a cracked slab. Runes suit it, and players can work them out.',
	fields: [['title', 'cut larger, above the rest'], ['emblem', 'an emblem at the top, or one or two letters', 'emblem'], ['moss', 'yes for a green edge', 'yes']],
	sample: { fields: { emblem: 'moon', script: 'runes', moss: 'yes' }, body: 'Three keys for the king asleep\n\nTwo he gave and one he keeps' },
	make(H, m) {
		const W = 520, pad = 62, L = look(H, { family: 'HM Cinzel', size: 25, lead: 38, color: '#33322f', weight: 700, align: 'center', hAlign: 'center' }), title = f(H, 'title'), em = f(H, 'emblem', 'no'); if (L.family === 'HM Runic') L.weight = 400;
		const fl = flow(m, body(H), L, W - pad * 2, H.seed), T = rows(m, up(title), 'HM Cinzel', W - pad * 2, 40, { floor: 0.6, weight: 700, lead: 1.15 }), top = pad + (has(em) ? 78 : 0) + (title ? T.size + T.extra + 22 : 0), h = Math.max(300, top + fl.h + pad);
		return { w: W + M * 2, h: h + M * 2, cuts: gaps({ top: M + top, f: fl }), paint: (c) => {
			const p = path(edge(W, h, rng(H.seed), { amp: 7, fine: 2.2, bites: 9, bite: 17 }), M, M);
			slab(c, p, M, M, W, h, H.seed, { base: '#98958c', dark: '#3f3c36', light: '#cfccc0', moss: has(f(H, 'moss', 'no')) }, (g) => {
				if (has(em)) emblem(g, em, M + W / 2, M + pad + 24, 31, '#000', 'HM Cinzel');
				if (title) put(g, T, M + W / 2, M + top - 20, '#000', { align: 'center', up: true });
				paintFlow(g, { ...fl, lines: fl.lines.map((l) => ({ ...l, items: l.items.map((i) => ({ ...i, color: '#000' })) })) }, M + pad, M + top, { ...L, color: '#000' });
			});
		} };
	},
};

const card: Style = {
	id: 'card', name: 'Item card', free: false, about: 'A poker-size card for an item, a spell or a person. Prints at 2.5 by 3.5 inches.',
	fields: [['name', 'the big line'], ['kind', 'the line under the picture'], ['image', 'a picture in your vault', 'picture'], ['emblem', 'drawn when there is no picture; an emblem, or one or two letters', 'emblem'], ['cost', 'in the corner'], ['colour', 'blue, red, green, violet, gold or black', ['blue', 'red', 'green', 'violet', 'gold', 'black']]],
	sample: { fields: { name: 'Lantern of the Drowned', kind: 'Wondrous item, rare', emblem: 'flame', cost: '350 gp', colour: 'blue' }, body: 'Burns under water without fuel.\n\nWhile it is lit, **the drowned can see you** and may be spoken with. They are not obliged to be polite.' },
	make(H, m) {
		// Drawn at one and a half times the size and scaled back, so the type can be small and still sharp.
		const W = 240, h = 336, col = tint(H, { red: '#7d211d', blue: '#23436f', green: '#2a5a3e', violet: '#4f2f6d', gold: '#8a6420', black: '#2b2a2d' }, 'blue'), pad = 19;
		const name = f(H, 'name', f(H, 'title', 'Item')), kind = f(H, 'kind'), cost = f(H, 'cost'), iw = W - pad * 2, N = rows(m, name, 'HM Cinzel', iw - 6, 17, { floor: 0.65, weight: 700 }), K = rows(m, kind, 'HM Crimson', iw, 12, { floor: 0.85, italic: true }), C = rows(m, cost, 'HM Cinzel', iw - 8, 10.5, { floor: 0.75, weight: 700 });
		const y0 = 46 + N.extra, below = kind ? 22 + K.extra : 8, foot = cost ? 38 + C.extra : 30, room = (q: number) => h - y0 - q - (q || kind ? below : 0) - foot; let picH = 112;
		let L = look(H, { family: 'HM Crimson', size: 12.4, lead: 15, color: '#2a2119', para: 5, sigFamily: 'HM Crimson', sigSize: 12, hFamily: 'HM Cinzel', hSize: 12.5 }), fl = flow(m, body(H), L, iw - 8, H.seed);
		// Too much text: smaller type first, then a smaller picture, then type as small as print allows, then no picture.
		const type = (low: number) => { while (fl.h > room(picH) && L.size > low) { const s = 0.96; L = { ...L, size: L.size * s, lead: L.lead! * s, para: L.para! * s, hSize: L.hSize! * s, sigSize: L.sigSize! * s }; fl = flow(m, body(H), L, iw - 8, H.seed); } };
		type(10.2); while (fl.h > room(picH) && picH > 64) picH -= 8; type(8); if (fl.h > room(picH)) picH = 0;
		const full = fl.lines.length, y1 = y0 + picH + (picH || kind ? below : 0); fl.lines = fl.lines.filter((l) => l.y + l.h <= room(picH) + 1); const lost = full - fl.lines.length;
		return { w: W + M * 2, h: h + M * 2, ...(lost ? { note: `This is too much text for one card: the last ${lost === 1 ? 'line is' : `${lost} lines are`} cut off.` } : {}), paint: (c, k) => {
			const p = box(M, M, W, h, 11), q = box(M + 9, M + 9, W - 18, h - 18, 6), leaf = (id: string, g: (g: Ctx) => void, tone?: string) => foil(c, M, M, W, h, H.seed + id, g, tone);
			sheet(c, p, M, M, W, h, H.seed, { base: col, dark: '#000000', light: '#ffffff', mottle: 0.35, grain: 0.6, fibres: 0, shadow: 6, vignette: 0.7, wave: 0.25, tooth: 0.55, thick: 1.5 });
			c.save(); c.clip(p); c.strokeStyle = 'rgba(255,255,255,0.075)'; c.lineWidth = 0.6; for (let i = -h; i < W + h; i += 5) { c.beginPath(); c.moveTo(M + i, M); c.lineTo(M + i + h, M + h); c.moveTo(M + i + h, M); c.lineTo(M + i, M + h); c.stroke(); } c.restore();
			sheet(c, q, M + 9, M + 9, W - 18, h - 18, H.seed + 'q', { base: '#f0e6cd', dark: '#a08250', light: '#fffcef', mottle: 0.6, shadow: 0, grain: 0.5, fibres: 0.6, vignette: 0.6, wave: 0.25, tooth: 0.7, thick: 0 }); settle();
			leaf('e', (g) => { g.lineWidth = 2; g.stroke(box(9, 9, W - 18, h - 18, 6)); });
			put(c, N, M + W / 2, M + 34, '#2a2119', { align: 'center' }); const x = M + pad, y = M + y0;
			if (!picH) { /* no room for one */ } else if (H.pic) { c.save(); c.beginPath(); c.rect(x, y, iw, picH); c.clip(); const s = Math.max(iw / H.pic.width, picH / H.pic.height); c.imageSmoothingQuality = 'high'; c.drawImage(H.pic, x + (iw - H.pic.width * s) / 2, y + (picH - H.pic.height * s) * 0.35, H.pic.width * s, H.pic.height * s); c.restore(); }
			else { const g = c.createRadialGradient(x + iw / 2, y + picH / 2, 6, x + iw / 2, y + picH / 2, iw * 0.62); g.addColorStop(0, mix(col, '#ffffff', 0.42)); g.addColorStop(1, mix(col, '#000000', 0.42)); c.fillStyle = g; c.fillRect(x, y, iw, picH); c.save(); c.beginPath(); c.rect(x, y, iw, picH); c.clip(); c.strokeStyle = 'rgba(255,255,255,0.09)'; c.lineWidth = 2; for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.283; c.beginPath(); c.moveTo(x + iw / 2 + Math.cos(a) * 44, y + picH / 2 + Math.sin(a) * 44); c.lineTo(x + iw / 2 + Math.cos(a) * 180, y + picH / 2 + Math.sin(a) * 180); c.stroke(); } c.restore(); const em = f(H, 'emblem', name[0] ?? 'star'); if (has(em)) medal(c, em, x + iw / 2, y + picH / 2, Math.min(38, picH * 0.38), H.seed); }
			if (picH) { sunk(c, x, y, iw, picH, 5, 0.6); leaf('p', (g) => { g.lineWidth = 2.2; g.strokeRect(pad, y0, iw, picH); }); } if (kind) put(c, K, M + W / 2, M + y0 + picH + (picH ? 15 : 8), mix(col, '#000000', 0.15), { align: 'center' });
			paintFlow(c, fl, x + 4, M + y1, L); if (cost) put(c, C, M + W - pad - 2, M + h - 17, mix(col, '#000000', 0.1), { align: 'right', up: true });
		} };
	},
};

const playbill: Style = {
	id: 'playbill', name: 'Playbill', free: false, about: 'A Victorian bill: every line you write is set in a different type to fill the width.',
	fields: [['title', 'the top line'], ['colour', 'red, blue or black, for the loudest lines', ['red', 'blue', 'black']]],
	sample: { fields: { title: 'One Night Only' }, body: 'at the Orpheum Theatre\nTHE GREAT ZANDER\nmaster of the unseen world\nwill saw a living volunteer\nIN HALF\nand for the first time\nput them back together\nDoors at seven\nSixpence' },
	make(H, m) {
		const W = 440, pad = 36, inner = W - pad * 2, acc = tint(H, { red: '#96231c', blue: '#22416e', black: '#241d17' }, 'red');
		const BIG = ['HM Rye', 'HM Fat', 'HM Sancreek', 'HM Gothic', 'HM Headline'], SMALL = ['HM Fell', 'HM News', 'HM Fell SC', 'HM Type'], title = f(H, 'title'), z = zoom(H), list = (title ? [up(title)] : []).concat(body(H).flatMap((b) => (b.k === 'hr' ? ['---'] : barred(b.runs).split('\n'))).map((s) => s.trim()).filter(Boolean));
		let big = 0, sm = 0, y = pad + 14; const set = list.map((t, i) => {
			if (t === '---') { const o = { y: y + 8, R: null, col: '' }; y += 22; return o; }
			const loud = t === up(t) && /[A-Z]/.test(t) || t.length <= 12, face = loud ? BIG[big++ % BIG.length]! : SMALL[sm++ % SMALL.length]!, wt = face === 'HM Headline' ? 700 : 400, top = (loud ? 92 : 27) * z, R = rows(m, t, face, (loud ? inner : inner * 0.9) * Math.min(1, 0.5 + z / 2), top, { floor: (loud ? 26 : 17) * z / top, weight: wt, lead: loud ? 1.04 : 1.2 }), s = R.size; y += s * (loud ? 1.02 : 1.3); const o = { y: y - s * (loud ? 0.2 : 0.34), R, col: loud && i % 3 !== 0 ? acc : '#241d17' }; y += R.extra + (loud ? 9 : 3); return o;
		});
		const h = Math.max(360, y + pad + 4);
		return { w: W + M * 2, h: h + M * 2, cuts: set.map((q) => M + q.y - (q.R ? q.R.size * 0.95 : 8)).slice(1), paint: (c) => {
			const r = rng(H.seed), p = path(edge(W, h, r, { amp: 2, fine: 1, bites: 4, bite: 8 }), M, M); sheet(c, p, M, M, W, h, H.seed, { base: '#eadcb9', dark: '#93703c', light: '#fff9e6', spots: 8, crumple: 0.25, folds: { h: [0.5], v: [0.5], a: 0.7 } });
			c.save(); c.globalCompositeOperation = 'multiply'; c.strokeStyle = '#241d17'; c.lineWidth = 3; c.strokeRect(M + 14, M + 14, W - 28, h - 28); c.lineWidth = 0.9; c.strokeRect(M + 19, M + 19, W - 38, h - 38);
			for (const q of set) { if (q.R) put(c, q.R, M + W / 2, M + q.y, q.col, { align: 'center' }); else flourish(c, M + pad + 50, M + q.y, inner - 100, '#241d17', 1.3); } c.restore();
		} };
	},
};

const datapad: Style = {
	id: 'datapad', name: 'Datapad', free: false, about: 'A lit slate from a brighter future, with a header, a status and a bar code.',
	fields: [['title', 'the header'], ['from', 'the sender'], ['status', 'the tag at the top right'], ['image', 'a picture in your vault', 'picture'], ['colour', 'cyan, orange, violet, green or red', ['cyan', 'orange', 'violet', 'green', 'red']]],
	sample: { fields: { title: 'Cargo Manifest', from: 'Port Authority, Ring 4', status: 'FLAGGED', colour: 'orange' }, body: '- Water filters, 40 crates\n- Seed stock, 12 crates\n- Item 3: **||declared as furniture||**\n\nCustoms officer notes that the furniture is warm and asks that it be moved away from her desk.' },
	make(H, m) {
		const W = 540, pad = 38, col = tint(H, { cyan: '#4fe3f5', orange: '#ffa244', violet: '#b98bff', green: '#6df0a0', red: '#ff6b6b' }, 'cyan'), pale = mix(col, '#ffffff', 0.78);
		const L = look(H, { family: 'HM Mono', size: 17.5, lead: 25, color: pale, bullet: '\u25b8', hFamily: 'HM Orbitron', hSize: 17, hColor: col, sigFamily: 'HM Mono', sigSize: 17, bar: rgba(col, 0.75) }), from = f(H, 'from'), st = up(f(H, 'status')), iw = H.pic ? 132 : 0, tag = fit(m, st, 'HM Orbitron', 170, 11, 4, 700), sw = st ? (m.font = font('HM Orbitron', tag, 700), m.measureText(st).width + 22) : 0;
		const T = rows(m, up(f(H, 'title', 'Message')), 'HM Orbitron', W - pad * 2 - sw - 14, 23, { floor: 0.65, weight: 700 }), F = rows(m, 'FROM: ' + from, 'HM Mono', W - pad * 2, 15, { floor: 0.85, lead: 1.2 }), e = T.extra;
		const fl = flow(m, body(H), L, W - pad * 2 - (iw ? iw + 20 : 0), H.seed), top = (from ? 122 + F.extra : 98) + e, h = Math.max(300, top + Math.max(fl.h, iw * 1.2) + 78);
		return { w: W + M * 2, h: h + M * 2, cuts: gaps({ top: M + top, f: fl }).filter((q) => q.y > M + top + iw * 1.2 + 8), paint: (c, k) => {
			const r = rng(H.seed), B = 14, X = M + B, Y = M + B, sW = W - B * 2, sH = h - B * 2, s = box(X, Y, sW, sH, 11);
			shell(c, M, M, W, h, 22, { x: X, y: Y, w: sW, h: sH, rad: 11 }, H.seed, { base: '#59616b', round: 5, brushed: true, worn: 0.22 });
			c.save(); c.clip(s); const b = c.createLinearGradient(0, M, 0, M + h); b.addColorStop(0, mix(col, '#050a10', 0.84)); b.addColorStop(1, '#070b11'); c.fillStyle = b; c.fillRect(M, M, W, h);
			c.strokeStyle = rgba(col, 0.07); c.lineWidth = 0.7; for (let x = M; x < M + W; x += 18) { c.beginPath(); c.moveTo(x, M); c.lineTo(x, M + h); c.stroke(); } for (let y = M; y < M + h; y += 18) { c.beginPath(); c.moveTo(M, y); c.lineTo(M + W, y); c.stroke(); } c.restore();
			c.save(); c.shadowColor = rgba(col, 0.7); c.shadowBlur = 5 * k;
			put(c, T, M + pad, M + 62, col); if (st) { c.fillStyle = col; c.fill(box(M + W - pad - sw, M + 44, sw, 21, 4)); c.shadowColor = 'transparent'; line(c, st, M + W - pad - sw / 2, M + 54.5 + tag * 0.36, 'HM Orbitron', tag, '#0a0f15', { align: 'center', weight: 700 }); c.shadowColor = rgba(col, 0.7); }
			c.fillStyle = col; c.fillRect(M + pad, M + 76 + e, W - pad * 2, 1.6); c.fillRect(M + pad, M + 74 + e, 58, 5.4); if (from) put(c, F, M + pad, M + 102 + e, rgba(col, 0.85)); c.restore();
			paintFlow(c, fl, M + pad, M + top, L); if (H.pic) { const x = M + W - pad - iw, y = M + top + 4, ih = iw * 1.2; c.drawImage(duotone(H.pic, iw, ih, Math.min(3, k), '#06101a', pale), x, y, iw, ih); c.strokeStyle = col; c.lineWidth = 1.2; c.strokeRect(x - 4, y - 4, iw + 8, ih + 8); }
			c.fillStyle = rgba(col, 0.8); let x = M + pad; const by = M + h - 48; while (x < M + pad + 150) { const w = pick(r, [1, 1, 2, 3]); c.fillRect(x, by, w, 18); x += w + pick(r, [1.4, 2, 3]); } line(c, String(Math.floor(r() * 9e7) + 1e7), M + W - pad, by + 14, 'HM Mono', 13, rgba(col, 0.75), { align: 'right', track: 0.12 });
			sunk(c, X, Y, sW, sH, 6, 0.9, 11); glass(c, X, Y, sW, sH, 11, H.seed, 0.7); spill(c, X, Y, sW, sH, 11, col, 9, 0.45);
		} };
	},
};

export const STYLES: Style[] = [letter, notice, scrap, journal, terminal, wanted, map, news, scroll, book, potion, phone, photo, dossier, record, postcard, badge, plaque, decree, card, stone, menu, contract, telegram, ransom, tome, playbill, datapad];
export const styleOf = (id: string): Style | undefined => { const q = id.toLowerCase().trim(); return STYLES.find((s) => s.id === q || s.name.toLowerCase() === q); };

/** Lays a handout out. Call `paint` on the result to draw it. */
export function layout(H: Handout): Page { const s = styleOf(H.style) ?? letter, m = newCanvas(8, 8).getContext('2d')!; return s.make({ ...H, body: hide(H.body), fields: shown(H.fields) }, m); }

/** More than this is a book. It would freeze the app, and nobody would read it at the table. */
const MOST = 12000;

export interface DrawOpt { mark?: string; flat?: boolean }
/** Machines that only have straight quotes. */
const TYPED = new Set(['terminal', 'telegram', 'dossier', 'datapad', 'phone']);
/** On those a backslash and an underscore with no letter beside it are drawn as typed, for pictures made of signs. */
const asTyped = (s: string) => s.replace(/\\(?![*~=]|\|\||_+[\p{L}\p{N}])/gu, '\\\\').replace(/[\p{L}\p{N}_]*_[\p{L}\p{N}_]*/gu, (q) => (/^_+$/.test(q) ? '\\_'.repeat(q.length) : q));

/** A phone will not make a canvas with more dots than this. */
const DOTS = 16e6;
export interface Drawn { canvas: HTMLCanvasElement; k: number; w: number; h: number; cuts: Cut[]; note?: string }

/** A handout that has been laid out: how big it gets, and the drawing itself, which takes longer. */
export interface Plan { w: number; h: number; draw: (k: number) => Drawn }
/** `flat` leaves out the shadow and the room round it, for paper. `mark` is written across it. */
export function plan(H: Handout, o: DrawOpt = {}): Plan {
	const over = H.body.length > MOST, cut = o.flat ? M : 0, flatly = <T>(go: () => T): T => { setFlat(!!o.flat); try { return go(); } finally { setFlat(false); } };
	if (over) H = { ...H, body: H.body.slice(0, MOST).replace(/\S*$/, '') };
	H = TYPED.has(H.style) ? { ...H, body: asTyped(H.body) } : { ...H, body: curly(H.body), fields: Object.fromEntries(Object.entries(H.fields).map(([a, b]) => [a, curly(b)])) };
	const pg = flatly(() => layout(H)), w = pg.w - cut * 2, h = pg.h - cut * 2, note = over ? `This text is too long for one handout. Only the first ${MOST.toLocaleString('en')} letters are drawn.${pg.note ? ' ' + pg.note : ''}` : pg.note;
	return { w, h, draw: (k) => flatly(() => {
		k = Math.min(k, Math.sqrt(DOTS / (w * h)), 16000 / h);
		const cv = newCanvas(Math.ceil(w * k), Math.ceil(h * k)), c = cv.getContext('2d')!;
		c.scale(k, k); c.translate(-cut, -cut); pg.paint(c, k); settle();
		if (o.mark) {
			c.save(); c.globalCompositeOperation = 'source-atop'; c.translate(pg.w / 2, pg.h / 2); c.rotate(-0.5); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 44px sans-serif';
			const L = Math.hypot(pg.w, pg.h) / 2 + 100; let odd = 0;
			for (let y = -L; y < L; y += 120) { odd = odd ? 0 : 150; for (let x = -L; x < L; x += 300) { c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillText(o.mark, x + odd + 1.5, y + 1.5); c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillText(o.mark, x + odd, y); } }
			c.restore();
		}
		return { canvas: cv, k, w, h, cuts: (pg.cuts ?? []).map((q) => (typeof q === 'number' ? { y: q - cut, good: true } : { ...q, y: q.y - cut })).filter((q) => q.y > 0 && q.y < h), ...(note ? { note } : {}) };
	}) };
}
/** Draws a handout at `k` pixels per unit (1 = 96 dpi), or fewer when it is very long, on a clear background. */
export const render = (H: Handout, k: number, o: DrawOpt = {}): Drawn => plan(H, o).draw(k);
export const draw = (H: Handout, k: number, o: DrawOpt = {}): HTMLCanvasElement => render(H, k, o).canvas;
export { M as MARGIN };
