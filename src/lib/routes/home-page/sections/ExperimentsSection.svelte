<script lang="ts">
	import type { NormalCardInfo } from '@apptypes/card';
	import NormalCard from '@components/NormalCard.svelte';
	import ArrowDown from '@icons/ArrowDown.svelte';
	import { heading } from '@stores/heading-toc';

	let showingMore = $state(false);
	const showCount = 3;

	const expCards: NormalCardInfo[] = [
		{
			id: 4,
			icon_url: '/logos/simple-invoice-latex.png',
			name: 'simple-invoice-latex',
			desc: 'A simple invoice generator. Comes with a nice LaTeX template; has a pipe-based date syntax in JSON. Built using TypeScript.',
			source_url: 'https://github.com/efeenesc/simple-invoice-latex',
			read_more: ''
		},
		{
			id: 3,
			icon_url: '/logos/WinFloatingDockPic.png',
			name: 'WinFloatingDock',
			desc: 'A floating, always-on-top transparent dock that functions like a minimal taskbar. Built using C++ and MSVC.',
			source_url: 'https://github.com/efeenesc/WinFloatingDock',
			read_more: ''
		},
		{
			id: 2,
			icon_url: '/logos/recap.png',
			name: 'Recap',
			desc: 'Get a Recap of your daily activity. Built using Go and Wails.',
			source_url: 'https://github.com/efeenesc/recap',
			read_more: ''
		},
		{
			id: 1,
			icon_url: '/logos/c-twig-server.png',
			name: 'c-twig-server',
			desc: 'C server that snaps like a twig. Educational purposes only.',
			source_url: 'https://github.com/efeenesc/c-twig-server',
			read_more: ''
		},
		{
			id: 0,
			icon_url: '/logos/efeenescamci-logo.png',
			name: 'efeenescamci',
			desc: 'This website. Built using Angular and Go.',
			source_url: 'https://github.com/efeenesc/efeenescamci',
			read_more: ''
		}
	];

	function toggleShowMore() {
		showingMore = !showingMore;
	}
</script>

<div class="flex w-full flex-col">
	<h1
		use:heading
		class="mb-4 self-start text-2xl font-extrabold text-accent1 antialiased md:text-3xl lg:text-4xl"
	>
		Experiments
	</h1>

	<div class="relative z-[1] w-full">
		<p>
			A few things from my vault of unfinished projects I thought were cool (and
			barely finished) enough to put on here:
		</p>
		<div class="mt-6 flex flex-col items-center justify-center gap-2 self-center">
			{#each expCards.slice(0, showCount) as exp (exp.name)}
				<div class="z-50 w-full">
					<NormalCard info={exp} />
				</div>
			{/each}
			{#each expCards.slice(showCount) as exp, i (exp.name)}
				<div
					class="card-container w-full"
					class:collapsed={!showingMore}
					class:expanded={showingMore}
					style="--delay: {i * 100}ms; --duration: {300 + i * 100}ms; --yPos: {-120 + i * 5}px; --scale: {1 - (i + 1) * 0.05}; --z-index: {40 - i}"
				>
					<NormalCard info={exp} />
				</div>
			{/each}
			<div
				class="sticky bottom-0 right-0 z-50 max-h-0 self-end overflow-visible pb-16 transition-all"
			>
				<button
					onclick={toggleShowMore}
					class="flex h-fit flex-row items-center gap-3 self-end rounded-full bg-accent1/20 p-4 shadow-light backdrop-blur-md transition-all hover:bg-highlight-solid active:translate-y-1 active:shadow-dark-inset"
				>
					<ArrowDown
						class="aspect-square h-fit w-6 stroke-contrast transition-[rotate] duration-300"
						style="rotate: {showingMore ? '180deg' : '0deg'}"
					/>
					{#if !showingMore}
						Show {expCards.length - showCount} more
					{:else}
						Collapse
					{/if}
				</button>
			</div>
		</div>
	</div>
</div>

<style>
	/* Port of experiments.component.css (ViewEncapsulation.None in Angular) */
	.card-container {
		transition-property: max-height;
		transition-duration: var(--duration, 400ms);
		transition-delay: var(0ms);
	}

	.card-container.collapsed {
		max-height: 0px;
		overflow: visible;
		pointer-events: none;
		z-index: var(--z-index, 0);
	}

	.card-container.expanded {
		max-height: 200px;
		overflow: visible;
		z-index: var(--z-index, 0);
	}

	:global(.card) {
		transition-property: transform;
		transition-duration: var(--duration, 400ms);
		transition-timing-function: cubic-bezier(0.25, 0.46, 0.45, 0.94);
		transition-delay: var(--delay, 0ms);
	}

	.card-container.collapsed :global(.card) {
		transform: translateY(var(--yPos, -120px)) scale(var(--scale, 1));
	}

	@media (max-width: 450px) {
		.card-container.collapsed :global(.card) {
			max-height: 200px;
			overflow: hidden;
			transform: translateY(calc(var(--yPos, -120px) + 20px))
				scale(var(--scale, 1));
		}
	}

	.card-container.expanded :global(.card) {
		transform: translateY(0) scale(1);
	}
</style>