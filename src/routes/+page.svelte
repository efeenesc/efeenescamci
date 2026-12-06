<script lang="ts">
	import AboutSection from '@routes/home-page/sections/AboutSection.svelte';
	import ThemesSection from '@routes/home-page/sections/ThemesSection.svelte';
	import ExperimentsSection from '@routes/home-page/sections/ExperimentsSection.svelte';
	import BlogSection from '@routes/home-page/sections/BlogSection.svelte';
</script>

<!--
	Port of home-page.component.html. The site header content that the Angular
	version pushed through the PortalService (`portalContent="header"`) is
	rendered by the root layout's hero area instead.

	NOTE: the Technologies section was removed on purpose during the redesign —
	the site moved away from a portfolio-style inventory of languages.
-->
<div class="mx-auto flex h-max flex-col gap-10 text-base lg:gap-16 lg:text-lg">
	<section class="flex w-full justify-center">
		<AboutSection />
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