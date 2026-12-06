<script lang="ts">
	import type { Snippet } from 'svelte';
	import gsap from 'gsap';
	import { onMount, onDestroy } from 'svelte';
	import XMark from '@icons/XMark.svelte';
	import { setOverflowHidden, removeOverflowHidden } from '@directives/overflow';

	interface Props {
		onClosed?: () => void;
		content: Snippet;
	}

	let { onClosed, content }: Props = $props();

	let drawerMain = $state<HTMLDivElement>();
	let mainOverlay = $state<HTMLDivElement>();
	let darkenedBg = $state<HTMLDivElement>();

	let isDragging = false;
	let isDesktop = false;
	let dragStartPos = 0;
	let objTranslate: { current: number; target: number } = { current: 0, target: 0 };
	// Mobile sheet metrics, in vh: rest position (0 = sheet bottom-anchored
	// at its natural spot), and the drag distance past which release dismisses.
	const carouselBounds: [number, number] = [48, 0];
	let drawerTween: gsap.core.Tween | undefined;

	function resetMouseVariables() {
		dragStartPos = 0;
	}

	function slideUp() {
		if (darkenedBg) darkenedBg.style.opacity = '0.4';
		if (mainOverlay) mainOverlay.style.pointerEvents = 'auto';

		if (isDesktop) {
			// Centered dialog: settle in with a soft fade + rise.
			objTranslate = { current: 0, target: 0 };
			if (!drawerMain) return;
			if (drawerTween) drawerTween.kill();
			drawerTween = gsap.fromTo(
				drawerMain,
				{ opacity: 0, y: 24, scale: 0.97 },
				{ opacity: 1, y: 0, scale: 1, duration: 0.4, ease: 'power3.out' }
			);
			return;
		}

		objTranslate = { current: 100, target: carouselBounds[1] }; // Start fully below the viewport
		updateDrawerPosition(600, false, 'expo.out');
	}

	function closeOverlay() {
		if (darkenedBg) darkenedBg.style.removeProperty('opacity');
		if (mainOverlay) mainOverlay.style.removeProperty('pointer-events');

		if (document.body.style.overflow === 'hidden') {
			removeOverflowHidden();
		}
	}

	function slideDown() {
		if (isDesktop) {
			closeOverlay();
			if (!drawerMain) {
				onClosed?.();
				return;
			}
			if (drawerTween) drawerTween.kill();
			drawerTween = gsap.to(drawerMain, {
				opacity: 0,
				y: 16,
				scale: 0.97,
				duration: 0.22,
				ease: 'power2.in',
				onComplete: () => onClosed?.()
			});
			return;
		}

		objTranslate.target = 100;
		updateDrawerPosition(300, true, 'power2.in');
	}

	function clickedOutside() {
		isDragging = false;
		slideDown();
	}

	function getDragPosition(e: MouseEvent | TouchEvent): number {
		if (window.TouchEvent && e instanceof TouchEvent) {
			return e.changedTouches[0].clientY;
		} else {
			return (e as MouseEvent).clientY;
		}
	}

	function startDragging(e: MouseEvent | TouchEvent): void {
		if (isDesktop) return; // Drag-to-dismiss is a touch/small-screen affordance
		if (
			(e.target as HTMLDivElement).id !== 'grabberDiv' &&
			(e.target as HTMLDivElement).id !== 'grabberImg'
		) {
			return;
		}

		if (isDragging) return;

		bindOnMouseClickEvents();

		resetMouseVariables();
		dragStartPos = getDragPosition(e);

		isDragging = true;
	}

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

	const drag = (e: MouseEvent | TouchEvent) => {
		if (!isDragging) return;

		const offsetY = getDragPosition(e);
		const dragDistance = offsetY - dragStartPos;

		const vhMovement = (dragDistance / window.innerHeight) * 100;
		objTranslate.target += vhMovement;

		objTranslate.target = Math.min(
			Math.max(objTranslate.target, carouselBounds[1]),
			100
		); // Clamp position

		dragStartPos = offsetY;

		const closeAfter = objTranslate.target > carouselBounds[0];
		isDragging = !closeAfter;

		updateDrawerPosition(50, closeAfter, '');
	};

	const stopDragging = () => {
		if (!isDragging) return;
		isDragging = false;

		unbindOnMouseClickEvents();

		const closeAfter = objTranslate.target > carouselBounds[0];
		objTranslate.target = closeAfter ? 100 : carouselBounds[1];

		resetMouseVariables();
		updateDrawerPosition(1000, closeAfter, 'expo.out');
	};

	function updateDrawerPosition(
		duration: number,
		closeAfter = false,
		easing = 'sine.inOut'
	): void {
		if (closeAfter) closeOverlay();

		if (drawerTween) drawerTween.kill();

		drawerTween = gsap.to(objTranslate, {
			current: Math.min(
				Math.max(objTranslate.target, carouselBounds[1]),
				100
			), // Clamp position
			duration: duration / 1000,
			ease: easing,
			onUpdate: () => {
				if (drawerMain)
					drawerMain.style.top = objTranslate.current + 'vh';
			},
			onComplete: () => {
				if (closeAfter) {
					onClosed?.();
					resetMouseVariables();
				}
			}
		});
	}

	let touchStartHandler: (event: TouchEvent) => void;
	let escHandler: (event: KeyboardEvent) => void;

	onMount(() => {
		isDesktop = window.matchMedia('(min-width: 1024px)').matches;

		setOverflowHidden();
		slideUp();

		// NOTE: the Angular original leaked this listener; it is removed on destroy here.
		touchStartHandler = (event: TouchEvent) => startDragging(event);
		window.addEventListener('touchstart', touchStartHandler);

		escHandler = (event: KeyboardEvent) => {
			if (event.key === 'Escape') clickedOutside();
		};
		window.addEventListener('keydown', escHandler);

		return () => {
			window.removeEventListener('touchstart', touchStartHandler);
			window.removeEventListener('keydown', escHandler);
			unbindOnMouseClickEvents();
			if (drawerTween) drawerTween.kill();
		};
	});

	onDestroy(() => {
		if (drawerTween) drawerTween.kill();
	});
</script>

<div
	bind:this={mainOverlay}
	id="mainOverlay"
	class="pointer-events-none fixed inset-0 z-30 flex h-screen w-screen items-end justify-center lg:items-center lg:p-6"
>
	<div
		id="drawerMain"
		bind:this={drawerMain}
		role="dialog"
		aria-modal="true"
		aria-labelledby="drawer-title"
		class="relative top-[100vh] z-20 flex h-[88vh] w-full select-none flex-col overflow-hidden rounded-t-[2rem] bg-system-900 text-contrast lg:top-auto lg:h-[78vh] lg:w-[min(56rem,92vw)] lg:rounded-3xl lg:shadow-deep lg:ring-1 lg:ring-black/10 dark:ring-white/10"
	>
		<!-- Drag grabber: small screens only -->
		<div
			id="grabberDiv"
			class="flex h-8 shrink-0 cursor-grab touch-none select-none justify-center active:cursor-grabbing lg:hidden"
			onmousedown={startDragging}
		>
			<div
				id="grabberImg"
				class="mt-3 h-1.5 w-16 rounded-full bg-system-300"
			></div>
		</div>

		<!-- Header -->
		<div
			class="flex shrink-0 items-center justify-between gap-3 border-b border-black/5 px-5 pb-3 lg:px-6 lg:pb-4 dark:border-white/10"
		>
			<div class="flex flex-col gap-0.5">
				<h2 id="drawer-title" class="text-base font-bold lg:text-lg">
					Themes
				</h2>
				<p class="text-xs opacity-60">
					Pick a theme from the VS Code marketplace
				</p>
			</div>
			<button
				type="button"
				class="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-system-700 ring-1 ring-black/10 transition-all hover:bg-system-600 hover:ring-black/20 active:scale-95 dark:ring-white/10 dark:hover:ring-white/20"
				aria-label="Close theme picker"
				onclick={clickedOutside}
			>
				<XMark class="h-4 w-4 fill-system-200" />
			</button>
		</div>

		<!-- Content -->
		<div
			class="min-h-0 w-full flex-1 overflow-hidden px-4 pb-5 lg:px-6 lg:pb-6"
		>
			{@render content()}
		</div>
	</div>

	<div
		bind:this={darkenedBg}
		id="darkenedBg"
		class="fixed left-0 top-0 h-screen w-screen touch-none select-none bg-black opacity-0 backdrop-blur-sm transition-all"
		aria-hidden="true"
		onclick={clickedOutside}
	></div>
</div>