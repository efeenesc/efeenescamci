import { VSFilterBody, type VSExtension, type VSResultBody } from '#lib/types/vs-types.js';
import { FAVORITE_THEME_IDS } from '#lib/data/favorite-themes.js';

const TTL_MS = 6 * 60 * 60 * 1000;

let cached: { at: number; extensions: VSExtension[] } | null = null;
let inflight: Promise<VSExtension[]> | null = null;

async function fetchFavorites(): Promise<VSExtension[]> {
	const filter = new VSFilterBody();
	filter.addExtensionIds(FAVORITE_THEME_IDS);
	filter.setPage(1, FAVORITE_THEME_IDS.length);
	const res = await fetch('https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', accept: 'application/json;api-version=3.0-preview.1' },
		body: JSON.stringify(filter),
		signal: AbortSignal.timeout(3000)
	});
	if (!res.ok) throw new Error(`Marketplace responded ${res.status}`);
	const body = (await res.json()) as VSResultBody;
	return body.results?.[0]?.extensions ?? [];
}

/** Favourite themes for the home page, cached in server memory. Serves stale data if a refresh fails. */
export async function getFavoriteThemes(): Promise<VSExtension[]> {
	if (cached && Date.now() - cached.at < TTL_MS) return cached.extensions;
	inflight ??= fetchFavorites()
		.then((extensions) => {
			cached = { at: Date.now(), extensions };
			return extensions;
		})
		.catch(() => cached?.extensions ?? [])
		.finally(() => {
			inflight = null;
		});
	return inflight;
}
