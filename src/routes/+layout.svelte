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
	import { buildThemeStyleTag } from '@services/theme-cookie';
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

	let heroContent = $state<HTMLDivElement>();
	let heroIdentity = $state<HTMLDivElement>();
	let heroPhoto = $state<HTMLDivElement>();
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

		// Hero entrance: the photo frame settles in while the identity block
		// rises beneath it. Skipped entirely under prefers-reduced-motion.
		if (
			pathname === '/' &&
			heroIdentity &&
			heroPhoto &&
			!window.matchMedia('(prefers-reduced-motion: reduce)').matches
		) {
			gsap.from(heroPhoto, {
				opacity: 0,
				scale: 0.9,
				duration: 0.7,
				ease: 'back.out(1.5)',
				delay: 0.15
			});
			gsap.from(heroIdentity, {
				opacity: 0,
				y: 24,
				duration: 0.6,
				ease: 'power3.out',
				delay: 0.05
			});
		}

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

<!--
	SSR fidelity pass: the cookie-mirrored theme rendered into the first
	bytes. The pre-paint script in app.html takes over on the client.
	Emitted via {@html} + buildThemeStyleTag() (no literal <style> element
	in this file) so CSS tooling never tries to parse the Svelte expression
	as stylesheet text. Safe because buildThemeCss() only ever emits values
	that theme-cookie.parseTheme validated as strict hex.
-->
<svelte:head>
	{@html buildThemeStyleTag(page.data.ssrThemeCss)}
</svelte:head>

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
	<!--
		TopBar always renders — including in the SSR bytes — so its 7vh
		spacer reserves the hero's offset from the very first frame (no
		layout jump on hydration). It ships inert and only becomes
		interactable once mounted (see TopBar.svelte).
	-->
	<TopBar onThemeButtonClicked={themeButtonClicked} />

	<FakeLoadingBar />

	<!--
		Full-bleed hero banner: sits flush at the top of the page (pulled up
		under the TopBar spacer via the translate), with no card rounding or
		side margins. The ripple canvas fills it and a gradient at the bottom
		edge fades the hero surface into the page background, so the banner
		dissolves into the page instead of floating on it.
	-->
	<div class="-mb-16 -translate-y-[7vh] w-full overflow-hidden text-nowrap">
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
			<div class="h-[7vh] w-full"></div>
			<div
				class="relative min-h-[260px] pb-16 sm:pb-24"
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
						class="mx-auto flex w-full max-w-3xl flex-col items-center gap-6 px-3 sm:flex-row sm:justify-between sm:gap-10 xs:w-[80%] md:w-[60%] lg:w-[50%] xl:w-[40%]"
					>
						<div
							bind:this={heroIdentity}
							class="order-2 flex flex-col items-center gap-4 sm:order-1 sm:items-start"
						>
							<h1
								use:heading={{ excludeLink: true }}
								class="my-0 w-max text-4xl font-extrabold tracking-tight text-foreground xs:text-5xl lg:text-6xl"
							>
								Efe Enes Çamcı
							</h1>

							<div class="flex gap-3">
								<a
									class="social-tile group"
									href="https://github.com/efeenesc"
									target="_blank"
								>
									<span
										class="flex size-full items-center justify-center rounded-xl bg-gradient-to-tl from-neutral-800 to-neutral-900 p-1.5 transition-transform duration-200 group-hover:-rotate-3 group-hover:scale-110"
									>
										<img
											class="pointer-events-none size-full select-none object-contain"
											src="/github-mark-white.png"
											alt="GitHub logo"
										/>
									</span>
								</a>
								<a
									class="social-tile group"
									href="https://linkedin.com/in/efeenescamci"
									target="_blank"
								>
									<span
										class="flex size-full items-center justify-center rounded-xl bg-gradient-to-tl from-[#0a66c2] to-blue-400 p-1.5 transition-transform duration-200 group-hover:-rotate-3 group-hover:scale-110"
									>
										<img
											class="pointer-events-none size-full select-none object-contain"
											src="/InBug-White-Inverse.png"
											alt="LinkedIn logo"
										/>
									</span>
								</a>
								<a
									class="social-tile group"
									href="mailto:hello@efeenescamci.com"
									target="_blank"
								>
									<span
										class="flex size-full items-center justify-center rounded-xl bg-gradient-to-tl from-theme-300 to-theme-900 p-2 transition-transform duration-200 group-hover:-rotate-3 group-hover:scale-110"
									>
										<svg
											viewBox="0 0 24 24"
											fill="none"
											class="size-full stroke-contrast"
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
									</span>
								</a>
							</div>
						</div>

						<div bind:this={heroPhoto} class="order-1 w-40 sm:order-2 sm:w-48 lg:w-52">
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
						class="relative z-10 flex h-full min-h-[260px] max-w-full flex-col items-center justify-center gap-2 self-center text-wrap pb-4 pt-2"
					>
						<h1
							use:heading={{ excludeLink: true }}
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
						class="relative z-10 flex h-full min-h-[260px] max-w-full flex-col items-center justify-center gap-2 self-center text-wrap pb-4 pt-2"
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
							<a href="/" class="ui-pill mt-3">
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

		<!--
			`max-w-3xl` + `mx-auto`: the grid hands main 40% of the viewport
			on xl screens (1024px on a 2560px display). Capping it keeps the
			column readable on large monitors; below ~1920px the grid column
			is already narrower than the cap, so nothing changes there.
		-->
		<main
			class="mx-auto size-full max-w-3xl px-3 pt-16 text-contrast antialiased transition-colors"
			id="main"
			bind:this={main}
		>
			{@render children()}
			<footer class="w-full font-inter-tight"><Footer /></footer>
		</main>
	</div>
</div>