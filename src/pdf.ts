/** Lays handouts out on sheets at their real size and writes a small PDF. No library needed. */
/** `rank` keeps the parts of one long handout in order: they are placed as if they were all that tall. Inches. */
export interface Print { jpeg: Uint8Array; pw: number; ph: number; w: number; h: number; tight?: boolean; rank?: number }
export const PAPER = { letter: [8.5, 11], a4: [8.27, 11.69] } as const;
export type PaperName = keyof typeof PAPER;
export interface Spot { i: number; x: number; y: number; w: number; h: number; turn: boolean }

/** Packs pieces onto pages in rows, turning a piece only when it does not fit upright. Inches from the top left. */
export function pack(ps: Pick<Print, 'w' | 'h' | 'tight' | 'rank'>[], paper: PaperName, margin = 0.25): Spot[][] {
	const [W, H] = PAPER[paper], iw = W - margin * 2, ih = H - margin * 2, eps = 0.012;
	const pages: { rows: { y: number; h: number; x: number; tight: boolean }[]; spots: Spot[] }[] = [];
	const order = ps.map((p, i) => {
		let { w, h } = p, turn = false;
		if ((w > iw + eps || h > ih + eps) && h <= iw + eps && w <= ih + eps) { [w, h] = [h, w]; turn = true; }
		const s = Math.min(1, iw / w, ih / h);
		return { i, w: Math.min(iw, w * s), h: Math.min(ih, h * s), turn, tight: !!p.tight, rank: p.rank ?? h * s };
	}).sort((a, b) => Number(b.tight) - Number(a.tight) || b.rank - a.rank || a.i - b.i);
	let at = 0; // the parts of a long handout never go before the part they follow
	for (const q of order) {
		const gap = q.tight ? 0 : 0.15;
		const place = (pg: (typeof pages)[number]) => {
			for (const r of pg.rows) if (r.tight === q.tight && q.h <= r.h + eps && r.x + q.w <= iw + eps) { pg.spots.push({ i: q.i, x: margin + r.x, y: margin + r.y, w: q.w, h: q.h, turn: q.turn }); r.x += q.w + gap; return true; }
			const last = pg.rows[pg.rows.length - 1], y = last ? last.y + last.h + (last.tight && q.tight ? 0 : 0.15) : 0;
			if (last && y + q.h > ih + eps) return false; // the first piece on a page always fits: it was shrunk to
			pg.rows.push({ y, h: q.h, x: q.w + gap, tight: q.tight }); pg.spots.push({ i: q.i, x: margin, y: margin + y, w: q.w, h: q.h, turn: q.turn }); return true;
		};
		const long = ps[q.i]!.rank !== undefined; let n = pages.findIndex((pg, j) => (!long || j >= at) && place(pg));
		if (n < 0) { const pg = { rows: [], spots: [] }; n = pages.push(pg) - 1; place(pg); }
		if (long) at = n;
	}
	return pages.map((p) => p.spots);
}

export interface Cut { y: number; good?: boolean }
/**
 * Where to cut a handout that is taller than a page, so that it still prints at its real size: between lines, as
 * low on each page as it can, and between paragraphs when one ends near there. One that is only a little too tall is left whole and comes out a little smaller.
 */
export function slices(h: number, cuts: Cut[], room: number): [number, number][] {
	const out: [number, number][] = [];
	let y = 0;
	if (h > room * 1.08) while (h - y > room) {
		const from = (part: number, good: boolean) => cuts.filter((c) => c.y > y + room * part && c.y <= y + room && (c.good || !good)).pop()?.y;
		const best = from(0.75, true) ?? from(0.5, false) ?? y + room;
		out.push([y, best]); y = best;
	}
	out.push([y, h]);
	return out;
}

export function makePdf(ps: Print[], paper: PaperName, title: string, marks = true): Uint8Array {
	const [W, H] = PAPER[paper], pages = pack(ps, paper), enc = new TextEncoder(), parts: Uint8Array[] = [], at: number[] = [];
	let size = 0;
	const put = (d: string | Uint8Array) => { const b = typeof d === 'string' ? enc.encode(d) : d; parts.push(b); size += b.length; };
	const obj = (n: number, body: () => void) => { at[n] = size; put(`${n} 0 obj\n`); body(); put('\nendobj\n'); };
	const stream = (dict: string, data: Uint8Array) => { put(`<< ${dict} /Length ${data.length} >>\nstream\n`); put(data); put('\nendstream'); };
	const pt = (v: number) => (v * 72).toFixed(3), pics = [...new Map(ps.map((p) => [p.jpeg, p])).values()], pic = ps.map((p) => pics.findIndex((q) => q.jpeg === p.jpeg)), img0 = 4, page0 = img0 + pics.length;
	const utf16 = 'FEFF' + [...title].map((c) => { const u = c.codePointAt(0)!; return u > 0xffff ? '003F' : u.toString(16).toUpperCase().padStart(4, '0'); }).join('');
	put('%PDF-1.4\n%\u00e2\u00e3\n');
	obj(1, () => put('<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>'));
	obj(2, () => put(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${page0 + i * 2} 0 R`).join(' ')}] >>`));
	obj(3, () => put(`<< /Title <${utf16}> /Producer (Handout Maker) >>`));
	pics.forEach((p, i) => obj(img0 + i, () => stream(`/Type /XObject /Subtype /Image /Width ${p.pw} /Height ${p.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, p.jpeg)));
	pages.forEach((spots, i) => {
		const n = page0 + i * 2, used = [...new Set(spots.map((s) => pic[s.i]!))];
		obj(n, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pt(W)} ${pt(H)}] /Resources << /XObject << ${used.map((u) => `/I${u} ${img0 + u} 0 R`).join(' ')} >> >> /Contents ${n + 1} 0 R >>`));
		let ops = '';
		for (const s of spots) {
			const x = s.x, y = H - s.y - s.h;
			ops += s.turn ? `q 0 ${pt(s.h)} ${pt(-s.w)} 0 ${pt(x + s.w)} ${pt(y)} cm /I${pic[s.i]!} Do Q\n` : `q ${pt(s.w)} 0 0 ${pt(s.h)} ${pt(x)} ${pt(y)} cm /I${pic[s.i]!} Do Q\n`;
		}
		if (marks) {
			// Short grey cut lines in the margin, for cards packed edge to edge.
			const t = spots.filter((s) => ps[s.i]!.tight), xs = new Set<string>(), ys = new Set<string>();
			for (const s of t) { xs.add(pt(s.x)); xs.add(pt(s.x + s.w)); ys.add(pt(H - s.y)); ys.add(pt(H - s.y - s.h)); }
			if (t.length) { const top = Math.min(...t.map((s) => s.y)), left = Math.min(...t.map((s) => s.x)); ops += '0.5 G 0.4 w\n'; for (const x of xs) ops += `${x} ${pt(H - top + 0.04)} m ${x} ${pt(H - top + 0.17)} l S\n`; for (const y of ys) ops += `${pt(left - 0.04)} ${y} m ${pt(left - 0.17)} ${y} l S\n`; }
		}
		obj(n + 1, () => stream('', enc.encode(ops)));
	});
	const start = size, count = page0 + pages.length * 2;
	put(`xref\n0 ${count}\n0000000000 65535 f \n`);
	for (let i = 1; i < count; i++) put(`${String(at[i]!).padStart(10, '0')} 00000 n \n`);
	put(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${start}\n%%EOF\n`);
	const out = new Uint8Array(size);
	let o = 0;
	for (const p of parts) { out.set(p, o); o += p.length; }
	return out;
}
