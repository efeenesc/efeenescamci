<script lang="ts">
	import gsap from 'gsap';
	import { onMount, onDestroy } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { windowService, type WindowSize } from '@services/window';
	import { portalHeaderHeight } from '@stores/portal';
	import { correctOverflow } from '@directives/overflow';
	import SiteLogo from '@icons/SiteLogo.svelte';
	import VsSearch from './VsSearch.svelte';
	import MiniToc from './MiniToc.svelte';

	let { onThemeButtonClicked }: { onThemeButtonClicked?: () => void } = $props();

	let topbar = $state<HTMLDivElement>();
	let sitelogo = $state<HTMLDivElement>();
	let placeholder = $state<HTMLDivElement>();

	let topbarScrollProgress = $state(1);
	let mobileMode = $state(false);
	let applyBackground = $state(false);
	let applyBackgroundBlur = $state(false);

	let minScrollY = 0;
	let maxScrollY = 200;
	let backgroundApplyScrollYTarget = 400;

	let topBarTween: gsap.core.Tween | undefined;
	let lastProgress = -1;

	// Logo dragging properties
	let isDragging = false;
	let initialPos:
		| {
				x: number;
				y: number;
				h: number;
				w: number;
				offset: { x: number; y: number };
		  }
		| undefined;

	// Logo animation properties
	let restoreTween: gsap.core.Tween | undefined;
	let clickAnimationTween: gsap.core.Tween | undefined;

	let unsubs: (() => void)[] = [];
	let portalHeightUnsub: (() => void) | undefined;

	function setIsDragging(v: boolean) {
		isDragging = v;
		// Safari fix - do not use .style here for user-select
		if (v) document.body.classList.add('select-none');
		else document.body.classList.remove('select-none');
	}

	function emitThemeBarClickedEvent() {
		onThemeButtonClicked?.();
	}

	function trackScroll(newYval: number) {
		if (newYval < minScrollY) {
			return;
		}

		let newProgress: number;
		if (newYval > maxScrollY) {
			newProgress = 0;
		} else {
			newProgress = 1 - newYval / maxScrollY;
		}

		if (Math.abs(newProgress - lastProgress) < 0.01) {
			return;
		}

		topbarScrollProgress = newProgress;
		lastProgress = newProgress;
		playNewTopBarAnimation(newProgress);
	}

	// This relies on the window size to determine whether the user is on mobile or not.
	// If on mobile, a different top bar will be shown.
	function setTopBarMode(newWndSize: WindowSize) {
		mobileMode = newWndSize.x < 768 ? true : false;
	}

	function playNewTopBarAnimation(progress: number) {
		const baseHeight = 5;
		const extraHeight = progress * 5;
		const finalHeight = baseHeight + extraHeight;
		const newHeight = finalHeight + 'vh';

		if (topBarTween) {
			topBarTween.kill();
		}

		if (!topbar || !sitelogo) return;

		topBarTween = gsap.to([topbar, sitelogo], {
			height: newHeight,
			duration: 0.3,
			ease: 'elastic.out(1.2, 1)'
		});
	}

	// Logo dragging methods
	function bindOnMouseClickEvents() {
		window.addEventListener('mousemove', drag, { passive: true });
		window.addEventListener('touchmove', drag, { passive: true });
		window.addEventListener('mouseup', stopDragging);
		window.addEventListener('touchend', stopDragging);
	}

	function unbindOnMouseClickEvents() {
		window.removeEventListener('mousemove', drag);
		window.removeEventListener('touchmove', drag);
		window.removeEventListener('mouseup', stopDragging);
		window.removeEventListener('touchend', stopDragging);
	}

	function applyPlaceholderHeight() {
		if (!placeholder || !sitelogo) return;

		const { x, y, height, width } = placeholder.getBoundingClientRect();
		initialPos = { x, y, h: height, w: width, offset: { x: 0, y: 0 } };

		// Position SVG absolutely within the container instead of fixed
		sitelogo.style.left = x + 'px';
		sitelogo.style.top = y + 'px';
		sitelogo.style.height = height + 'px';
	}

	function getDragPosition(
		e: MouseEvent | TouchEvent
	): { x: number; y: number } {
		if (window.TouchEvent && e instanceof TouchEvent) {
			return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
		} else {
			return { x: (e as MouseEvent).clientX, y: (e as MouseEvent).clientY };
		}
	}

	function startDragging(event: MouseEvent | PointerEvent) {
		bindOnMouseClickEvents();
		if (isDragging) return;
		setIsDragging(true);
		if (initialPos) initialPos.offset = { x: event.offsetX, y: event.offsetY };
	}

	const drag = (event: MouseEvent | TouchEvent) => {
		if (!isDragging || !initialPos || !sitelogo) return;

		const { x, y } = getDragPosition(event);

		// Calculate position relative to the initial container position
		const relativeX = x - initialPos.x - initialPos.offset.x;
		const relativeY = y - initialPos.y - initialPos.offset.y;

		gsap.to(sitelogo, {
			x: relativeX,
			y: relativeY,
			duration: 0.1
		});
	};

	const stopDragging = () => {
		unbindOnMouseClickEvents();
		if (!isDragging) return;
		setIsDragging(false);

		if (sitelogo)
			gsap.to(sitelogo, {
				x: 0,
				y: 0,
				duration: 0.8,
				ease: 'elastic.out(0.5, 0.5)'
			});

		if (initialPos) initialPos.offset = { x: 0, y: 0 };
	};

	// Logo interaction methods
	function onClick() {
		playClickAnimation();
		if (page.url.pathname !== '/') goto('/');
	}

	function onMouseOver() {
		if (!clickAnimationTween?.isActive()) playHoverAnimation();
	}

	function keyPressed(event: KeyboardEvent) {
		if (event.key === 'Enter') onClick();
	}

	function playClickAnimation() {
		if (clickAnimationTween) clickAnimationTween.kill();
		if (!sitelogo) return;

		clickAnimationTween = gsap.to(sitelogo, {
			scale: 0.8,
			rotateZ: (Math.random() - 0.5) * 100, // Rotate different amounts to the left or right
			duration: 0.1,
			ease: 'power2.out',
			onComplete: () => {
				restoreLogoPos();
			}
		});
	}

	function restoreLogoPos() {
		if (restoreTween) restoreTween.kill();
		if (!sitelogo) return;

		restoreTween = gsap.to(sitelogo, {
			scale: 1,
			rotateZ: 0,
			duration: 0.25,
			ease: 'power2.in'
		});
	}

	function playHoverAnimation() {
		if (restoreTween?.isActive()) return;
		if (!sitelogo) return;

		gsap.to(sitelogo, {
			scale: 1.05,
			duration: 0.15,
			ease: 'power2.inOut'
		});
	}

	onMount(() => {
		unsubs.push(
			windowService.scrollObservable.subscribe((newYval) => {
				trackScroll(newYval);
				const target = backgroundApplyScrollYTarget;
				if (applyBackgroundBlur && newYval < 50) {
					applyBackgroundBlur = false;
				} else if (!applyBackgroundBlur && newYval > 50) {
					applyBackgroundBlur = true;
				}
				if (applyBackground && newYval < target) {
					applyBackground = false;
				} else if (!applyBackground && newYval > target) {
					applyBackground = true;
				}
			})
		);
		unsubs.push(
			windowService.sizeObservable.subscribe((newWndSize) => {
				setTopBarMode(newWndSize);
				applyPlaceholderHeight();
			})
		);

		// The background is applied once the user scrolls past the portal (hero) content
		portalHeightUnsub = portalHeaderHeight.subscribe((scrollTarget) => {
			if (scrollTarget > 0) {
				backgroundApplyScrollYTarget = scrollTarget;
			}
		});

		setTopBarMode(windowService.getWindowSize());

		// Initialize logo positioning
		applyPlaceholderHeight();

		return () => {
			unsubs.forEach((un) => un());
			portalHeightUnsub?.();
			if (topBarTween) {
				topBarTween.kill();
			}
			if (restoreTween) {
				restoreTween.kill();
			}
			if (clickAnimationTween) {
				clickAnimationTween.kill();
			}
			unbindOnMouseClickEvents();
			document.body.classList.remove('select-none');
		};
	});

	onDestroy(() => {
		unbindOnMouseClickEvents();
	});
</script>

<div class="h-[10vh] w-full"></div>
<div
	id="topbar"
	bind:this={topbar}
	class="fixed left-1/2 top-0 z-10 my-1 ml-[-50%] mt-2 flex h-[10vh] w-full justify-center px-2 text-inverse"
>
	<div class="flex size-full justify-between px-1 xs:w-4/5 md:w-3/5 lg:w-1/2 xl:w-2/5">
		<div
			bind:this={placeholder}
			class="block aspect-square h-full w-auto rounded-full"
		></div>
		<div
			bind:this={sitelogo}
			onmousedown={startDragging}
			onpointerdown={startDragging}
			onmouseover={onMouseOver}
			onmouseleave={restoreLogoPos}
			onclick={onClick}
			onfocus={onMouseOver}
			onkeydown={keyPressed}
			tabindex="0"
			class="fixed aspect-square w-fit touch-none select-none rounded-full bg-theme-600 fill-black p-1 shadow-light hover:cursor-pointer focus:outline-0 focus-visible:outline-1 dark:fill-white"
		>
			<SiteLogo />
		</div>

		{#if mobileMode}
			<div class="h-full w-fit max-w-fit transition-all">
				<MiniToc
					class="flex w-min overflow-hidden rounded-full bg-theme-600 shadow-light"
					show={applyBackground}
				/>
			</div>
		{/if}

		<div
			class="mr-1 h-full rounded-full bg-theme-600 pr-4 shadow-light transition-[transform] hover:scale-105 active:scale-95 [&_span]:text-contrast"
			use:correctOverflow={{ padBy: 11 }}
		>
			<VsSearch
				class="flex h-full w-fit text-white"
				animationSeekAt={topbarScrollProgress}
				onClicked={emitThemeBarClickedEvent}
			/>
		</div>
	</div>
</div>