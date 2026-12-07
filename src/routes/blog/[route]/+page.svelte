<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/env';
	import { page } from '$app/state';
	import { parseMarkdownSync } from '#lib/services/markdown-runner.js';
	import { fakeLoadingBarService } from '#lib/services/fake-loading-bar.js';
	import MarkdownRenderer from '#lib/components/MarkdownRenderer.svelte';

	let { data } = $props();

	// The load function guarantees a blog post (redirects to /404 otherwise).
	const blogPost = $derived(data.blogPost!);

	// Port of the Angular constructor: this page uses the custom loading
	// strategy — the bar completes once the post is available.
	if (browser) {
		fakeLoadingBarService.setStrategy('custom');
	}

	// Port of the Angular effect() around `markdownText`: the post content is
	// already available at render time (fetched by the load function, which is
	// the port of BlogPostResolver), so the markdown is parsed synchronously.
	// This deviates from the Angular web-worker parse on purpose: it lets the
	// blog body render during SSR instead of only after hydration.
	const markdownNode = $derived(
		parseMarkdownSync(blogPost.content ?? '')
	);

	onMount(() => {
		// Port of loadbarSvc.complete('custom') from the data effect
		fakeLoadingBarService.complete('custom');

		// Port of the Angular updateMetaTags()
		updateMetaTag(
			'og:title',
			blogPost.title + ' - efeenescamci.com'
		);
		updateMetaTag('og:url', page.url.pathname + page.url.search);
	});

	/** Port of Angular's Meta.updateTag: update an existing tag or create one. */
	function updateMetaTag(property: string, content: string) {
		let el = document.querySelector<HTMLMetaElement>(
			`meta[property="${property}"]`
		);
		if (!el) {
			el = document.createElement('meta');
			el.setAttribute('property', property);
			document.head.appendChild(el);
		}
		el.setAttribute('content', content);
	}
</script>

<!--
	Port of view-blog-page.component.html. NOTE: the `isLoading` gate of the
	original is unnecessary here — the load function resolves the post before
	the component renders. The header portal content (title + created_at) is
	rendered by the root layout's hero area instead.
-->
<div class="flex min-h-screen flex-col justify-center gap-2">
	<div class="flex flex-1 flex-col text-foreground transition-colors">
		<MarkdownRenderer
			class="markdown mx-auto inline-block max-w-[75ch] text-wrap !text-base md:!text-lg lg:!text-lg"
			parsedContent={markdownNode}
		/>
	</div>
</div>