import { PUBLIC_API_URL } from '$app/env/public';
import { mapToReadableDate } from '#lib/services/backend.js';

const TTL_MS = 60 * 1000;

let cached: { at: number; briefs: BlogRoute[] } | null = null;
let inflight: Promise<BlogRoute[] | null> | null = null;

/** Latest posts for the home page, cached briefly in server memory. Serves stale data if a refresh fails. */
export async function getLatestBriefs(): Promise<BlogRoute[] | null> {
	if (cached && Date.now() - cached.at < TTL_MS) return cached.briefs;
	inflight ??= fetch(`${PUBLIC_API_URL}/blog/latest`, {
		headers: { accept: 'application/json' },
		signal: AbortSignal.timeout(3000)
	})
		.then(async (res) => {
			if (!res.ok) throw new Error(`Blog API responded ${res.status}`);
			const briefs = mapToReadableDate((await res.json()) as BlogQueryResult).briefs;
			cached = { at: Date.now(), briefs };
			return briefs;
		})
		.catch(() => cached?.briefs ?? null)
		.finally(() => {
			inflight = null;
		});
	return inflight;
}
