<script lang="ts">
	import AboutSection from '@routes/home-page/sections/AboutSection.svelte';
	import TechnologiesSection from '@routes/home-page/sections/TechnologiesSection.svelte';
	import ThemesSection from '@routes/home-page/sections/ThemesSection.svelte';
	import ExperimentsSection from '@routes/home-page/sections/ExperimentsSection.svelte';
	import BlogSection from '@routes/home-page/sections/BlogSection.svelte';
</script>

<!--
	Port of home-page.component.html. The site header content that the Angular
	version pushed through the PortalService (`portalContent="header"`) is
	rendered by the root layout's hero area instead.
-->
<div
	class="mx-auto flex h-max flex-col gap-8 text-base sm:text-lg lg:gap-16 lg:text-xl"
>
	<section class="flex w-full justify-center">
		<AboutSection />
	</section>

	<section class="flex w-full justify-center">
		<TechnologiesSection />
	</section>

	<section class="flex w-full justify-center">
		<ThemesSection />
	</section>

	<section class="flex w-full justify-center">
		<ExperimentsSection />
	</section>

	<section class="flex w-full justify-center">
		<BlogSection />
	</section>
</div>