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
	let dragStartPos = 0;
	let objTranslate: { current: number; target: number } = { current: 0, target: 0 };
	const carouselBounds: [number, number] = [90, 2];
	let drawerTween: gsap.core.Tween | undefined;

	function resetMouseVariables() {
		dragStartPos = 0;
	}

	function slideUp() {
		if (darkenedBg) darkenedBg.style.opacity = '0.4';
		if (mainOverlay) mainOverlay.style.pointerEvents = 'auto';

		objTranslate = { current: 100, target: 2 }; // Target 2vh, start at 100vh (bottom of page)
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
		objTranslate.target = 100;
		updateDrawerPosition(300, true, 'power2.in');
	}

	function clickedOutside() {
		isDragging = false;
		slideDown();
	}

	function keyPressed(event: KeyboardEvent) {
		if (event.key === 'Enter') clickedOutside();
	}

	function getDragPosition(e: MouseEvent | TouchEvent): number {
		if (window.TouchEvent && e instanceof TouchEvent) {
			return e.changedTouches[0].clientY;
		} else {
			return (e as MouseEvent).clientY;
		}
	}

	function startDragging(e: MouseEvent | TouchEvent): void {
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

	onMount(() => {
		setOverflowHidden();
		slideUp();

		// NOTE: the Angular original leaked this listener; it is removed on destroy here.
		touchStartHandler = (event: TouchEvent) => startDragging(event);
		window.addEventListener('touchstart', touchStartHandler);

		return () => {
			window.removeEventListener('touchstart', touchStartHandler);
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
	class="pointer-events-none fixed z-30 flex h-screen w-screen items-center justify-center"
>
	<div
		id="drawerMain"
		bind:this={drawerMain}
		class="relative left-0 top-full z-20 flex h-screen w-full select-none flex-col items-center rounded-[2rem] bg-system-900 p-2 text-contrast lg:w-4/5 xl:w-3/5 lg:[&_*]:!text-sm"
	>
		<div class="flex h-[98vh] w-full flex-col overflow-hidden">
			<div
				id="grabberDiv"
				class="mb-2 flex h-[5vh] cursor-grab touch-none select-none justify-end active:cursor-grabbing"
				onmousedown={startDragging}
			>
				<div
					id="grabberImg"
					class="absolute left-1/2 mt-2 h-2 w-1/4 -translate-x-1/2 rounded-full bg-system-300 lg:w-1/5"
				></div>
				<div
					class="aspect-square h-10 cursor-pointer justify-end rounded-full bg-system-600 md:h-12 lg:h-14"
					role="button"
					tabindex="0"
					onkeydown={keyPressed}
					onclick={clickedOutside}
				>
					<XMark class="fill-system-300 [&>svg]:h-full [&>svg]:w-full [&>svg]:p-2" />
				</div>
			</div>
			<div class="mb-2 h-[93vh]">
				{@render content()}
			</div>
		</div>
	</div>

	<div
		bind:this={darkenedBg}
		id="darkenedBg"
		class="fixed left-0 top-0 h-screen w-screen touch-none select-none bg-black opacity-0 transition-all"
		aria-hidden="true"
		onclick={clickedOutside}
	></div>
</div>