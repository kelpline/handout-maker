/** Finished pieces that do not depend on the words, such as a sheet with its folds, kept so that a handout keeps up with the typing. */
import { isFlat } from './paper';
import type { Rng } from './rng';

/** Things that took a while to make, up to so many dots of four bytes each. The ones used longest ago go first. */
export class Shelf<T> {
	private had = new Map<string, { it: T; dots: number }>();
	private used = 0;
	constructor(public room: number) {}
	get(key: string): T | undefined {
		const old = this.had.get(key);
		if (old) { this.had.delete(key); this.had.set(key, old); }
		return old?.it;
	}
	put(key: string, it: T, dots: number) {
		this.used += dots - (this.had.get(key)?.dots ?? 0);
		this.had.delete(key); this.had.set(key, { it, dots });
		for (const [k, v] of this.had) { if (this.used <= this.room || k === key) break; this.had.delete(k); this.used -= v.dots; }
	}
	clear() { this.had.clear(); this.used = 0; }
}

export const PIECES = new Shelf<{ it: unknown; after: number[] }>(16e6);
/** What `make` made for the same `key` before, or a new one. Never change the result. The generators in `rs` go on from where `make` leaves them either way. `size` counts the dots of anything but a picture. */
export function keep<T extends object>(key: string, rs: readonly Rng[], make: () => T, size?: (it: T) => number): T {
	const id = `${isFlat() ? 'flat ' : ''}${key}|${rs.map((r) => r.at()).join()}`, old = PIECES.get(id);
	if (old) { rs.forEach((r, i) => r.at(old.after[i])); return old.it as T; }
	const it = make();
	PIECES.put(id, { it, after: rs.map((r) => r.at()) }, size ? size(it) : 'width' in it && 'height' in it ? Number(it.width) * Number(it.height) : 0);
	return it;
}
/** The size of a few pictures kept together. */
export const dots = (list: readonly HTMLCanvasElement[]) => list.reduce((a, b) => a + b.width * b.height, 0);

let count = 0;
const ids = new WeakMap<object, number>();
/** A number that stands for a picture or another object in a key. */
export function idOf(o: object): number { let n = ids.get(o); if (!n) { n = ++count; ids.set(o, n); } return n; }
/** A number that stands for the values in a grid, or for the dots of a picture. */
export function printOf(a: Float32Array | Uint8ClampedArray): number {
	const v = new Uint32Array(a.buffer, a.byteOffset, a.byteLength >> 2); let h = v.length;
	for (let i = 0; i < v.length; i++) { h = Math.imul(h ^ v[i]!, 0x9e3779b1); h ^= h >>> 15; }
	return h >>> 0;
}
