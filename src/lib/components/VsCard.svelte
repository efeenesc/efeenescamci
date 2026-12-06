<script lang="ts">
	import gsap from 'gsap';
	import { onMount, onDestroy } from 'svelte';
	import type { VSExtension } from '@apptypes/vs-types';
	import { VsCardStyle } from '@apptypes/card';
	import {
		getIcon as fetchIcon,
		changeTheme as applyTheme,
		setDefaultColorScheme
	} from '@services/vs-theme';
	import ArrowUpRight from '@icons/ArrowUpRight.svelte';
	import MissingIcon from '@icons/MissingIcon.svelte';
	import beigeIcon from '@icons/beigeiconb64';

	let {
		cardInfo,
		cardStyle = undefined
	}: {
		cardInfo: VSExtension;
		cardStyle?: VsCardStyle;
	} = $props();

	let mainContainerDiv = $state<HTMLDivElement>();
	let themeInfoDiv = $state<HTMLDivElement>();
	let backgroundDiv = $state<HTMLDivElement>();
	let loadingContainerDiv = $state<HTMLDivElement>();
	let loadingDiv = $state<HTMLDivElement>();
	let shadowContainerDiv = $state<HTMLDivElement>();

	let cardIcon = $state<string | undefined | null>(undefined);

	let abortController: AbortController | null = null;

	// Defaults mirror the Angular signals; cardStyle (when provided) overrides them
	let bg300 = $derived(cardStyle?.bg300 ?? 'bg-system-700');
	let hover = $derived(
		cardStyle?.hover ?? 'group-hover:bg-system-600 dark:group-hover:bg-system-300'
	);
	let fgText = $derived(cardStyle?.fgText ?? 'text-contrast');
	let fgAccent = $derived(
		cardStyle?.fgAccent ??
			'text-neutral-400 text-bold border-neutral-400 [&_svg]:stroke-neutral-400'
	);

	let currentProgress = 0;
	let downloadProgress = 0;
	let downloadProgressObj = { current: 0 };
	let progressTween: gsap.core.Tween | undefined;
	let loadingTweens: gsap.core.Tween[] = [];

	async function getIcon() {
		if (typeof cardInfo.extensionIcon === 'string') {
			cardIcon = cardInfo.extensionIcon;
			return;
		}
		// 'large' = Icons.Default (128px) from the marketplace. The old 'small'
		// (Icons.Small) is a ~32px asset upscaled into a ~130px slot — hence
		// the blurry icons. 128px in a ~130px slot is effectively 1:1.
		cardIcon = (await fetchIcon(cardInfo, 'large')) ?? null;
	}

	function themeSelected(event: { target: EventTarget | null }) {
		if ((event.target as HTMLElement).tagName === 'A') return;

		if (
			cardInfo.displayName === 'Beige' &&
			cardInfo.publisher.displayName === 'efeenesc'
		) {
			setDefaultColorScheme('default', beigeIcon);
		} else {
			itemSelected(cardInfo);
		}
	}

	function keyPressed(event: KeyboardEvent) {
		if (event.key === 'Enter') {
			themeSelected(event);
		}
	}

	function itemSelected(ext: VSExtension) {
		abortController = new AbortController();
		resetLoadingBarNoAnim();
		currentProgress = 0;
		downloadProgress = 0;
		downloadProgressObj = { current: 0 };
		startLoadingAnimation();
		applyTheme(ext, (loaded, total) => {
			const progress = parseInt((loaded / total) * 100 + ''); // Working with float in JS is never good. Convert to string then int

			if (downloadProgress > progress)
				// Failsafe
				return;

			downloadProgress = progress;
			setCalculatedGradient(downloadProgress);
		});
	}

	function cancelThemeChange() {
		if (abortController) {
			abortController.abort();
			abortController = null;
			stopLoadingAnimation();
		}
	}

	function resetLoadingBarNoAnim() {
		if (loadingDiv) loadingDiv.style.background = '';
	}

	function startLoadingAnimation() {
		// Kill existing animations
		loadingTweens.forEach((tween) => tween.kill());
		loadingTweens = [];

		if (!shadowContainerDiv || !mainContainerDiv || !loadingContainerDiv || !backgroundDiv)
			return;

		loadingTweens.push(
			gsap.to(shadowContainerDiv, {
				opacity: 0,
				duration: 0.05
			})
		);
		loadingTweens.push(
			gsap.to(mainContainerDiv, {
				translateY: '0.25rem',
				duration: 0.05
			})
		);

		// Fade in the loading container
		loadingTweens.push(
			gsap.to(loadingContainerDiv, {
				opacity: 1,
				duration: 0.05
			})
		);

		// Scale the theme info div
		loadingTweens.push(
			gsap.to(backgroundDiv, {
				opacity: 0,
				duration: 1,
				ease: 'power1.inOut'
			})
		);
	}

	function stopLoadingAnimation() {
		// Kill existing animations
		loadingTweens.forEach((tween) => tween.kill());
		loadingTweens = [];

		if (!mainContainerDiv || !shadowContainerDiv || !loadingContainerDiv || !backgroundDiv)
			return;

		loadingTweens.push(
			gsap.to(mainContainerDiv, {
				translateY: 0,
				duration: 0.05
			})
		);
		loadingTweens.push(
			gsap.to(shadowContainerDiv, {
				opacity: 1,
				duration: 0.05
			})
		);
		loadingTweens.push(
			gsap.to(loadingContainerDiv, {
				opacity: 0,
				duration: 0.5
			})
		);

		// Second animation (scale the theme info div back to 1.0)
		loadingTweens.push(
			gsap.to(backgroundDiv, {
				opacity: 1,
				duration: 1,
				ease: 'power1.inOut'
			})
		);
	}

	function setCalculatedGradient(downloadProgress: number) {
		if (!loadingDiv) return;
		const el = loadingDiv;

		// Kill existing progress animation
		if (progressTween) {
			progressTween.kill();
		}

		progressTween = gsap.to(downloadProgressObj, {
			current: downloadProgress,
			ease: 'power1.out',
			duration: 0.1,
			onUpdate: () => {
				// Throttle DOM updates to reduce repaints
				const progress = Math.round(downloadProgressObj.current);
				if (progress !== currentProgress) {
					currentProgress = progress;
					el.style.setProperty(
						'background',
						`conic-gradient(#3b82f6 ${currentProgress}% 0, transparent 0%)`
					);
				}
			},
			onComplete: () => {
				if (currentProgress === 100) {
					setTimeout(() => {
						stopLoadingAnimation();
					}, 250);
				}
			}
		});
	}

	// Port of the Angular effect(): fetch the icon once version info is present
	$effect(() => {
		if (cardInfo && cardInfo.versions) {
			void getIcon();
		}
	});

	onDestroy(() => {
		cancelThemeChange();

		if (progressTween) {
			progressTween.kill();
		}
		loadingTweens.forEach((tween) => tween.kill());
	});
</script>

<div
	bind:this={mainContainerDiv}
	onclick={themeSelected}
	onkeydown={keyPressed}
	tabindex="0"
	class="group relative size-full cursor-pointer overflow-hidden rounded-2xl transition-all hover:-translate-y-1 active:!translate-y-1"
>
	<div
		bind:this={themeInfoDiv}
		class="relative z-30 flex size-full flex-col overflow-hidden rounded-2xl"
	>
		<!--
			Icon zone: grows into whatever height is left above the text row,
			so the icon and the name never compete for the same box. (The old
			layout gave the icon container the card's full height and pushed
			the text out of the clipped bottom — that was the "names don't
			fit" problem.)
		-->
		<div
			class="flex min-h-0 grow items-center justify-center overflow-hidden p-4 pb-1"
		>
			{#if cardIcon === undefined}
				<div class="size-full rounded-xl bg-system-600"></div>
			{:else if !cardIcon}
				<!-- If extensionIcon is false (therefore the icon doesn't exist): -->
				<div
					class="flex size-full items-center justify-center rounded-xl bg-system-200"
				>
					<MissingIcon class="h-1/2 w-1/2 fill-black stroke-black" />
				</div>
			{:else}
				<!-- If extensionIcon is not false (and is therefore a string per the type definition): -->
				<img
					id="theme_icon"
					draggable={false}
					loading="lazy"
					decoding="async"
					class="block size-full select-none rounded-xl object-contain"
					alt={'Icon for ' + cardInfo.displayName}
					src={cardIcon}
				/>
			{/if}
		</div>

		<!-- START TEXT CONTENT: its own strip pinned to the card's bottom -->
		<div
			class="flex shrink-0 flex-col items-center gap-0.5 px-3 pb-3 pt-1.5 text-center"
		>
			{#if cardInfo.displayName !== undefined}
				<span
					title={cardInfo.displayName}
					class="line-clamp-2 w-full text-[13px] font-semibold leading-snug transition-colors {fgText}"
				>
					{cardInfo.displayName}
				</span>
				<a
					target="_blank"
					href={cardInfo.publisher.publisherName === 'efeenesc'
						? 'https://github.com/efeenesc'
						: 'https://marketplace.visualstudio.com/publishers/' +
							cardInfo.publisher.publisherName}
					class="relative flex w-fit flex-nowrap items-center gap-1 border-b text-[11px] leading-tight {fgAccent} transition-colors hover:border-contrast hover:text-contrast [&_svg]:stroke-accent1 [&_svg]:transition-colors [&_svg]:hover:stroke-contrast"
				>
					<span class="truncate">{cardInfo.publisher.displayName}</span>
					<ArrowUpRight class="aspect-square w-3 shrink-0" />
				</a>
			{:else}
				<div class="block h-8 w-full rounded-lg bg-system-600"></div>
			{/if}
			<!-- END TEXT CONTENT -->
		</div>
	</div>
	<div
		bind:this={backgroundDiv}
		class="absolute left-0 top-0 z-20 size-full transition-colors {bg300} {hover}"
	></div>
	<div
		bind:this={loadingContainerDiv}
		class="absolute bottom-0 left-0 z-10 size-full overflow-hidden rounded-2xl bg-system-300 opacity-0"
	>
		<div bind:this={loadingDiv} id="loading-div" class="size-full blur-xl"></div>
	</div>
	<div
		bind:this={shadowContainerDiv}
		class="pointer-events-none absolute left-0 top-0 z-40 size-full rounded-2xl shadow-light group-active:shadow-dark-inset"
	></div>
</div>