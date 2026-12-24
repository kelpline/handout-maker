import { FONTS } from './fontdata';
import { setHome } from './paper';

let ready: Promise<void> | null = null;
/** Loads the bundled fonts once. They sit inside the plugin, so nothing is fetched. */
export function loadFonts(doc: Document): Promise<void> {
	setHome(doc);
	ready ??= Promise.all(FONTS.map(async ([family, weight, data]) => {
		const raw = atob(data), bytes = new Uint8Array(raw.length);
		for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
		const face = new FontFace(family, bytes, { weight });
		doc.fonts.add(await face.load());
	})).then(() => undefined);
	return ready;
}
export function dropFonts(doc: Document) {
	const ours = new Set(FONTS.map((f) => f[0]));
	for (const f of [...doc.fonts]) if (ours.has(f.family.replace(/["']/g, ''))) doc.fonts.delete(f);
	ready = null;
}
