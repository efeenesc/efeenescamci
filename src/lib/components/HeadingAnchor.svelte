<script lang="ts">
	import { headingSlug } from '#lib/stores/heading-toc.js';

	let { text }: { text: string } = $props();
</script>

<a href="#{encodeURIComponent(headingSlug(text))}" class="heading-anchor" aria-label="Link to “{text}”"></a>
