import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { getBlogPostByRouteName } from '#lib/services/backend.js';

/**
 * Port of the Angular BlogPostResolver + ViewBlogPageComponent's data effect:
 * fetch the blog post by route name; on a missing/failing fetch, send the user
 * to /404 (the resolver mapped errors to `null` and the page navigated to /404).
 */
export const load: PageLoad = async ({ params }) => {
	if (!params.route) {
		redirect(307, '/404');
	}

	let blogPost: FullBlog | null = null;
	try {
		blogPost = await getBlogPostByRouteName(params.route);
	} catch {
		blogPost = null;
	}

	if (!blogPost) {
		redirect(307, '/404');
	}

	return { blogPost };
};