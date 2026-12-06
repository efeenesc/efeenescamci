<script lang="ts">
	import { onMount } from 'svelte';
	import { VSFilterBody, VSSortBy, type VSExtension } from '@apptypes/vs-types';
	import {
		getFilteredResults,
		getLocalThemeVariants,
		activeThemeVariantName,
		setThemeVariant
	} from '@services/vs-theme';
	import { localStorageService } from '@services/local-storage';
	import type { ColorScheme } from '@classes/colorscheme';
	import { afterSkeletonCycle } from '@services/skeleton';
	import VsCard from './VsCard.svelte';
	import MagnifyingGlass from '@icons/MagnifyingGlass.svelte';
	import XMark from '@icons/XMark.svelte';

	const PAGE_SIZE = 30;
	const sorts = [
		{ label: 'Popular', value: VSSortBy.InstallCount },
		{ label: 'Top rated', value: VSSortBy.WeightedRating },
		{ label: 'Newest', value: VSSortBy.PublishedDate }
	];

	let query = $state('');
	let sortBy = $state(VSSortBy.InstallCount);
	let results = $state<VSExtension[]>([]);
	let page = $state(0);
	let total = $state(0);
	let loading = $state(false);
	let error = $state(false);

	let variants = $state<ColorScheme[]>([]);
	let variantsOpen = $state(false);
	let variantFilter = $state('');

	let searchInput = $state<HTMLInputElement>();
	let sentinel = $state<HTMLDivElement>();
	let scroller = $state<HTMLDivElement>();
	let controller: AbortController | null = null;
	let debounce: ReturnType<typeof setTimeout> | undefined;

	const hasMore = $derived(page * PAGE_SIZE < total);
	const searching = $derived(query.trim().length > 0);

	const currentVariant = $derived(
		variants.find((v) => v.name === $activeThemeVariantName) ?? variants[0]
	);
	const filteredVariants = $derived(
		variantFilter.trim()
			? variants.filter((v) => v.name.toLowerCase().includes(variantFilter.trim().toLowerCase()))
			: variants
	);

	function readCurrentTheme() {
		variants = getLocalThemeVariants() ?? [];
	}

	async function load(reset: boolean) {
		if (!reset && (loading || !hasMore)) return;
		controller?.abort();
		const ctrl = new AbortController();
		controller = ctrl;

		const nextPage = reset ? 1 : page + 1;
		const filter = new VSFilterBody();
		filter.setPage(nextPage, PAGE_SIZE);
		if (searching) {
			filter.addSearchFilter(query.trim());
			filter.setSort(VSSortBy.Relevance);
		} else {
			filter.setSort(sortBy);
		}

		if (reset) {
			results = [];
			total = 0;
			page = 0;
		}
		loading = true;
		error = false;

		try {
			const res = await getFilteredResults(filter, 'none', ctrl.signal);
			if (ctrl.signal.aborted) return;
			await afterSkeletonCycle(scroller?.querySelector('.skeleton'));
			if (ctrl.signal.aborted) return;
			const result = res?.results?.[0];
			const seen = new Set(results.map((e) => e.extensionId));
			results = [...results, ...(result?.extensions ?? []).filter((e) => !seen.has(e.extensionId))];
			total =
				result?.resultMetadata
					?.find((m) => m.metadataType === 'ResultCount')
					?.metadataItems.find((i) => i.name === 'TotalCount')?.count ?? 0;
			page = nextPage;
		} catch {
			if (!ctrl.signal.aborted) error = true;
		} finally {
			if (controller === ctrl) {
				loading = false;
				requestAnimationFrame(fillViewport);
			}
		}
	}

	function fillViewport() {
		if (!sentinel || !scroller || error) return;
		if (sentinel.getBoundingClientRect().top < scroller.getBoundingClientRect().bottom + 400) {
			void load(false);
		}
	}

	function onQueryInput() {
		clearTimeout(debounce);
		debounce = setTimeout(() => load(true), 250);
	}

	function clearQuery() {
		query = '';
		searchInput?.focus();
		void load(true);
	}

	function pickSort(value: VSSortBy) {
		if (sortBy === value) return;
		sortBy = value;
		void load(true);
	}

	onMount(() => {
		readCurrentTheme();
		void load(true);

		const unsubStorage = localStorageService.valueChanges.subscribe((change) => {
			if (change && change.key.startsWith('theme')) readCurrentTheme();
		});

		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((e) => e.isIntersecting)) void load(false);
			},
			{ rootMargin: '400px' }
		);
		if (sentinel) observer.observe(sentinel);

		return () => {
			unsubStorage();
			observer.disconnect();
			controller?.abort();
			clearTimeout(debounce);
		};
	});
</script>

<div class="flex min-h-0 grow flex-col">
	{#snippet swatch(v: ColorScheme, cls: string)}
		<span class="flex shrink-0 overflow-hidden rounded-md ring-1 ring-black/10 {cls}" aria-hidden="true">
			{#each [v.theme900, v.theme600, v.text, v.accent1, v.accent2] as c, i (i)}
				<span class="block h-full grow" style="background: {c}"></span>
			{/each}
		</span>
	{/snippet}

	{#if variants.length > 1 && currentVariant}
		<section class="mx-5 mb-4 shrink-0 overflow-hidden rounded-2xl bg-theme-600 ring-1 ring-black/5 dark:ring-white/10">
			<button
				type="button"
				aria-expanded={variantsOpen}
				aria-controls="variant-list"
				onclick={() => (variantsOpen = !variantsOpen)}
				class="flex w-full items-center gap-3 p-3 text-left"
			>
				{@render swatch(currentVariant, 'h-8 w-12')}
				<span class="flex min-w-0 grow flex-col">
					<span class="truncate text-sm font-semibold text-contrast">{currentVariant.name}</span>
					<span class="text-xs text-contrast/60">{variants.length} variants</span>
				</span>
				<svg
					viewBox="0 0 16 16"
					class="size-4 shrink-0 fill-none stroke-contrast transition-transform {variantsOpen ? 'rotate-180' : ''}"
					stroke-width="2"
					aria-hidden="true"><path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round" /></svg
				>
			</button>

			{#if variantsOpen}
				<div id="variant-list" class="border-t border-black/5 p-2 dark:border-white/10">
					{#if variants.length > 8}
						<input
							bind:value={variantFilter}
							type="search"
							placeholder="Filter variants"
							aria-label="Filter variants"
							class="mb-2 h-9 w-full rounded-lg bg-theme-900 px-3 text-sm text-contrast placeholder:text-contrast/45 focus:outline-none focus:ring-2 focus:ring-accent1"
						/>
					{/if}
					<ul class="grid max-h-64 grid-cols-1 gap-1 overflow-y-auto overscroll-contain p-0.5 sm:grid-cols-2" role="radiogroup" aria-label="Variants">
						{#each filteredVariants as v (v.name)}
							{@const selected = v.name === currentVariant.name}
							<li>
								<button
									type="button"
									role="radio"
									aria-checked={selected}
									onclick={() => setThemeVariant(v)}
									class="flex w-full items-center gap-2.5 rounded-xl p-2 text-left transition-colors {selected
										? 'bg-theme-900 ring-2 ring-accent1'
										: 'hover:bg-theme-900'}"
								>
									{@render swatch(v, 'h-7 w-10')}
									<span class="flex min-w-0 flex-col">
										<span class="truncate text-[13px] font-semibold leading-tight text-contrast">{v.name}</span>
										<span class="text-[11px] text-contrast/55">{v.theme === 'dark' ? 'Dark' : 'Light'}</span>
									</span>
								</button>
							</li>
						{:else}
							<li class="col-span-full p-3 text-center text-xs text-contrast/60">No variants match.</li>
						{/each}
					</ul>
				</div>
			{/if}
		</section>
	{/if}

	<div class="shrink-0 px-5">
		<label
			class="flex h-11 items-center gap-2 rounded-full bg-theme-600 pl-4 pr-1.5 ring-1 ring-black/10 focus-within:ring-2 focus-within:ring-accent1 dark:ring-white/10"
		>
			<MagnifyingGlass class="size-4 shrink-0 fill-contrast opacity-50" />
			<span class="sr-only">Search the VS Code marketplace</span>
			<input
				bind:this={searchInput}
				bind:value={query}
				oninput={onQueryInput}
				type="search"
				autocomplete="off"
				spellcheck="false"
				placeholder="Search marketplace themes"
				class="w-full bg-transparent text-sm text-contrast placeholder:text-contrast/45 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
			/>
			{#if query}
				<button
					type="button"
					aria-label="Clear search"
					onclick={clearQuery}
					class="flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-theme-300"
				>
					<XMark class="size-3 fill-contrast" />
				</button>
			{/if}
		</label>

		<div class="mt-3 flex h-8 items-center justify-between gap-2 text-xs">
			{#if searching}
				<span class="truncate text-contrast/60">
					{loading && results.length === 0 ? 'Searching…' : `Results for “${query.trim()}”`}
				</span>
			{:else}
				<div class="flex gap-1" role="tablist" aria-label="Sort themes">
					{#each sorts as s (s.value)}
						<button
							type="button"
							role="tab"
							aria-selected={sortBy === s.value}
							onclick={() => pickSort(s.value)}
							class="rounded-full px-3 py-1.5 font-semibold transition {sortBy === s.value
								? 'bg-contrast text-inverse'
								: 'text-contrast/70 hover:bg-theme-600'}">{s.label}</button
						>
					{/each}
				</div>
				{#if total}
					<span class="shrink-0 text-contrast/50">{total.toLocaleString('en')} themes</span>
				{/if}
			{/if}
		</div>
	</div>

	<div bind:this={scroller} class="mt-2 min-h-0 grow overflow-y-auto overscroll-contain px-3 pb-6">
		<ul class="grid grid-cols-1 gap-0.5 lg:grid-cols-2">
			{#each results as ext (ext.extensionId)}
				<li><VsCard cardInfo={ext} /></li>
			{/each}
			{#if loading}
				{#each Array(results.length ? 3 : 8) as _, i (i)}
					<li><VsCard cardInfo={{ extensionId: `skeleton-${i}` } as VSExtension} /></li>
				{/each}
			{/if}
		</ul>

		{#if error}
			<div class="flex flex-col items-center gap-3 px-6 py-10 text-center text-sm text-contrast/70">
				Couldn't reach the VS Code marketplace.
				<button type="button" class="ui-pill" onclick={() => load(results.length === 0)}>Try again</button>
			</div>
		{:else if !loading && results.length === 0}
			<p class="px-6 py-10 text-center text-sm text-contrast/60">No themes match “{query.trim()}”.</p>
		{:else if !loading && !hasMore && results.length > 0}
			<p class="py-6 text-center text-xs text-contrast/40">That's every theme.</p>
		{/if}
		<div bind:this={sentinel} class="h-px"></div>
	</div>
</div>
