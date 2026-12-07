<script lang="ts">
	import { headingSlug } from '@stores/heading-toc';

	let { text }: { text: string } = $props();
</script>

<a href="#{encodeURIComponent(headingSlug(text))}" class="heading-anchor" aria-label="Link to “{text}”"></a>
