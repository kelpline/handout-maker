/** A wooden table to lay the handouts on, for the pictures of the README and the shop page. */
import { field, hills, soften, solid } from '../src/relief';
import { between, rng } from '../src/rng';

const clamp = (v: number) => Math.max(0, Math.min(1, v));

export function table(w: number, h: number, q: number, seed: string, board = 210): HTMLCanvasElement {
	const F = field(w, h, q), r = rng(seed), noise = (...hs: [number, number, number][]) => { const N = field(w, h, q); for (const [cell, amp, long] of hs) hills(N, r, cell, amp, long); return N.a; };
	const wave = noise([70, 1, 6], [24, 0.3, 9]), pore = noise([1.6, 0.9, 34], [3.4, 0.8, 24]), streak = noise([9, 1, 30], [20, 0.8, 16]), blot = noise([130, 1, 1.7], [36, 0.45, 2]);
	const n = Math.ceil(h / board) + 1, top = -between(r, 0.2, 0.7) * board;
	const boards = Array.from({ length: n + 1 }, (_, i) => ({ y: top + i * board, tone: between(r, -0.13, 0.13), turn: between(r, 0, 9), tilt: between(r, -0.012, 0.012), knots: Array.from({ length: r() < 0.75 ? 1 : 2 }, () => ({ x: between(r, 0, w), y: top + (i + between(r, 0.25, 0.75)) * board, R: between(r, 9, 17) })) }));
	const { W, H, a } = F, dark = [44, 25, 14], light = [139, 91, 54], col = new Float32Array(a.length);
	for (let y = 0; y < H; y++) {
		const v = y / q, at = Math.min(boards.length - 1, Math.max(0, Math.floor((v - top) / board))), B = boards[at]!, near = Math.min(v - B.y, B.y + board - v), gap = near < 9 ? Math.exp(-near / 1.5) * 7 + Math.exp(-near / 5) * 1.6 : 0;
		for (let x = 0; x < W; x++) {
			const i = y * W + x, u = x / q; let along = (v - B.y) / 15 + u * B.tilt + wave[i]! * 2.3 + B.turn, ring = 0;
			for (const k of B.knots) { const dx = (u - k.x) / 2.6, dy = v - k.y, d = Math.hypot(dx, dy) / k.R; if (d > 6) continue; const pull = Math.exp(-d * 0.9); along += (dy > 0 ? 1 : -1) * pull * 2.6; ring += Math.exp(-d * d * 1.3) * 0.62 + Math.exp(-((d - 1.3) ** 2) * 9) * 0.16; }
			const late = Math.pow(0.5 + 0.5 * Math.sin(along * 6.2832), 2.2), t = clamp(0.56 + B.tone - late * 0.27 + streak[i]! * 0.34 + blot[i]! * 0.2 - Math.max(0, pore[i]! - 0.18) * 0.75 - ring);
			col[i] = t * Math.max(0.12, 1 - gap * 0.16); a[i] = -gap - late * 0.24 - Math.max(0, pore[i]! - 0.12) * 0.55 + wave[i]! * 0.9 - ring * 0.9;
		}
	}
	soften(F, 0.4);
	const c = solid(F, null, (i) => { const t = col[i]!; return [dark[0]! + (light[0]! - dark[0]!) * t, dark[1]! + (light[1]! - dark[1]!) * t, dark[2]! + (light[2]! - dark[2]!) * t]; }, { shine: 0.1, gloss: 9, glint: '#ffe2b8', fill: 0.42 });
	const g = c.getContext('2d')!, lamp = g.createRadialGradient(W * 0.36, H * 0.22, 0, W * 0.42, H * 0.4, Math.hypot(W, H) * 0.66);
	lamp.addColorStop(0, 'rgba(255,214,150,0.2)'); lamp.addColorStop(0.45, 'rgba(30,14,6,0.1)'); lamp.addColorStop(1, 'rgba(8,3,1,0.72)'); g.fillStyle = lamp; g.fillRect(0, 0, W, H);
	return c;
}
