<script lang="ts">
	import type { NormalCardInfo } from '#lib/types/card.js';
	import SectionTitle from '#lib/components/SectionTitle.svelte';
	import StackedCards from '#lib/components/StackedCards.svelte';
	import NormalCard from '#lib/components/NormalCard.svelte';

	let { posts }: { posts: BlogRoute[] | null } = $props();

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
</script>

<div class="flex w-full flex-col">
	<SectionTitle title="Shorts" />
	<p class="text-contrast">Shorter posts and notes:</p>

	<div class="mt-6">
		{#if !posts}
			<p class="text-sm text-error">Posts couldn't be loaded right now.</p>
		{:else}
			<StackedCards items={cards} key={(c) => c.source_url}>
				{#snippet card(info)}<NormalCard {info} />{/snippet}
			</StackedCards>
		{/if}
	</div>
</div>
