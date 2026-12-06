<script lang="ts">
	import { heading } from '@stores/heading-toc';

	let { title }: { title: string } = $props();
</script>

<h1
	use:heading
	class="mb-4 self-start text-xl font-extrabold text-foreground antialiased md:text-2xl lg:text-3xl"
>
	{title}
</h1>
