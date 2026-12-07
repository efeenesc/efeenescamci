import { API_URL } from '$app/env/private';

const TTL_MS = 60 * 1000;
const TIMEOUT_MS = 3000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

let cached: { at: number; briefs: BlogRoute[] } | null = null;
let inflight: Promise<BlogRoute[] | null> | null = null;

function readableDate(date: string): string {
	const d = new Date(date);
	return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

function request(path: string): Promise<Response> {
	return fetch(`${API_URL}${path}`, {
		headers: { accept: 'application/json' },
		signal: AbortSignal.timeout(TIMEOUT_MS)
	});
}

/** Latest posts for the home page, cached briefly in server memory. Serves stale data if a refresh fails. */
export async function getLatestBriefs(): Promise<BlogRoute[] | null> {
	if (cached && Date.now() - cached.at < TTL_MS) return cached.briefs;
	inflight ??= request('/blog/latest')
		.then(async (res) => {
			if (!res.ok) throw new Error(`Blog API responded ${res.status}`);
			const { briefs } = (await res.json()) as BlogQueryResult;
			const mapped = briefs.map((b) => ({
				...b,
				created_at: readableDate(b.created_at),
				last_updated: readableDate(b.last_updated)
			}));
			cached = { at: Date.now(), briefs: mapped };
			return mapped;
		})
		.catch((err: unknown) => {
			console.error('Fetching latest posts failed:', err);
			return cached?.briefs ?? null;
		})
		.finally(() => {
			inflight = null;
		});
	return inflight;
}

/** A single post, or null if the API doesn't have it. Throws if the API can't be reached. */
export async function getBlogPost(route: string): Promise<FullBlog | null> {
	const res = await request(`/blog/${encodeURIComponent(route)}`);
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`Blog API responded ${res.status}`);
	const post = (await res.json()) as FullBlog;
	return { ...post, created_at: readableDate(post.created_at) };
}

export function resetBlogCache(): void {
	cached = null;
	inflight = null;
}
