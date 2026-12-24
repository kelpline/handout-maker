/**
 * Pro keys are checked on this device. A key is a serial number and a signature over it; the plugin holds only
 * the public half, so nothing is sent anywhere and it works offline for good.
 */
import { MAIL } from './pro';
import { PUBLIC_KEYS } from './pubkey';

const PREFIX = 'HM1-', LENGTH = 95;
const unb64 = (s: string) => { const raw = atob(s.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); };
export const message = (serial: Uint8Array) => new TextEncoder().encode('handout-maker-pro:1:' + [...serial].map((b) => b.toString(16).padStart(2, '0')).join(''));

/** Pulls a key out of whatever was pasted: spaces, line breaks, hidden characters, long dashes or words round it do no harm. */
export function tidy(text: string): string {
	const joined = text.replace(/[\s\u00ad\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]+/g, '').replace(/[\u2010-\u2015\u2212\ufe58\ufe63\uff0d]/g, '-');
	const m = /HM1-[A-Za-z0-9_-]{91}/.exec(joined);
	return m ? m[0] : joined;
}

/** What to tell somebody whose key did not work. */
export function wrong(text: string): string {
	const key = tidy(text), at = key.indexOf(PREFIX), n = at < 0 ? 0 : (/^HM1-[A-Za-z0-9_-]*/.exec(key.slice(at)) ?? [''])[0].length;
	const why = at < 0 ? `That is not a Pro key. A key starts with ${PREFIX} and is ${LENGTH} characters long.`
		: n < LENGTH ? `That key is not complete: it has ${n} of its ${LENGTH} characters. Copy the whole key and paste it again.`
			: 'That key did not work. One of its characters may have changed on the way, so copy it once more from the place where you got it.';
	return `${why} Still stuck with a key you bought? Write to ${MAIL}.`;
}

export async function validKey(text: string, publicKeys: string[] = PUBLIC_KEYS): Promise<boolean> {
	const key = tidy(text);
	if (!key.startsWith(PREFIX)) return false;
	try {
		const raw = unb64(key.slice(PREFIX.length));
		if (raw.length !== 68) return false;
		for (const p of publicKeys) {
			const pub = await crypto.subtle.importKey('raw', unb64(p), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
			if (await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, raw.slice(4), message(raw.slice(0, 4)))) return true;
		}
	} catch { /* not a key */ }
	return false;
}
