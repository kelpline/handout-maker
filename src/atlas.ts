/** Atlas VTT is a tabletop plugin with a window for players of its own. It offers other plugins a call that shows a picture there. */
import type { App } from 'obsidian';

export interface AtlasView { showImage(image: ArrayBuffer, name: string): Promise<boolean> }

const part = (o: unknown, key: string): unknown => (typeof o === 'object' && o !== null ? (o as Record<string, unknown>)[key] : undefined);

/** Its player view, or null when it is not installed, not switched on, or too old to have one. */
export function atlasView(app: App): AtlasView | null {
	const view = part(part(part(part(app, 'plugins'), 'plugins'), 'atlas-vtt'), 'api'), players = part(view, 'playerView');
	return typeof part(players, 'showImage') === 'function' ? (players as AtlasView) : null;
}
/** What it calls out on the workspace when it comes and goes. */
export const ATLAS_EVENTS = ['atlas-vtt:api-ready', 'atlas-vtt:api-unload'] as const;
