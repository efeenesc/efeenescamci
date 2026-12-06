<script lang="ts">
	import { page } from '$app/state';
</script>

<!--
	SvelteKit's unexpected-error page (the Angular SPA had no equivalent — its
	catch-all route redirected everything to /404). Renders the same markup as
	the error page, standalone (without the app shell).
-->
<div
	class="relative mx-auto flex h-max min-h-screen flex-col gap-12 overflow-hidden sm:min-h-[24vh]"
>
	<div
		class="flex flex-col items-center justify-center p-8 text-center"
	>
		<p class="mb-4 text-xl text-foreground">
			{page.status === 404
				? 'Whoops! This page seems to have wandered off somewhere.'
				: `Whoops! Something went wrong (${page.status}).`}
		</p>
		<a href="/" class="text-lg text-accent1 underline">
			Let's head back home
		</a>
	</div>
</div>