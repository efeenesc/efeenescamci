<script lang="ts">
	import type { NormalCardInfo } from '@apptypes/card';
	import { getNewBlogPostBriefs } from '@services/backend';
	import NormalCard from '@components/NormalCard.svelte';
	import ArrowDown from '@icons/ArrowDown.svelte';
	import { heading } from '@stores/heading-toc';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';

	let showingMore = $state(false);
	let blogs = $state<NormalCardInfo[]>([]);
	let errorMessage = $state<string | undefined>(undefined);
	const showCount = 3;

	// Parity with the Angular ngOnInit: blog briefs are fetched client-side.
	onMount(() => {
		getNewBlogPostBriefs()
			.then((data: BlogQueryResult) => {
				blogs = data.briefs.map((d) => {
					return {
						id: d.id,
						name: d.title,
						desc: d.created_at,
						source_url: '/blog/' + d.route
					};
				});
			})
			.catch((error: unknown) => {
				errorMessage = 'Error fetching new blog post briefs';
				console.error(error);
			});
	});

	function blogCardClicked(blog: BlogRoute) {
		void goto('/blog/' + blog.route);
	}

	function keyPressed(event: KeyboardEvent, blog: BlogRoute) {
		if (event.key === 'Enter') blogCardClicked(blog);
	}

	function toggleShowMore() {
		showingMore = !showingMore;
	}
</script>

<div class="flex w-full flex-col">
	<h1
		use:heading
		class="mb-4 self-start text-2xl font-extrabold text-accent1 md:text-3xl lg:text-4xl"
	>
		Shorts
	</h1>

	<div class="z-[1] flex w-full flex-col justify-center gap-2 self-center">
		<p>Blog-like posts too short to be called blog posts:</p>

		<div
			class="mt-6 flex w-full flex-col items-center justify-center gap-2 self-center"
		>
			{#if blogs.length > 1}
				{#each blogs.slice(0, showCount) as b (b.id)}
					<div class="z-50 w-full">
						<NormalCard info={b} />
					</div>
				{/each}
				{#if blogs.length > showCount}
					{#each blogs.slice(showCount) as exp, i (exp.name)}
						<div
							class="card-container w-full"
							class:collapsed={!showingMore}
							class:expanded={showingMore}
							style="--delay: {i * 100}ms; --duration: {300 + i * 100}ms; --yPos: {-80 + i * 5}px; --scale: {1 - (i + 1) * 0.05}; --z-index: {40 - i}"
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
								Show {blogs.length - showCount} more
							{:else}
								Collapse
							{/if}
						</button>
					</div>
				{/if}
			{/if}
		</div>
	</div>
</div>

<style>
	/* Port of blog.component.css */
	.card-container {
		transition-property: max-height;
		transition-duration: var(--duration, 400ms);
		transition-timing-function: cubic-bezier(0.25, 0.46, 0.45, 0.94);
		transition-delay: var(--delay, 0ms);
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
			max-height: 100px;
			overflow: hidden;
			transform: translateY(calc(var(--yPos, -120px) + 20px))
				scale(var(--scale, 1));
		}
	}

	.card-container.expanded :global(.card) {
		transform: translateY(0) scale(1);
	}
</style>