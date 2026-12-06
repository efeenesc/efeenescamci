<script lang="ts">
	import { onMount } from 'svelte';
	import { getNewBlogPostBriefs } from '@services/backend';
	import SectionTitle from '@components/SectionTitle.svelte';

	const SHOW = 4;

	let posts = $state<BlogRoute[] | null>(null);
	let failed = $state(false);
	let expanded = $state(false);

	const visible = $derived(posts ? (expanded ? posts : posts.slice(0, SHOW)) : []);

	onMount(() => {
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

	<ol class="mt-6 flex flex-col border-t border-black/10 dark:border-white/10">
		{#if posts === null && !failed}
			{#each Array(3) as _, i (i)}
				<li class="flex items-center gap-4 border-b border-black/10 py-4 dark:border-white/10">
					<span class="h-3 w-24 animate-pulse rounded bg-theme-600"></span>
					<span class="h-4 grow animate-pulse rounded bg-theme-600"></span>
				</li>
			{/each}
		{:else if failed}
			<li class="py-6 text-sm text-contrast/60">Posts couldn't be loaded right now.</li>
		{:else}
			{#each visible as post (post.id)}
				<li class="border-b border-black/10 dark:border-white/10">
					<a
						href="/blog/{post.route}"
						class="group -mx-3 flex flex-col gap-1 rounded-xl px-3 py-4 transition-colors hover:bg-theme-600 sm:flex-row sm:items-baseline sm:gap-6"
					>
						<time class="w-28 shrink-0 font-mono text-xs text-contrast/50">{post.created_at}</time>
						<span class="grow font-semibold text-contrast group-hover:text-foreground">{post.title}</span>
						<span
							class="hidden text-accent1 opacity-0 transition-all group-hover:translate-x-1 group-hover:opacity-100 sm:block"
							aria-hidden="true">→</span
						>
					</a>
				</li>
			{/each}
		{/if}
	</ol>

	{#if posts && posts.length > SHOW}
		<button type="button" class="ui-pill mt-4 self-start" onclick={() => (expanded = !expanded)}>
			{expanded ? 'Show fewer' : `Show ${posts.length - SHOW} more`}
		</button>
	{/if}
</div>
