<script lang="ts">
	import gsap from 'gsap';
	import { onMount, onDestroy } from 'svelte';
	import { browser } from '$app/environment';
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

	// The bar ships in the SSR bytes (so the logo is visible and the layout
	// never jumps when JS lands), but stays inert until the client takes over
	// — "visible, yet not interactable when JS isn't present".
	let uiReady = $state(false);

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
		// Rest height is 7vh (5 + 2 at progress 1), shrinking to 5vh once
		// the user scrolls past the hero. Keep in sync with the h-[7vh]
		// classes on the bar and its spacer, and the hero's -translate-y.
		const baseHeight = 5;
		const extraHeight = progress * 2;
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
		// onDestroy also fires at the end of SSR rendering, where window
		// doesn't exist — and no listeners were ever bound server-side.
		if (!browser) return;
		window.removeEventListener('mousemove', drag);
		window.removeEventListener('touchmove', drag);
		window.removeEventListener('mouseup', stopDragging);
		window.removeEventListener('touchend', stopDragging);
	}

	function recordPlaceholderPosition() {
		if (!placeholder) return;

		const { x, y, height, width } = placeholder.getBoundingClientRect();
		initialPos = { x, y, h: height, w: width, offset: { x: 0, y: 0 } };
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
				recordPlaceholderPosition();
			})
		);

		// The background is applied once the user scrolls past the portal (hero) content
		portalHeightUnsub = portalHeaderHeight.subscribe((scrollTarget) => {
			if (scrollTarget > 0) {
				backgroundApplyScrollYTarget = scrollTarget;
			}
		});

		setTopBarMode(windowService.getWindowSize());

		// Cache the drag reference rect (the logo's placement is pure CSS now)
		recordPlaceholderPosition();

		// Hydration complete: the bar's controls become interactable.
		uiReady = true;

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

<!--
	Ships in the SSR bytes so the logo is visible immediately and the 7vh
	spacer reserves its space before hydration (no layout jump). inert until
	the client mounts: the bar renders, but its controls ignore input until
	JS is actually there to handle it.
-->
<div inert={!uiReady}>
	<div class="h-[7vh] w-full"></div>
	<div
		id="topbar"
		bind:this={topbar}
		class="fixed left-1/2 top-0 z-10 my-1 ml-[-50%] mt-2 flex h-[7vh] w-full text-inverse"
	>
		<!--
			Same width recipe as #main (the content grid's center column,
			capped at max-w-3xl): logo and indicator land on the same
			vertical lines as the page content at every breakpoint.
		-->
		<div
			class="relative mx-auto flex size-full max-w-3xl items-center justify-between px-3 xs:w-[80%] md:w-[60%] lg:w-[50%] xl:w-[40%]"
		>
			<div
				bind:this={placeholder}
				class="block aspect-square h-full w-auto rounded-full"
			></div>
			<!--
				The badge keeps a thin ring so its edge stays readable against
				the ripple texture (and against the page background once
				scrolled), instead of melting into the hero surface.
				Positioned with pure CSS over the placeholder (same box), so
				it is correctly placed in the very first SSR frame — no JS
				needed for geometry. The scroll tween still animates its
				height; gsap transforms (drag/click/hover) compose on top.
			-->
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
				class="absolute left-3 top-0 aspect-square h-[7vh] touch-none select-none rounded-full bg-theme-600 fill-black p-1 ring-1 ring-black/10 shadow-light hover:cursor-pointer focus:outline-0 focus-visible:outline-1 dark:fill-white dark:ring-white/10"
			>
				<SiteLogo />
			</div>

		{#if mobileMode}
			<div class="h-full w-fit max-w-fit transition-all">
				<MiniToc
					class="flex w-min overflow-hidden rounded-full bg-theme-600 ring-1 ring-black/10 shadow-light dark:ring-white/10"
					show={applyBackground}
				/>
			</div>
		{/if}

		<!--
			The theme indicator keeps a readable fixed height instead of
			stretching to the (animated) bar height: big enough for the
			theme name to scan at a glance, at rest and while scrolling.
		-->
		<div
			class="flex h-11 items-center self-center rounded-full bg-theme-600 p-1 pl-1.5 pr-4 text-sm text-contrast ring-1 ring-black/10 shadow-light transition-transform hover:scale-105 active:scale-95 sm:h-12 dark:ring-white/10"
			use:correctOverflow={{ padBy: 11 }}
		>
			<VsSearch
				class="flex h-full w-fit items-center"
				animationSeekAt={topbarScrollProgress}
				onClicked={emitThemeBarClickedEvent}
			/>
		</div>
	</div>
</div>
</div>