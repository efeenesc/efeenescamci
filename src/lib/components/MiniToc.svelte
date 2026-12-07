<script lang="ts">
	import gsap from 'gsap';
	import { onDestroy } from 'svelte';
	import { orderedTocElements, activeIndex } from '#lib/stores/heading-toc.js';
	import type { HeadingMeta } from '#lib/stores/heading-toc.js';
	import Popover from './Popover.svelte';

	let {
		show = false,
		class: className = ''
	}: {
		show?: boolean;
		class?: string;
	} = $props();

	let rootEl = $state<HTMLDivElement>();
	let container = $state<HTMLDivElement>();
	let isPopoverVisible = $state(false);

	/** Scrolls to the clicked heading element. */
	function scrollToHeading(item: HeadingMeta) {
		if ($orderedTocElements.indexOf(item) === 0) {
			window.scrollTo({ behavior: 'smooth', top: 0 });
		} else {
			const { top } = item.el.getBoundingClientRect();
			window.scrollTo({
				behavior: 'smooth',
				top: window.scrollY + top - 100
			});
		}
		isPopoverVisible = false;
	}

	function showToc() {
		if (!rootEl) return;
		gsap.fromTo(
			rootEl,
			{ opacity: 0, width: 0 },
			{ opacity: 1, duration: 0.5, width: '100%' }
		);
	}

	function hideToc() {
		if (!rootEl) return;
		gsap.to(rootEl, {
			opacity: 0,
			duration: 0.3,
			width: 0
		});
	}

	/**
	 * Uses set width, gap, padding values to calculate the supposed position of
	 * the active item in the scroll container.
	 *
	 * Watch out for these values! If values don't match in the template or the
	 * calculation, this will not work accurately.
	 */
	function scrollToActiveItem(activeIdx: number) {
		if (!container) return;
		const itemWidth = 8; // w-2
		const gap = 8; // gap-2
		const padding = 16; // px-4

		const itemPosition = activeIdx * (itemWidth + gap);
		const containerWidth = container.clientWidth;
		const scrollPosition =
			itemPosition - containerWidth / 2 + itemWidth / 2 + padding;

		container.scrollTo({
			left: Math.max(0, scrollPosition),
			behavior: 'smooth'
		});
	}

	function openPopover() {
		isPopoverVisible = true;
	}

	// Port of the Angular effect(): scroll the active item into view
	$effect(() => {
		const idx = $activeIndex;
		if (idx >= 0 && $orderedTocElements.length > 0) {
			scrollToActiveItem(idx);
		}
	});

	// Port of the Angular effect(): show/hide animation
	$effect(() => {
		if (typeof window === 'undefined') return;
		if (show) {
			showToc();
		} else {
			hideToc();
		}
	});

	onDestroy(() => {
		if (rootEl) gsap.killTweensOf(rootEl);
	});
</script>

{#snippet popoverContent()}
	<div
		class="z-10 flex max-h-[90%] w-min max-w-[90%] flex-col flex-nowrap overflow-x-hidden rounded-lg bg-theme-600 p-4 shadow-light"
	>
		{#each $orderedTocElements as item, i (item.el.innerText)}
			<button
				class="z-10 w-fit text-nowrap rounded-lg px-2 py-1 text-start text-contrast transition-colors duration-300 {i === $activeIndex ? '!text-accent1' : ''}"
				class:delay-50={i === $activeIndex}
				style="padding-left: {(1 - item.type) * -10}px"
				class:font-semibold={item.type === 1}
				onclick={() => scrollToHeading(item)}
			>
				<div class="h-full w-fit pr-2">
					{item.el.innerText.trim()}
				</div>
			</button>
		{/each}
	</div>
{/snippet}

<div bind:this={rootEl} class="w-full {className}" style="opacity: 0">
	<div
		bind:this={container}
		onclick={openPopover}
		class="mini-toc flex h-full w-full items-center gap-2 px-4 py-4"
	>
		{#each $orderedTocElements as _item, i (_item.el)}
			<!--
				`!` prefixes kept from the original: they beat the base
				`opacity-50`/`min-h-4` utilities regardless of CSS order.
			-->
			<div
				class="h-full max-h-12 !min-h-4 w-2 shrink-0 rounded bg-contrast opacity-50 transition-opacity duration-500 {i === $activeIndex ? 'scale-125 !opacity-100' : ''}"
			></div>
		{/each}
		<Popover
			bind:show={isPopoverVisible}
			closeOnClickOutside={true}
			closeOnScroll={true}
			content={popoverContent}
		/>
	</div>
</div>

<style>
	.mini-toc {
		-ms-overflow-style: none;
		scrollbar-width: none;
	}
	.mini-toc::-webkit-scrollbar {
		display: none;
	}
</style>