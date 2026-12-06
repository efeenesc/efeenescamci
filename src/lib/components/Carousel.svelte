<script lang="ts">
	import type { Snippet } from 'svelte';
	import gsap from 'gsap';
	import { onMount, onDestroy } from 'svelte';

	interface Props {
		content: Snippet;
	}

	let { content }: Props = $props();

	interface MousePosition {
		x: number;
		time: number;
	}

	let carousel = $state<HTMLDivElement>();
	let contentDiv = $state<HTMLDivElement>();

	let isDragging = false;
	let dragStartPos = 0;
	let translatePos = 0;
	let elTranslatePos: { current: number } = { current: 0 };
	let carouselRect!: DOMRect;
	let carouselBounds: [number, number] = [0, 0];
	let currentMousePos: MousePosition | null = { x: 0, time: 0 };
	let prevMousePos: MousePosition | null = { x: 0, time: 0 };
	let carouselTween: gsap.core.Tween | undefined;
	let supressClick = false;

	let resizeHandler: () => void;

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

	function onWindowSizeChange() {
		if (!carousel || !contentDiv) return;
		carouselRect = carousel.getBoundingClientRect();
		carouselBounds = [contentDiv.clientWidth * 0.9, 0];
	}

	function getDragPosition(e: MouseEvent | TouchEvent): number {
		if (window.TouchEvent && e instanceof TouchEvent) {
			return e.changedTouches[0].clientX - carouselRect.left;
		} else {
			return (e as MouseEvent).clientX - carouselRect.left;
		}
	}

	function setPrevMousePosition(x: number, time: number): void {
		if (currentMousePos) prevMousePos = { ...currentMousePos };

		currentMousePos = { x, time };
	}

	function clearMousePosition() {
		prevMousePos = null;
		currentMousePos = null;
	}

	function startDragging(e: MouseEvent | TouchEvent): void {
		if (isDragging) return;
		bindOnMouseClickEvents();
		isDragging = true;
		clearMousePosition();

		const currentTime = performance.now();
		dragStartPos = getDragPosition(e);
		setPrevMousePosition(dragStartPos, currentTime);
	}

	const drag = (e: MouseEvent | TouchEvent) => {
		if (!isDragging) return;
		supressClick = true;

		const offsetX = getDragPosition(e);
		const currentTime = performance.now();
		const dragDistance = offsetX - dragStartPos;

		translatePos += dragDistance;
		dragStartPos = offsetX;

		updateCarouselPosition(150);
		setPrevMousePosition(offsetX, currentTime);
	};

	const stopDragging = () => {
		if (!isDragging) return;
		unbindOnMouseClickEvents();
		isDragging = false;
		setTimeout(() => (supressClick = false), 0);

		if (prevMousePos === null || currentMousePos === null) return;

		const { x: curX, time: curTime } = currentMousePos;
		const { x: prevX, time: prevTime } = prevMousePos;

		const dt = curTime - prevTime;
		const dx = curX - prevX;

		const vel = Math.round((dx / dt) * 100);
		translatePos += vel;
		translatePos = Math.max(
			Math.min(translatePos, carouselBounds[1]),
			-carouselBounds[0]
		);

		updateCarouselPosition(750);
	};

	function onClick(e: MouseEvent | TouchEvent): void {
		if (supressClick) {
			e.stopImmediatePropagation();
			e.preventDefault();
		}
	}

	function updateCarouselPosition(duration: number): void {
		if (carouselTween) carouselTween.kill();

		carouselTween = gsap.to(elTranslatePos, {
			current: translatePos,
			duration: duration / 1000, // Convert milliseconds to seconds
			ease: 'expo.out',
			onUpdate: () => {
				if (!carousel) return;
				const newStyle = `translateX(${elTranslatePos.current}px)`;
				gsap.set(carousel, {
					transform: newStyle,
					webkitTransform: newStyle
				});
			}
		});
	}

	onMount(() => {
		resizeHandler = () => onWindowSizeChange();
		window.addEventListener('resize', resizeHandler);

		carousel?.addEventListener('touchstart', (event: MouseEvent | TouchEvent) =>
			startDragging(event)
		);
		carousel?.addEventListener(
			'click',
			(event: MouseEvent | TouchEvent) => onClick(event),
			true
		);

		onWindowSizeChange();

		return () => {
			window.removeEventListener('resize', resizeHandler);
			unbindOnMouseClickEvents();
			if (carouselTween) carouselTween.kill();
		};
	});

	onDestroy(() => {
		if (carouselTween) carouselTween.kill();
	});
</script>

<div
	bind:this={carousel}
	class="flex h-full cursor-grab select-none flex-col will-change-transform active:cursor-grabbing"
	onmousedown={startDragging}
	ontouchstart={startDragging}
>
	<div
		bind:this={contentDiv}
		class="grid w-max auto-cols-[30vh] grid-flow-col gap-2 rounded-2xl bg-gradient-to-tl from-theme-300 to-theme-900 p-2 shadow-md lg:auto-cols-[30vh] lg:gap-5"
	>
		{@render content()}
	</div>
</div>