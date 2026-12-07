import type { PageServerLoad } from './$types';
import { getFavoriteThemes } from '#lib/server/favorite-themes.js';
import { getLatestBriefs } from '#lib/server/blog-briefs.js';

export const load = (async () => {
	const [favoriteThemes, latestPosts] = await Promise.all([getFavoriteThemes(), getLatestBriefs()]);
	return { favoriteThemes, latestPosts };
}) satisfies PageServerLoad;
