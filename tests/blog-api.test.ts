import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('$app/env/private', () => ({ API_URL: 'http://api.test' }));

const { getLatestBriefs, getBlogPost, resetBlogCache } = await import('#lib/server/blog-api.js');

function brief(overrides: Partial<BlogRoute> = {}): BlogRoute {
	return {
		route: 'some-post',
		id: '1',
		title: 'Some Post',
		categories: 'general',
		published: 'true',
		created_at: '2024-03-05T10:00:00',
		last_updated: '2024-04-09T10:00:00',
		...overrides
	} as BlogRoute;
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe('blog api', () => {
	let fetchMock: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		resetBlogCache();
		fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock);
		vi.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
		vi.useRealTimers();
	});

	it('fetches the latest posts from API_URL with readable dates', async () => {
		fetchMock.mockResolvedValue(json({ total: 1, briefs: [brief()] }));
		const briefs = await getLatestBriefs();
		expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/blog/latest');
		expect(briefs?.[0]).toMatchObject({ created_at: 'Mar 5, 2024', last_updated: 'Apr 9, 2024' });
	});

	it('caches the latest posts and shares one in-flight request', async () => {
		fetchMock.mockResolvedValue(json({ total: 1, briefs: [brief()] }));
		await Promise.all([getLatestBriefs(), getLatestBriefs()]);
		await getLatestBriefs();
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it('serves stale posts when a refresh fails, and null when there are none', async () => {
		vi.useFakeTimers();
		fetchMock.mockResolvedValueOnce(json({ total: 1, briefs: [brief()] }));
		const first = await getLatestBriefs();
		vi.advanceTimersByTime(61_000);
		fetchMock.mockResolvedValueOnce(json({}, 500));
		expect(await getLatestBriefs()).toEqual(first);

		resetBlogCache();
		fetchMock.mockRejectedValueOnce(new Error('down'));
		expect(await getLatestBriefs()).toBeNull();
	});

	it('fetches a single post by its encoded route', async () => {
		fetchMock.mockResolvedValue(json({ ...brief(), content: 'x', created_at: '2024-03-05T10:00:00' }));
		const post = await getBlogPost('a b');
		expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/blog/a%20b');
		expect(post?.created_at).toBe('Mar 5, 2024');
	});

	it('returns null for a missing post and throws on other errors', async () => {
		fetchMock.mockResolvedValueOnce(json({}, 404));
		expect(await getBlogPost('nope')).toBeNull();
		fetchMock.mockResolvedValueOnce(json({}, 500));
		await expect(getBlogPost('broken')).rejects.toThrow('Blog API responded 500');
	});
});
