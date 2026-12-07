<script lang="ts">
	import AboutSection from '#lib/routes/home-page/sections/AboutSection.svelte';
	import ThemesSection from '#lib/routes/home-page/sections/ThemesSection.svelte';
	import ExperimentsSection from '#lib/routes/home-page/sections/ExperimentsSection.svelte';
	import BlogSection from '#lib/routes/home-page/sections/BlogSection.svelte';

	let { data } = $props();
</script>

<div class="flex flex-col gap-12 text-base lg:gap-16 lg:text-lg">
	<section class="min-w-0"><AboutSection /></section>
	<section class="min-w-0"><ThemesSection favoriteThemes={data.favoriteThemes} /></section>
	<section class="min-w-0"><ExperimentsSection /></section>
	<section class="min-w-0"><BlogSection initialPosts={data.latestPosts} /></section>
</div>
