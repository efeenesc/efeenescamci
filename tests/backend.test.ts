import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
	getLimitedNumberOfPosts,
	getNewBlogPostBriefs,
	getBlogPostByRouteName,
	clearCache
} from '#lib/services/backend.js';

function brief(overrides: Partial<BlogQueryResult['briefs'][number]> = {}) {
	return {
		route: 'some-post',
		id: 'post-id',
		title: 'Some Post',
		categories: 'general',
		published: 'true',
		created_at: '2024-03-05T10:00:00',
		last_updated: '2024-04-09T10:00:00',
		...overrides
	};
}

function jsonResponse(body: unknown, ok = true, status = 200) {
	return {
		ok,
		status,
		json: async () => body
	};
}

describe('backend service', () => {
	let fetchMock: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		clearCache();
		fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock);
		vi.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
		clearCache();
	});

	describe('date mapping', () => {
		it('maps brief dates to "Mon D, YYYY" form', async () => {
			fetchMock.mockResolvedValue(
				jsonResponse({ total: 1, briefs: [brief()] })
			);

			const res = await getNewBlogPostBriefs();
			expect(res.briefs[0].created_at).toBe('Mar 5, 2024');
			expect(res.briefs[0].last_updated).toBe('Apr 9, 2024');
			expect(res.total).toBe(1);
		});

		it('maps the full blog post created_at', async () => {
			fetchMock.mockResolvedValue(
				jsonResponse({
					route: 'x',
					id: 'x-id',
					title: 'X',
					categories: 'general',
					published: 'true',
					filename: 'x.md',
					content: '# X',
					created_at: '2023-12-25T08:30:00',
					last_updated: '2023-12-25T08:30:00'
				})
			);

			const post = await getBlogPostByRouteName('x');
			expect(post.created_at).toBe('Dec 25, 2023');
		});
	});

	describe('caching', () => {
		it('getNewBlogPostBriefs fetches only once', async () => {
			fetchMock.mockResolvedValue(
				jsonResponse({ total: 1, briefs: [brief()] })
			);

			const first = await getNewBlogPostBriefs();
			const second = await getNewBlogPostBriefs();

			expect(fetchMock).toHaveBeenCalledTimes(1);
			expect(second).toBe(first); // identical cached reference
		});

		it('getLimitedNumberOfPosts caches per limit/skip key', async () => {
			fetchMock.mockResolvedValue(
				jsonResponse({ total: 2, briefs: [brief(), brief({ route: 'b' })] })
			);

			await getLimitedNumberOfPosts(2, 0);
			await getLimitedNumberOfPosts(2, 0);
			expect(fetchMock).toHaveBeenCalledTimes(1);
			expect(fetchMock).toHaveBeenLastCalledWith(
				expect.stringContaining('/blog?limit=2&skip=0'),
				expect.objectContaining({ headers: { accept: 'application/json' } })
			);

			// A different key triggers a new fetch
			await getLimitedNumberOfPosts(2, 2);
			expect(fetchMock).toHaveBeenCalledTimes(2);
		});

		it('clearCache forces a refetch', async () => {
			fetchMock.mockResolvedValue(
				jsonResponse({ total: 1, briefs: [brief()] })
			);

			await getNewBlogPostBriefs();
			clearCache();
			await getNewBlogPostBriefs();
			expect(fetchMock).toHaveBeenCalledTimes(2);
		});
	});

	describe('error handling', () => {
		it('getNewBlogPostBriefs throws on non-ok response', async () => {
			fetchMock.mockResolvedValue(jsonResponse({}, false, 500));
			await expect(getNewBlogPostBriefs()).rejects.toThrow(
				'Failed to fetch latest blog posts: 500'
			);
		});

		it('getLimitedNumberOfPosts throws on non-ok response', async () => {
			fetchMock.mockResolvedValue(jsonResponse({}, false, 404));
			await expect(getLimitedNumberOfPosts(3, 0)).rejects.toThrow(
				'Failed to fetch blog posts: 404'
			);
		});

		it('getBlogPostByRouteName throws on non-ok response', async () => {
			fetchMock.mockResolvedValue(jsonResponse({}, false, 404));
			await expect(getBlogPostByRouteName('nope')).rejects.toThrow(
				'Failed to fetch blog post: 404'
			);
		});

		it('failed fetches are not cached', async () => {
			fetchMock.mockResolvedValue(jsonResponse({}, false, 500));
			await expect(getNewBlogPostBriefs()).rejects.toThrow();
			fetchMock.mockResolvedValue(
				jsonResponse({ total: 1, briefs: [brief()] })
			);
			await expect(getNewBlogPostBriefs()).resolves.toBeDefined();
			expect(fetchMock).toHaveBeenCalledTimes(2);
		});
	});
});