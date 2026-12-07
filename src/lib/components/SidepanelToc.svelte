<script lang="ts">
	import { orderedTocElements, activeIndex } from '#lib/stores/heading-toc.js';
	import type { HeadingMeta } from '#lib/stores/heading-toc.js';

	let { class: className = '' }: { class?: string } = $props();

	let container = $state<HTMLDivElement>();

	let buttonCoords = $state<{
		top: number;
		left: number;
		width: number;
		height: number;
	}>({ top: -1, left: -1, width: -1, height: -1 });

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
	}

	function calculateActiveButtonCoords(idx: number) {
		const activeButton = container?.querySelectorAll('.toc-button')[idx];
		if (!activeButton) {
			buttonCoords = { top: 0, left: 0, width: 0, height: 0 };
			return;
		}

		const el = activeButton as HTMLElement;
		buttonCoords = {
			top: el.offsetTop,
			left: el.offsetLeft,
			width: el.offsetWidth,
			height: el.offsetHeight
		};
	}

	// Port of the Angular effect(): recompute the active box position
	$effect(() => {
		calculateActiveButtonCoords($activeIndex);
	});
</script>

<div
	bind:this={container}
	class="toc-container relative flex h-full w-fit flex-col gap-1 overflow-y-auto overflow-x-hidden px-2 {className}"
>
	{#if $orderedTocElements && $orderedTocElements.length !== 0}
		{#each $orderedTocElements as item, i (item.el)}
			<button
				class="w-full rounded-lg px-2 py-1 text-start text-contrast opacity-80 transition-colors duration-300"
				class:text-inverse={i === $activeIndex}
				class:delay-50={i === $activeIndex}
				style="padding-left: {(1 - item.type) * -10}px"
				class:font-semibold={item.type === 1}
				onclick={() => scrollToHeading(item)}
			>
				<div class="toc-button h-full w-fit pr-2">
					{item.el.innerText.trim()}
				</div>
			</button>
		{/each}
	{/if}
	{#if $activeIndex !== -1}
		<div
			class="toc-active-box duration-400 absolute left-0 -z-10 w-full rounded-2xl bg-accent2 text-inverse opacity-0 shadow-light transition-all"
			style="top: {buttonCoords.top}px; height: {buttonCoords.height}px; left: {buttonCoords.left - 8}px; width: {buttonCoords.width + 8}px"
		></div>
	{/if}
</div>

<style>
	.toc-container {
		-ms-overflow-style: none;
		scrollbar-width: none;
	}
	.toc-container::-webkit-scrollbar {
		display: none;
	}
	.toc-active-box {
		animation: fade-in 1s forwards;
	}
	@keyframes fade-in {
		100% {
			opacity: 1;
		}
	}
</style>