<script lang="ts">
	import type { Snippet } from 'svelte';
	import gsap from 'gsap';
	import { onMount } from 'svelte';
	import XMark from '#lib/icons/XMark.svelte';
	import { setOverflowHidden, removeOverflowHidden } from '#lib/directives/overflow.js';

	interface Props {
		onClosed?: () => void;
		label: string;
		content: Snippet;
	}

	let { onClosed, label, content }: Props = $props();

	let panel = $state<HTMLDivElement>();
	let backdrop = $state<HTMLDivElement>();

	let side = $state(true);
	let closing = false;
	let reducedMotion = false;
	let returnFocusTo: HTMLElement | null = null;

	let dragStartY = 0;
	let dragOffset = 0;
	let dragging = false;

	const duration = (s: number) => (reducedMotion ? 0 : s);

	function open() {
		if (!panel || !backdrop) return;
		gsap.to(backdrop, { opacity: 1, duration: duration(0.25) });
		gsap.to(panel, { xPercent: 0, yPercent: 0, duration: duration(0.45), ease: 'expo.out' });
	}

	function close() {
		if (closing || !panel || !backdrop) return;
		closing = true;
		gsap.to(backdrop, { opacity: 0, duration: duration(0.2) });
		gsap.to(panel, {
			...(side ? { xPercent: 100 } : { yPercent: 100, y: 0 }),
			duration: duration(0.25),
			ease: 'power2.in',
			onComplete: () => onClosed?.()
		});
	}

	function onGrabStart(e: PointerEvent) {
		if (side) return;
		dragging = true;
		dragStartY = e.clientY;
		dragOffset = 0;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}

	function onGrabMove(e: PointerEvent) {
		if (!dragging || !panel) return;
		dragOffset = Math.max(0, e.clientY - dragStartY);
		gsap.set(panel, { y: dragOffset });
	}

	function onGrabEnd() {
		if (!dragging || !panel) return;
		dragging = false;
		if (dragOffset > panel.offsetHeight * 0.25) {
			close();
		} else {
			gsap.to(panel, { y: 0, duration: duration(0.35), ease: 'expo.out' });
		}
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') close();
	}

	onMount(() => {
		side = window.matchMedia('(min-width: 768px)').matches;
		reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		returnFocusTo = document.activeElement as HTMLElement | null;

		if (panel) gsap.set(panel, side ? { xPercent: 100 } : { yPercent: 100 });
		setOverflowHidden();
		requestAnimationFrame(() => {
			open();
			panel?.focus({ preventScroll: true });
		});

		return () => {
			if (panel) gsap.killTweensOf(panel);
			if (backdrop) gsap.killTweensOf(backdrop);
			removeOverflowHidden();
			returnFocusTo?.focus?.({ preventScroll: true });
		};
	});
</script>

<svelte:window onkeydown={onKeydown} />

<div class="fixed inset-0 z-40">
	<div
		bind:this={backdrop}
		class="absolute inset-0 bg-black/45 opacity-0 md:bg-black/20"
		aria-hidden="true"
		onclick={close}
	></div>

	<div
		bind:this={panel}
		role="dialog"
		aria-modal="true"
		aria-label={label}
		tabindex="-1"
		class="absolute inset-x-0 bottom-0 flex h-[88dvh] flex-col overflow-hidden rounded-t-3xl bg-theme-900 text-contrast shadow-deep outline-none ring-1 ring-black/10 md:inset-x-auto md:inset-y-0 md:right-0 md:h-full md:w-[min(46rem,88vw)] md:rounded-none md:rounded-l-3xl dark:ring-white/10"
	>
		<div
			class="flex h-7 shrink-0 cursor-grab touch-none justify-center pt-2.5 active:cursor-grabbing md:hidden"
			onpointerdown={onGrabStart}
			onpointermove={onGrabMove}
			onpointerup={onGrabEnd}
			onpointercancel={onGrabEnd}
			aria-hidden="true"
		>
			<div class="h-1.5 w-12 rounded-full bg-contrast/20"></div>
		</div>

		<div class="flex shrink-0 justify-end px-4 pb-2 md:pt-4">
			<button
				type="button"
				class="flex size-9 items-center justify-center rounded-full bg-theme-600 ring-1 ring-black/10 transition hover:bg-theme-300 active:scale-95 dark:ring-white/10"
				aria-label="Close"
				onclick={close}
			>
				<XMark class="size-4 fill-contrast" />
			</button>
		</div>

		<div class="flex min-h-0 grow flex-col">
			{@render content()}
		</div>
	</div>
</div>
