<script lang="ts" generics="T">
	import type { Snippet } from 'svelte';
	import ArrowDown from '#lib/icons/ArrowDown.svelte';

	let {
		items,
		key,
		card,
		showCount = 3
	}: {
		items: T[];
		key: (item: T) => string | number;
		card: Snippet<[T]>;
		showCount?: number;
	} = $props();

	let showingMore = $state(false);
	const hidden = $derived(items.slice(showCount));
</script>

<div class="flex flex-col items-center justify-center gap-2 self-center">
	{#each items.slice(0, showCount) as item (key(item))}
		<div class="z-50 w-full">{@render card(item)}</div>
	{/each}
	{#each hidden as item, i (key(item))}
		<div
			class="card-container w-full"
			class:collapsed={!showingMore}
			class:expanded={showingMore}
			style="--delay: {i * 100}ms; --duration: {300 + i * 100}ms; --scale: {1 - (i + 1) * 0.05}; --z-index: {40 - i}"
		>
			{@render card(item)}
		</div>
	{/each}
	{#if hidden.length}
		<div class="sticky bottom-4 z-50 mt-2 self-end">
			<button onclick={() => (showingMore = !showingMore)} class="ui-pill gap-2.5 !bg-theme-600/85 backdrop-blur-md">
				<ArrowDown
					class="h-5 w-5 shrink-0 stroke-contrast transition-[rotate] duration-300"
					style="rotate: {showingMore ? '180deg' : '0deg'}"
				/>
				{showingMore ? 'Collapse' : `Show ${hidden.length} more`}
			</button>
		</div>
	{/if}
</div>

<style>
	.card-container {
		transition: max-height var(--duration) ease;
		z-index: var(--z-index);
	}

	.card-container.collapsed {
		max-height: 0;
		pointer-events: none;
	}

	.card-container.expanded {
		max-height: 20rem;
	}

	.card-container :global(.card) {
		transform-origin: bottom center;
		transition:
			transform var(--duration) cubic-bezier(0.25, 0.46, 0.45, 0.94) var(--delay),
			box-shadow 150ms;
	}

	/* -100% tucks each hidden card under the visible stack; the flex gap is what makes it peek out below. */
	.card-container.collapsed :global(.card) {
		transform: translateY(-100%) scale(var(--scale));
	}
</style>
