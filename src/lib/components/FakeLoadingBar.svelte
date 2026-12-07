<script lang="ts">
	import gsap from 'gsap';
	import { onMount } from 'svelte';
	import { fakeLoadingBarService } from '#lib/services/fake-loading-bar.js';

	let loadingBar = $state<HTMLDivElement>();
	let showLoading = $state(true);
	let loadingProgress = $state(0);
	let stopLoadingTimeout: ReturnType<typeof setTimeout> | null = null;
	let loadingTween: gsap.core.Tween | undefined;

	function showLoadingBar() {
		if (loadingBar) {
			if (loadingTween?.isActive()) {
				gsap.killTweensOf(loadingTween);
			}

			loadingBar.style.opacity = '1';
			loadingBar.style.width = '';
		}
	}

	function updateLoadingBar(progress: number) {
		if (!loadingBar) return;
		if (loadingTween?.isActive()) {
			gsap.killTweensOf(loadingTween);
		}

		loadingTween = gsap.to(loadingBar, {
			width: progress + '%',
			duration: 0.5,
			ease: 'expo.inOut'
		});
	}

	function hideLoadingBar() {
		if (!loadingBar) return;
		if (loadingTween?.isActive()) {
			gsap.killTweensOf(loadingTween);
		}

		loadingTween = gsap.to(loadingBar, {
			opacity: 0,
			duration: 0.5,
			ease: 'expo.inOut'
		});
	}

	// Port of the Angular effects()
	$effect(() => {
		updateLoadingBar(loadingProgress);
	});

	$effect(() => {
		if (showLoading) {
			showLoadingBar();
		} else {
			hideLoadingBar();
		}
	});

	onMount(() => {
		const unsubState = fakeLoadingBarService.state.subscribe((state) => {
			if (state === 'started') {
				showLoading = true;
				if (stopLoadingTimeout) {
					clearTimeout(stopLoadingTimeout);
					stopLoadingTimeout = null;
				}
			} else {
				clearTimeout(stopLoadingTimeout as unknown as number);
				stopLoadingTimeout = setTimeout(() => {
					showLoading = false;
				}, 100);
			}
		});

		const unsubValue = fakeLoadingBarService.value.subscribe((val) => {
			loadingProgress = val;
		});

		return () => {
			unsubState();
			unsubValue();
			if (stopLoadingTimeout) clearTimeout(stopLoadingTimeout);
			if (loadingTween?.isActive()) gsap.killTweensOf(loadingTween);
		};
	});
</script>

<div bind:this={loadingBar} class="fixed left-0 top-0 z-50 h-1 bg-accent1"></div>