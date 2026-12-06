<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onMount } from 'svelte';
	import '../app.css';
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { navigating } from '$app/stores';
	import gsap from 'gsap';
	import { windowService } from '@services/window';
	import { fakeLoadingBarService } from '@services/fake-loading-bar';
	import {
		getFromLocalStorage,
		setDefaultColorScheme,
		changeColorVariables,
		activeThemeVariantName
	} from '@services/vs-theme';
	import { portalHeaderHeight } from '@stores/portal';
	import { heading } from '@stores/heading-toc';
	import beigeIcon from '@icons/beigeiconb64';
	import { correctOverflow } from '@directives/overflow';
	import TopBar from '@components/TopBar.svelte';
	import FakeLoadingBar from '@components/FakeLoadingBar.svelte';
	import RippleBg from '@components/RippleBg.svelte';
	import SidepanelToc from '@components/SidepanelToc.svelte';
	import Footer from '@components/Footer.svelte';
	import Drawer from '@components/Drawer.svelte';
	import VsMenu from '@components/VsMenu.svelte';
	import LivePhoto from '@components/LivePhoto.svelte';

	let { children }: { children: Snippet } = $props();

	let drawerOpened = $state(false);
	let showUI = $state(false);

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

	let drawerClosed = () => {
		drawerOpened = false;
	};

	let themeButtonClicked = () => {
		drawerOpened = true;
	};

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

		// Port of the router-outlet (activate) event: show the UI once mounted.
		showUI = true;

		// Port of registerLoadingBarRouterMiddleware: start the fake loading bar
		// on navigation start, complete it on navigation end. The store fires
		// immediately with `null` on mount, which completes the initial load.
		const unsubNavigating = navigating.subscribe(($navigating) => {
			if ($navigating) {
				fakeLoadingBarService.start();
			} else {
				fakeLoadingBarService.complete();
			}
		});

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
			unsubNavigating();
			resizeObserver?.disconnect();
		};
	});

	// NOTE: the Angular AppComponent had an `onMainResized` ResizeObserver
	// callback (setting document.body.style.height) that was never wired to any
	// element — dead code, intentionally not ported.

	const pathname = $derived(page.url.pathname);
	const blogPost = $derived(page.data.blogPost);
</script>

{#if drawerOpened}
	<Drawer onClosed={drawerClosed}>
		{#snippet content()}
			<VsMenu />
		{/snippet}
	</Drawer>
{/if}

<div
	id="massive-container"
	class="relative min-h-screen font-inter-tight"
	use:correctOverflow
>
	{#if showUI}
		<TopBar onThemeButtonClicked={themeButtonClicked} />
	{/if}

	<FakeLoadingBar />

	<div
		class="-mb-24 ml-2 flex w-[calc(100%-16px)] flex-1 -translate-y-[10vh] flex-col overflow-hidden text-nowrap pt-2"
	>
		<div
			class="relative flex h-[calc(100vh-16px)] w-full flex-col overflow-hidden rounded-2xl p-3 sm:h-fit lg:rounded-3xl"
		>
			<!--
				Port of `<ripple-bg class="absolute left-0 top-0 h-full w-full">`:
				Angular's host element carries the positioning classes, so the
				canvas is taken out of the hero's flex flow and sits behind the
				content. Svelte components have no host element, hence the wrapper.
			-->
			<div class="absolute left-0 top-0 h-full w-full">
				<RippleBg />
			</div>
			<div class="h-[10vh] w-full"></div>
			<div class="h-full min-h-[300px]" bind:this={heroContent}>
				{#if pathname === '/'}
					<!-- Port of the home page's header portal content -->
					<div
						class="flex h-full flex-wrap items-center gap-6 xs:px-[10%] sm:flex-nowrap sm:items-center sm:justify-center sm:px-0"
					>
						<LivePhoto
							class="h-fit max-h-fit max-w-[85vw] sm:max-w-[300px]"
							mainPhotoUrl="https://avatars.githubusercontent.com/u/79850104?v=4"
							shortVideoUrls={['/lisa1.mp4', '/lisa2.mp4']}
						/>

						<div class="relative z-20 flex w-fit flex-col self-stretch md:my-8">
							<div>
								<h1
									use:heading={{ excludeLink: true }}
									class="my-0 w-max text-[42px] font-extrabold xs:text-5xl lg:text-6xl"
								>
									<b
										style="--opacity: 100%; --color: #efe; --bg: var(--accent1)"
										class="-ml-4 px-4">Efe Enes Çamcı</b
									>
								</h1>
								<h2 class="mb-4 text-3xl text-foreground lg:text-4xl">
									<b
										style="--opacity: 100%; --color: var(--accent1); --bg: #efe"
										class="-ml-4 px-4">Full Stack Developer</b
									>
								</h2>
							</div>

							<div class="mt-4 flex gap-3">
								<a
									class="relative block aspect-square w-20 overflow-hidden rounded-3xl bg-gradient-to-tl from-neutral-800 to-neutral-900 object-contain p-3 shadow-light transition-all after:absolute after:left-0 after:top-0 after:block after:size-full after:rounded-3xl after:shadow-light after:transition-opacity hover:scale-105 hover:from-neutral-800 hover:via-neutral-900 hover:to-neutral-900 active:translate-y-1 active:scale-100 active:shadow-dark-inset active:after:opacity-0"
									href="https://github.com/efeenesc"
									target="_blank"
									><img
										class="pointer-events-none select-none object-contain"
										src="/github-mark-white.png"
										alt="GitHub logo"
									/></a
								>
								<a
									class="relative block aspect-square w-20 overflow-hidden rounded-3xl bg-gradient-to-tl from-[#0a66c2] to-blue-400 object-contain p-2 shadow-light transition-all after:absolute after:left-0 after:top-0 after:block after:size-full after:rounded-3xl after:shadow-light after:transition-opacity hover:scale-105 hover:from-[#0a66c2] hover:via-[#0a66c2] hover:to-blue-400 active:translate-y-1 active:scale-100 active:shadow-dark-inset active:after:opacity-0"
									href="https://linkedin.com/in/efeenescamci"
									target="_blank"
									><img
										class="pointer-events-none select-none object-contain"
										src="/InBug-White-Inverse.png"
										alt="LinkedIn logo"
									/></a
								>
								<a
									class="relative block aspect-square w-20 rounded-3xl bg-highlight-solid bg-gradient-to-tl from-theme-300 to-theme-900 object-contain p-3 shadow-lg transition-all after:absolute after:left-0 after:top-0 after:block after:size-full after:rounded-3xl after:shadow-light after:transition-opacity hover:scale-105 hover:bg-none hover:from-theme-300 hover:via-theme-300 active:translate-y-1 active:scale-100 active:shadow-dark-inset active:after:opacity-0"
									href="mailto:hello@efeenescamci.com"
									target="_blank"
								>
									<svg
										viewBox="0 0 24 24"
										fill="none"
										class="stroke-contrast"
										xmlns="http://www.w3.org/2000/svg"
									>
										<path
											d="M7.39999 6.32003L15.89 3.49003C19.7 2.22003 21.77 4.30003 20.51 8.11003L17.68 16.6C15.78 22.31 12.66 22.31 10.76 16.6L9.91999 14.08L7.39999 13.24C1.68999 11.34 1.68999 8.23003 7.39999 6.32003Z"
											stroke-width="1.5"
											stroke-linecap="round"
											stroke-linejoin="round"
										/>
										<path
											d="M10.11 13.6501L13.69 10.0601"
											stroke-width="1.5"
											stroke-linecap="round"
											stroke-linejoin="round"
										/>
									</svg>
								</a>
							</div>
						</div>
					</div>
				{:else if blogPost}
					<!-- Port of the blog page's header portal content -->
					<div
						class="relative z-10 flex h-full min-h-[300px] max-w-full flex-col items-center justify-center gap-2 self-center text-wrap pb-4 pt-2"
					>
						<h1
							use:heading={{ excludeLink: true }}
							class="w-full text-wrap break-words text-center text-4xl font-bold text-white md:text-4xl lg:text-5xl"
						>
							<b
								style="--opacity: 100%; --color: #efe; --bg: var(--accent1)"
								class="highlight-wrappable -ml-4 !text-wrap px-4"
							>
								{blogPost.title}
							</b>
						</h1>
						<div class="flex flex-wrap gap-x-4 gap-y-0 text-xl">
							<b style="--opacity: 100%; --bg: #efe" class="px-1">
								<span class="font-black text-accent1">{blogPost.created_at}</span>
							</b>
						</div>
					</div>
				{:else if pathname === '/404'}
					<!-- Port of the error page's header portal content -->
					<div
						class="relative z-10 flex h-full min-h-[300px] max-w-full flex-col items-center justify-center gap-2 self-center text-wrap pb-4 pt-2"
					>
						<h1
							class="w-full text-wrap break-words text-center text-6xl font-bold text-white"
						>
							<b
								style="--color: #efe; --bg: #d53737"
								class="highlight-wrappable -ml-4 !text-wrap px-4"
							>
								404
							</b>
						</h1>
						<p
							class="mb-4 block bg-theme-600 p-4 text-center text-xl text-foreground sm:hidden"
						>
							Whoops! This page seems to have wandered off somewhere.
							<a href="/" class="block text-center text-lg text-accent1 underline">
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
		class="bottom-0 grid h-min w-full xs:grid-cols-[10%_80%_10%] md:grid-cols-[20%_60%_20%] lg:grid-cols-[25%_50%_25%] xl:grid-cols-[30%_40%_30%]"
	>
		<div class="h-full w-full md:hidden"></div>
		<div
			class="sticky top-[8vh] mt-16 hidden h-fit w-fit justify-self-end md:block"
		>
			<SidepanelToc class="h-full w-full" />
		</div>

		<main
			class="size-full px-3 pt-16 text-contrast antialiased transition-colors"
			id="main"
			bind:this={main}
		>
			{@render children()}
			{#if showUI}
				<footer class="w-full font-inter-tight"><Footer /></footer>
			{/if}
		</main>
	</div>
</div>