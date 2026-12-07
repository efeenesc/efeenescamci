<script lang="ts">
	import HeadingAnchor from './HeadingAnchor.svelte';
	import { heading, headingSlug } from '#lib/stores/heading-toc.js';

	let { title }: { title: string } = $props();
</script>

<h1
	id={headingSlug(title)}
	use:heading
	class="link-icon mb-4 self-start text-2xl font-extrabold text-accent1 antialiased md:text-3xl lg:text-4xl"
>
	{title}<HeadingAnchor text={title} />
</h1>
