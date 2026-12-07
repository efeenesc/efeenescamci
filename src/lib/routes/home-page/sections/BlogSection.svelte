<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { getNewBlogPostBriefs } from '#lib/services/backend.js';
	import type { NormalCardInfo } from '#lib/types/card.js';
	import SectionTitle from '#lib/components/SectionTitle.svelte';
	import StackedCards from '#lib/components/StackedCards.svelte';
	import NormalCard from '#lib/components/NormalCard.svelte';

	let { initialPosts = null }: { initialPosts?: BlogRoute[] | null } = $props();

	let posts = $state<BlogRoute[] | null>(untrack(() => initialPosts));
	let failed = $state(false);

	const cards = $derived<NormalCardInfo[]>(
		(posts ?? []).map((post) => ({
			id: Number(post.id),
			icon_url: '',
			name: post.title,
			desc: post.created_at,
			source_url: `/blog/${post.route}`,
			read_more: ''
		}))
	);

	onMount(() => {
		if (posts) return;
		getNewBlogPostBriefs()
			.then((data) => (posts = data.briefs))
			.catch((err: unknown) => {
				failed = true;
				console.error(err);
			});
	});
</script>

<div class="flex w-full flex-col">
	<SectionTitle title="Shorts" />
	<p class="text-contrast">Shorter posts and notes:</p>

	<div class="mt-6">
		{#if failed}
			<p class="text-sm text-error">Posts couldn't be loaded right now.</p>
		{:else if posts === null}
			<div class="flex flex-col gap-2">
				{#each Array(3) as _, i (i)}
					<div class="flex flex-col gap-2 rounded-2xl bg-theme-600 p-4 shadow-light ring-1 ring-black/5 dark:ring-white/10">
						<span class="skeleton h-4 w-2/3 rounded bg-theme-300"></span>
						<span class="skeleton h-3 w-24 rounded bg-theme-300"></span>
					</div>
				{/each}
			</div>
		{:else}
			<StackedCards items={cards} key={(c) => c.source_url}>
				{#snippet card(info)}<NormalCard {info} />{/snippet}
			</StackedCards>
		{/if}
	</div>
</div>
