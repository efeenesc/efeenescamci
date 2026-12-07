import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getBlogPost } from '#lib/server/blog-api.js';

export const load = (async ({ params }) => {
	const blogPost = await getBlogPost(params.route).catch((err: unknown) => {
		console.error(`Fetching post "${params.route}" failed:`, err);
		return null;
	});
	if (!blogPost) redirect(307, '/404');
	return { blogPost };
}) satisfies PageServerLoad;
