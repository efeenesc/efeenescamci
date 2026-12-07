<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onDestroy } from 'svelte';
	import gsap from 'gsap';
	import { windowService } from '#lib/services/window.js';

	interface Props {
		show?: boolean;
		/** Element the popover is positioned relative to; defaults to the popover's parent element. */
		anchor?: HTMLElement | null;
		position?: 'top' | 'bottom' | 'left' | 'right';
		offset?: number;
		closeOnClickOutside?: boolean;
		closeOnEscape?: boolean;
		closeOnScroll?: boolean;
		onClose?: () => void;
		content: Snippet;
	}

	let {
		show = $bindable(false),
		anchor = null,
		position = 'bottom',
		offset = 8,
		closeOnClickOutside = true,
		closeOnEscape = true,
		closeOnScroll = false,
		onClose,
		content
	}: Props = $props();

	let popoverElement = $state<HTMLDivElement | undefined>(undefined);

	let clickOutsideListener: ((e: Event) => void) | undefined;
	let escapeListener: ((e: KeyboardEvent) => void) | undefined;
	let scrollUnsub: (() => void) | undefined;
	let sizeUnsub: (() => void) | undefined;

	function getAnchorElement(): HTMLElement | null {
		if (anchor) return anchor;
		return popoverElement?.parentElement ?? popoverElement ?? null;
	}

	function updatePosition() {
		if (!popoverElement) return;
		const anchorElement = getAnchorElement();
		if (!anchorElement) return;

		const anchorRect = anchorElement.getBoundingClientRect();
		const popoverRect = popoverElement.getBoundingClientRect();

		let top = 0;
		let left = 0;

		switch (position) {
			case 'top':
				top = anchorRect.top - popoverRect.height - offset;
				left = anchorRect.left + (anchorRect.width - popoverRect.width) / 2;
				break;
			case 'bottom':
				top = anchorRect.bottom + offset;
				left = anchorRect.left + (anchorRect.width - popoverRect.width) / 2;
				break;
			case 'left':
				top = anchorRect.top + (anchorRect.height - popoverRect.height) / 2;
				left = anchorRect.left - popoverRect.width - offset;
				break;
			case 'right':
				top = anchorRect.top + (anchorRect.height - popoverRect.height) / 2;
				left = anchorRect.right + offset;
				break;
		}

		// Ensure popover stays within viewport
		const viewportWidth = window.innerWidth;
		const viewportHeight = window.innerHeight;

		if (left < 0) left = 8;
		if (left + popoverRect.width > viewportWidth) {
			left = viewportWidth - popoverRect.width - 8;
		}
		if (top < 0) top = 8;
		if (top + popoverRect.height > viewportHeight) {
			top = viewportHeight - popoverRect.height - 8;
		}

		popoverElement.style.top = `${top}px`;
		popoverElement.style.left = `${left}px`;
	}

	function setupEventListeners() {
		if (closeOnClickOutside) {
			clickOutsideListener = (e: Event) => {
				if (popoverElement && !popoverElement.contains(e.target as Node)) {
					close();
				}
			};
			document.addEventListener('click', clickOutsideListener, true);
		}

		if (closeOnEscape) {
			escapeListener = (e: KeyboardEvent) => {
				if (e.key === 'Escape') {
					close();
				}
			};
			document.addEventListener('keydown', escapeListener);
		}

		// Keep the popover anchored while the window scrolls or resizes,
		// and close it on scroll if requested.
		scrollUnsub = windowService.scrollObservable.subscribe(() => {
			updatePosition();
			if (closeOnScroll) close();
		});
		sizeUnsub = windowService.sizeObservable.subscribe(() => updatePosition());
	}

	function cleanupEventListeners() {
		if (clickOutsideListener) {
			document.removeEventListener('click', clickOutsideListener, true);
			clickOutsideListener = undefined;
		}

		if (escapeListener) {
			document.removeEventListener('keydown', escapeListener);
			escapeListener = undefined;
		}

		scrollUnsub?.();
		scrollUnsub = undefined;
		sizeUnsub?.();
		sizeUnsub = undefined;
	}

	function close() {
		show = false;
		onClose?.();
	}

	// Port of the Angular effect() on `show`
	$effect(() => {
		if (typeof window === 'undefined' || !popoverElement) return;
		const el = popoverElement;

		if (show) {
			requestAnimationFrame(() => {
				updatePosition();
				gsap.fromTo(
					el,
					{ opacity: 0, y: '-20px', scale: 0.8 },
					{
						opacity: 1,
						y: 0,
						duration: 0.1,
						ease: 'power1.out',
						scale: 1
					}
				);
			});
			setupEventListeners();
		} else {
			cleanupEventListeners();
			gsap.to(el, {
				opacity: 0,
				y: '-20px',
				duration: 0.1,
				ease: 'power1.in',
				scale: 0.8
			});
		}
	});

	onDestroy(() => {
		cleanupEventListeners();
		if (popoverElement) {
			gsap.killTweensOf(popoverElement);
		}
	});
</script>

<div
	bind:this={popoverElement}
	class="fixed z-50"
	style="opacity: 0; pointer-events: {show ? 'auto' : 'none'}"
	aria-hidden={!show}
>
	{@render content()}
</div>