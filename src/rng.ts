/** A small seeded random generator, so the same handout always looks the same. */
export interface Rng {
	(): number;
	/** Where it is, as one number. With `to`, it goes there. */
	at(to?: number): number;
}

export function hash(s: string): number {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}

export function rng(seed: string | number): Rng {
	let a = (typeof seed === 'number' ? seed : hash(seed)) >>> 0;
	const next = () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	return Object.assign(next, { at: (to?: number) => { if (to !== undefined) a = to; return a; } });
}

export const between = (r: Rng, a: number, b: number) => a + (b - a) * r();
export const pick = <T>(r: Rng, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(r() * list.length))] as T;
