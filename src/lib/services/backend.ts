import { PUBLIC_API_URL } from '$env/static/public';

const monthNames = [
	'Jan',
	'Feb',
	'Mar',
	'Apr',
	'May',
	'Jun',
	'Jul',
	'Aug',
	'Sep',
	'Oct',
	'Nov',
	'Dec'
];

/**
 * Port of the Angular BackendService, using plain `fetch` instead of HttpClient
 * so it can run both in SvelteKit load functions (server/SSR) and the browser.
 */

const api = PUBLIC_API_URL;

let newBlogPostBriefsCache: BlogQueryResult | null = null;
const limitedPostsCache = new Map<string, BlogQueryResult>();

function toReadableDate(date: string): string {
	const d = new Date(date);
	const day = d.getDate();
	const monthName = monthNames[d.getMonth()];
	const year = d.getFullYear();
	return `${monthName} ${day}, ${year}`;
}

export function mapToReadableDate(res: BlogQueryResult): BlogQueryResult {
	return {
		total: res.total,
		briefs: res.briefs.map((v) => ({
			...v,
			last_updated: toReadableDate(v.last_updated),
			created_at: toReadableDate(v.created_at)
		}))
	};
}

export async function getLimitedNumberOfPosts(
	limit: number,
	skip: number
): Promise<BlogQueryResult> {
	const cacheKey = `${limit}-${skip}`;

	if (limitedPostsCache.has(cacheKey)) {
		return limitedPostsCache.get(cacheKey)!;
	}

	const res = await fetch(`${api}/blog?limit=${limit}&skip=${skip}`, {
		headers: { accept: 'application/json' }
	});

	if (!res.ok) {
		console.error('Error fetching blog post briefs:', res.status);
		throw new Error(`Failed to fetch blog posts: ${res.status}`);
	}

	const mappedResponse = mapToReadableDate((await res.json()) as BlogQueryResult);
	limitedPostsCache.set(cacheKey, mappedResponse);
	return mappedResponse;
}

export async function getNewBlogPostBriefs(): Promise<BlogQueryResult> {
	if (newBlogPostBriefsCache) {
		return newBlogPostBriefsCache;
	}

	const res = await fetch(`${api}/blog/latest`, {
		headers: { accept: 'application/json' }
	});

	if (!res.ok) {
		console.error('Error fetching new blog post briefs:', res.status);
		throw new Error(`Failed to fetch latest blog posts: ${res.status}`);
	}

	const mappedResponse = mapToReadableDate((await res.json()) as BlogQueryResult);
	newBlogPostBriefsCache = mappedResponse;
	return mappedResponse;
}

export async function getBlogPostByRouteName(route: string): Promise<FullBlog> {
	const res = await fetch(`${api}/blog/${route}`, {
		headers: { accept: 'application/json' }
	});

	if (!res.ok) {
		console.error('Error fetching blog post by route name:', res.status);
		throw new Error(`Failed to fetch blog post: ${res.status}`);
	}

	const response = (await res.json()) as FullBlog;
	response.created_at = toReadableDate(response.created_at);
	return response;
}

export function clearCache(): void {
	newBlogPostBriefsCache = null;
	limitedPostsCache.clear();
}
