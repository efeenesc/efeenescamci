<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onMount } from 'svelte';
	import '../app.css';
	import { browser } from '$app/env';
	import { navigating, page } from '$app/state';
	import gsap from 'gsap';
	import { windowService } from '#lib/services/window.js';
	import { fakeLoadingBarService } from '#lib/services/fake-loading-bar.js';
	import {
		getFromLocalStorage,
		setDefaultColorScheme,
		changeColorVariables,
		activeThemeVariantName
	} from '#lib/services/vs-theme.js';
	import { portalHeaderHeight } from '#lib/stores/portal.js';
	import { heading } from '#lib/stores/heading-toc.js';
	import { themeDrawerOpen } from '#lib/stores/theme-drawer.js';
	import { buildThemeStyleTag } from '#lib/services/theme-cookie.js';
	import beigeIcon from '#lib/icons/beigeiconb64.js';
	import { correctOverflow } from '#lib/directives/overflow.js';
	import Dock from '#lib/components/Dock.svelte';
	import { staticToc } from '#lib/services/static-toc.js';
	import FakeLoadingBar from '#lib/components/FakeLoadingBar.svelte';
	import RippleBg from '#lib/components/RippleBg.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import Drawer from '#lib/components/Drawer.svelte';
	import VsMenu from '#lib/components/VsMenu.svelte';
	import LivePhoto from '#lib/components/LivePhoto.svelte';
	import SocialLinks from '#lib/components/SocialLinks.svelte';

	let { children }: { children: Snippet } = $props();

	$effect(() => {
		if (navigating.to) fakeLoadingBarService.start();
		else fakeLoadingBarService.complete();
	});

	let heroContent = $state<HTMLDivElement>();
	let main = $state<HTMLElement>();

	// Port of the AppComponent constructor: theme restore + gsap config.
	// Runs during component initialization (top-down), i.e. before any child
	// component is created — mirroring the Angular constructor timing.
	if (browser) {
		gsap.config({
			nullTargetWarn: false
		});
		restoreLastTheme();
		fakeLoadingBarService.start();
	}

	const drawerClosed = () => themeDrawerOpen.set(false);
	const themeButtonClicked = () => themeDrawerOpen.set(true);

	// NOTE: the Angular AppComponent also had `checkIfDefaultThemeEnabled()`
	// and an `onMainResized` ResizeObserver callback that were never called —
	// dead code, intentionally not ported.

	/**
	 * Restores the last theme from local storage.
	 * If the theme is invalid or resetToDefault is true, it sets the default color scheme.
	 *
	 * @param resetToDefault Whether to reset to the default theme. Defaults to false.
	 */
	function restoreLastTheme(resetToDefault = false) {
		// Get the color scheme from local storage
		const cs = getFromLocalStorage();

		// Check if the color scheme is invalid or if we need to reset to default
		if (!cs || resetToDefault || Object.keys(cs).includes('darkest')) {
			// Set the default color scheme if the conditions are met
			return setDefaultColorScheme('default', beigeIcon);
		}

		activeThemeVariantName.set(cs.name);

		// Change the color variables to the restored color scheme
		changeColorVariables(cs);
	}

	onMount(() => {
		windowService.init();

		// Port of the AppComponent ngOnInit console banner
		console.log(
			`█████████████████████████████████████
████████████             ████████████
████████    █████████████    ████████
██████   ████           ████   ██████
█████  ███                 ███  █████
███   ██        █████        ██   ███
██   ██      ████████████     ██   ██
██  ██     ███████████████     ██  ██
█  ██     █████████████████     ██  █
█  ██                           ██  █
█  ██                           ██  █
█  ██     ████████████████████████  █
██  ██     ███████████████    ███  ██
██   ██      ███████████      ██   ██
███   ██         ███         ██   ███
█████  ████               ████  █████
██████   █████         █████   ██████
████████    █████████████    ████████
████████████              ███████████
█████████████████████████████████████
`
		);

		// Port of the PortalService height tracking: TopBar uses the hero
		// content's height to decide when to apply the scrolled background.
		let resizeObserver: ResizeObserver | undefined;
		const heroEl = heroContent;
		if (heroEl) {
			resizeObserver = new ResizeObserver(() => {
				portalHeaderHeight.set(heroEl.clientHeight);
			});
			resizeObserver.observe(heroEl);
		}

		return () => {
			
			resizeObserver?.disconnect();
		};
	});

	// NOTE: the Angular AppComponent had an `onMainResized` ResizeObserver
	// callback (setting document.body.style.height) that was never wired to any
	// element — dead code, intentionally not ported.

	const pathname = $derived(page.url.pathname);
	const blogPost = $derived(page.data.blogPost);
	const fallbackToc = $derived(staticToc(pathname, blogPost?.content));
	const SITE_TITLE = 'Efe Enes Çamcı';
	const title = $derived(
		blogPost
			? `${blogPost.title} | ${SITE_TITLE}`
			: pathname === '/404' || page.status === 404
				? `Not found | ${SITE_TITLE}`
				: page.error
					? `Error | ${SITE_TITLE}`
					: SITE_TITLE
	);
</script>

<!--
	SSR fidelity pass: the cookie-mirrored theme rendered into the first
	bytes. The pre-paint script in app.html takes over on the client.
	Emitted via {@html} + buildThemeStyleTag() (no literal <style> element
	in this file) so CSS tooling never tries to parse the Svelte expression
	as stylesheet text. Safe because buildThemeCss() only ever emits values
	that theme-cookie.parseTheme validated as strict hex.
-->
<svelte:head>
	<title>{title}</title>
	{@html buildThemeStyleTag(page.data.ssrThemeCss)}
</svelte:head>

{#if $themeDrawerOpen}
	<Drawer onClosed={drawerClosed} label="Themes">
		{#snippet content()}
			<VsMenu />
		{/snippet}
	</Drawer>
{/if}

<div
	id="massive-container"
	class="relative flex min-h-screen flex-col font-inter-tight"
	use:correctOverflow
>

	<FakeLoadingBar />

	<!--
		Full-bleed hero banner: sits flush at the top of the page, with no
		card rounding or side margins. The ripple canvas fills it and a gradient at the bottom
		edge fades the hero surface into the page background, so the banner
		dissolves into the page instead of floating on it.
	-->
	<div class="w-full overflow-hidden text-nowrap">
		<div class="relative w-full">
			<div
				class="absolute inset-0 bg-theme-600"
				aria-hidden="true"
			>
				<RippleBg />
			</div>
			<div
				class="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-theme-600/0 via-theme-900/50 to-theme-900 sm:h-40"
				aria-hidden="true"
			></div>
			<div
				class="relative pb-8 sm:pb-10"
				bind:this={heroContent}
			>
				{#if pathname === '/'}
					<!--
						Home hero: an editorial split instead of a dead-center
						stack — identity (name + socials) anchors the left, the
						live photo sits right in a slightly tilted frame that
						straightens on hover. On mobile it stacks photo-first.
					-->
					<!--
						Same width recipe as the topbar and #main, so the hero's
						identity/photo edges sit on the same vertical lines as
						the page content below.
					-->
					<div
						class="mx-auto flex w-full max-w-3xl flex-col items-center gap-6 px-3 pt-24 sm:flex-row sm:justify-between sm:gap-10 sm:pt-28 xs:w-[80%] md:w-[60%] lg:w-[50%] xl:w-[40%]"
					>
						<div
							class="order-2 flex flex-col items-center gap-4 sm:order-1 sm:items-start"
						>
							<h1
								use:heading={{ excludeLink: true }}
								data-hero
								class="my-0 w-max text-4xl font-extrabold tracking-tight text-foreground xs:text-5xl lg:text-6xl"
							>
								Efe Enes Çamcı
							</h1>

							<SocialLinks />
						</div>

						<div class="order-1 w-40 sm:order-2 sm:w-48 lg:w-52">
							<div
								class="rotate-2 rounded-[2.25rem] bg-theme-600/50 p-2 shadow-light ring-1 ring-black/10 backdrop-blur-sm transition-transform duration-300 hover:rotate-0 dark:ring-white/10"
							>
								<LivePhoto
									class="h-fit"
									mainPhotoUrl="https://avatars.githubusercontent.com/u/79850104?v=4"
									shortVideoUrls={['/lisa1.mp4', '/lisa2.mp4']}
								/>
							</div>
						</div>
					</div>
				{:else if blogPost}
					<!-- Port of the blog page's header portal content -->
					<div
						class="relative z-10 flex h-full min-h-[260px] max-w-full flex-col items-center justify-center gap-2 self-center text-wrap pb-4 pt-20"
					>
						<h1
							use:heading={{ excludeLink: true }}
								data-hero
							class="w-full text-wrap break-words text-center text-3xl font-bold text-foreground lg:text-4xl"
						>
							{blogPost.title}
						</h1>
						<p class="text-base font-medium text-accent1">
							{blogPost.created_at}
						</p>
					</div>
				{:else if pathname === '/404'}
					<!-- Port of the error page's header portal content -->
					<div
						class="relative z-10 flex h-full min-h-[260px] max-w-full flex-col items-center justify-center gap-2 self-center text-wrap pb-4 pt-20"
					>
						<h1
							class="w-full text-wrap break-words text-center text-5xl font-bold text-[#d53737]"
						>
							404
						</h1>
						<p
							class="mb-4 block bg-theme-600 p-4 text-center text-xl text-foreground sm:hidden"
						>
							Whoops! This page seems to have wandered off somewhere.
							<a href="/" class="ui-pill ui-pill-primary mt-3">
								Let's head back home
							</a>
						</p>
					</div>
				{/if}
			</div>
		</div>
	</div>

	<div
		id="contentarea"
		class="grid w-full grow xs:grid-cols-[10%_80%_10%] md:grid-cols-[20%_60%_20%] lg:grid-cols-[25%_50%_25%] xl:grid-cols-[30%_40%_30%]"
	>
		<div class="h-full w-full"></div>

		<!--
			`max-w-3xl` + `mx-auto`: the grid hands main 40% of the viewport
			on xl screens (1024px on a 2560px display). Capping it keeps the
			column readable on large monitors; below ~1920px the grid column
			is already narrower than the cap, so nothing changes there.
		-->
		<main
			class="relative mx-auto flex w-full min-w-0 max-w-3xl flex-col px-3 pt-8 text-contrast antialiased transition-colors"
			id="main"
			bind:this={main}
		>
			<div class="grow">{@render children()}</div>
			<footer class="w-full font-inter-tight"><Footer /></footer>
		</main>
	</div>
	<Dock onThemeButtonClicked={themeButtonClicked} fallbackSections={fallbackToc} />
</div>