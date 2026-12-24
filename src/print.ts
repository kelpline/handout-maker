/** Turns handouts into pages to print. Shared by the plugin and the web page. */
import { newCanvas } from './paper';
import { PAPER, makePdf, slices, type PaperName, type Print } from './pdf';
import { render, styleOf, type Handout } from './styles';

export function blob(c: HTMLCanvasElement, type: string, q?: number): Promise<Blob> {
	return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The picture could not be made.'))), type, q));
}

/** One PDF of them all, at `k` dots per unit. `long` counts the handouts that had to be cut over several pages, `less` those made a little smaller to fit on one. */
export async function printable(list: Handout[], k: number, paper: PaperName, title: string): Promise<{ pdf: Uint8Array; long: number; less: number }> {
	const ps: Print[] = [], room = (PAPER[paper][1] - 0.5) * 96;
	const made = new Map<Handout, Print[]>(); // nine of the same card are drawn once
	let long = 0, less = 0;
	for (const H of list) {
		const again = made.get(H);
		if (again) { ps.push(...again); if (again.length > 1) long++; else if (again[0]!.h * 96 > room) less++; continue; }
		const from = ps.length;
		const d = render(H, k, { flat: true }), parts = slices(d.h, d.cuts, room);
		if (parts.length > 1) long++; else if (d.h > room + 1) less++;
		for (const [a, b] of parts) {
			const c = newCanvas(d.canvas.width, Math.round((b - a) * d.k)), g = c.getContext('2d');
			if (!g) throw new Error('The page could not be drawn.');
			g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(d.canvas, 0, -Math.round(a * d.k));
			ps.push({
				jpeg: new Uint8Array(await (await blob(c, 'image/jpeg', 0.93)).arrayBuffer()), pw: c.width, ph: c.height, w: c.width / d.k / 96, h: c.height / d.k / 96,
				tight: styleOf(H.style)?.id === 'card', ...(parts.length > 1 ? { rank: room / 96 } : {}),
			});
		}
		made.set(H, ps.slice(from));
	}
	return { pdf: makePdf(ps, paper, title), long, less };
}
/** What to tell the person who pressed Print. */
export function advice(long: number, less: number, n: number): string {
	const who = (k: number) => (n > 1 ? `${k} of them ${k > 1 ? 'are' : 'is'}` : 'It is');
	return (long ? `${who(long)} longer than a page, so ${long > 1 ? 'they go' : 'it goes'} over several, cut between lines. ` : '') + (less ? `${who(less)} slightly longer than a page, and ${less > 1 ? 'were' : 'was'} made a little smaller to fit. ` : '') + 'Print at 100% to keep the real size.';
}
