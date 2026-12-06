<script lang="ts">
	import gsap from 'gsap';
	import { onDestroy } from 'svelte';
	import LivePhotoIcon from '@icons/LivePhotoIcon.svelte';

	interface Props {
		mainPhotoUrl: string;
		shortVideoUrls?: string[];
		triggerMode?: 'hover' | 'press' | 'both';
		longPressDuration?: number;
		class?: string;
	}

	let {
		mainPhotoUrl,
		shortVideoUrls = undefined,
		triggerMode = 'both',
		longPressDuration = 800,
		class: className = ''
	}: Props = $props();

	let imageRef = $state<HTMLImageElement>();

	let shortVideoShownUrl = $state<string | undefined>(undefined);
	let longPressProgress = $state(0);
	let isLongPressing = $state(false);

	let progressInterval: ReturnType<typeof setInterval> | undefined;
	let fadeInTween: gsap.core.Tween | undefined;
	let fadeOutTween: gsap.core.Tween | undefined;

	const clickOutsideListener = (event: Event) => {
		const root = document.getElementById('live-photo-root');
		if (root && !root.contains(event.target as Node)) {
			onMouseLeave();
		}
	};

	function triggerVideo() {
		if (shortVideoUrls && shortVideoUrls.length) {
			const idx = Math.floor(Math.random() * shortVideoUrls.length);
			shortVideoShownUrl = shortVideoUrls[idx];
		}
	}

	function onVideoLoad() {
		// Fade out image when video is ready
		if (imageRef) {
			if (fadeInTween) fadeInTween.kill();
			fadeInTween = gsap.to(imageRef, {
				opacity: 0,
				duration: 0.3,
				ease: 'power2.out'
			});
		}
	}

	function onMouseEnter() {
		if (
			(triggerMode === 'hover' || triggerMode === 'both') &&
			!shortVideoShownUrl
		) {
			startTimer();
			addClickOutsideListener();
		}
	}

	function onMouseLeave() {
		if (
			(triggerMode === 'hover' || triggerMode === 'both') &&
			!shortVideoShownUrl
		) {
			stopTimer();
			removeClickOutsideListener();
		}
	}

	function onPointerDown(event: PointerEvent) {
		if (
			(triggerMode === 'press' || triggerMode === 'both') &&
			!shortVideoShownUrl
		) {
			event.preventDefault();
			startTimer();
		}
	}

	function onPointerUp(event: PointerEvent) {
		if (
			(triggerMode === 'press' || triggerMode === 'both') &&
			!shortVideoShownUrl
		) {
			event.preventDefault();
			stopTimer();
		}
	}

	function onPointerLeave() {
		if (
			(triggerMode === 'press' || triggerMode === 'both') &&
			!shortVideoShownUrl
		) {
			stopTimer();
		}
	}

	function startTimer() {
		if (isLongPressing) return;
		isLongPressing = true;
		longPressProgress = 0;

		const startTime = Date.now();
		progressInterval = window.setInterval(() => {
			const elapsed = Date.now() - startTime;
			const progress = Math.min(elapsed / longPressDuration, 1);
			longPressProgress = progress;

			if (progress >= 1) {
				completeTimer();
			}
		}, 16); // ~60fps
	}

	function stopTimer() {
		isLongPressing = false;
		longPressProgress = 0;

		if (progressInterval) {
			clearInterval(progressInterval);
			progressInterval = undefined;
		}
	}

	function completeTimer() {
		stopTimer();
		triggerVideo();
	}

	function videoEnded() {
		// Fade image back in when video ends
		if (imageRef) {
			if (fadeOutTween) fadeOutTween.kill();
			fadeOutTween = gsap.to(imageRef, {
				opacity: 1,
				duration: 0.3,
				ease: 'power2.out',
				onComplete: () => {
					shortVideoShownUrl = undefined;
				}
			});
		}
	}

	function addClickOutsideListener() {
		removeClickOutsideListener();
		document.addEventListener('click', clickOutsideListener, true);
		document.addEventListener('touchstart', clickOutsideListener, true);
	}

	function removeClickOutsideListener() {
		// onDestroy also runs during SSR teardown in Svelte 5 — guard DOM access.
		if (typeof document === 'undefined') return;
		document.removeEventListener('click', clickOutsideListener, true);
		document.removeEventListener('touchstart', clickOutsideListener, true);
	}

	onDestroy(() => {
		stopTimer();
		removeClickOutsideListener();
		if (fadeInTween) fadeInTween.kill();
		if (fadeOutTween) fadeOutTween.kill();
	});
</script>

<!--
	Port of the Angular component host (`:host { width: 100%; height: 100% }`):
	a sizing wrapper that receives the classes passed at the usage site
	(`h-fit max-h-fit max-w-[85vw] sm:max-w-[300px]`). The aspect-square box
	inside is the in-flow content, so `fit-content` heights resolve to the
	square — mirroring Angular, where the host wraps the template root.
-->
<div id="live-photo-root" class="{className}" style="width: 100%; height: 100%">
	<div
		class="relative z-10 aspect-square scale-100 touch-manipulation select-none overflow-hidden rounded-3xl bg-system-300 transition-all hover:scale-105"
		style="-webkit-touch-callout: none"
		tabindex="0"
		onmouseenter={onMouseEnter}
		onmouseleave={onMouseLeave}
		onpointerdown={onPointerDown}
		onpointerup={onPointerUp}
		onpointerleave={onPointerLeave}
		onkeydown={triggerVideo}
	>
		{#if shortVideoShownUrl}
			<video
				src={shortVideoShownUrl}
				muted
				autoplay
				playsinline
				onloadedmetadata={(e) => {
					(e.currentTarget as HTMLVideoElement).muted = true;
					(e.currentTarget as HTMLVideoElement).playsInline = true;
					(e.currentTarget as HTMLVideoElement).play();
				}}
				onended={videoEnded}
				onplaying={onVideoLoad}
				class="absolute inset-0 size-full rounded-3xl object-cover"
			></video>
		{/if}

		<div
			class="absolute left-1/2 top-2 z-20 flex -translate-x-1/2 gap-2 rounded-full bg-accent1/50 p-1 px-2 backdrop-blur"
		>
			<LivePhotoIcon class="aspect-square h-6 [&_path]:fill-white" />
			<span class="text-white">LIVE</span>
		</div>

		{#if isLongPressing}
			<div
				class="pointer-events-none absolute inset-0 z-20"
				style="background: linear-gradient(to right, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0.4) {longPressProgress * 100}%, transparent {longPressProgress * 100 + 5}%)"
			></div>
		{/if}
		<img
			bind:this={imageRef}
			src={mainPhotoUrl}
			draggable={false}
			class="absolute left-0 top-0 z-10 size-full object-cover"
			alt="Efe Enes Çamcı"
		/>
	</div>
</div>