<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import * as vst from '@apptypes/vs-types';
	import {
		getFilteredResults,
		getLocalThemeVariants,
		activeThemeVariantName,
		setThemeVariant
	} from '@services/vs-theme';
	import { localStorageService } from '@services/local-storage';
	import type { ColorScheme } from '@classes/colorscheme';
	import VsCard from './VsCard.svelte';
	import MagnifyingGlass from '@icons/MagnifyingGlass.svelte';

	let searchBar = $state<HTMLInputElement>();

	let query = $state('');
	let searchDebounce = 100;
	let searchResults = $state<vst.VSResultBody | null>(null);
	let searching = $state(false);
	let variants = $state<ColorScheme[]>([]);
	let currentVariantName = $state('');
	let viewingVariants = $state(false);

	let featuredThemes: vst.VSResultBody | null = null;
	let debounceTimeout: ReturnType<typeof setTimeout> | undefined;
	let unsubs: (() => void)[] = [];

	function showVariantPanel() {
		viewingVariants = true;
	}

	function hideVariantPanel() {
		if (viewingVariants) {
			viewingVariants = false;
		}
	}

	function changeVariant(variantName: string) {
		const variant = variants.find((v) => v.name === variantName);
		if (!variant) return;
		setThemeVariant(variant);
	}

	async function getFeaturedThemes() {
		const requestedFilter = new vst.VSFilterBody();
		const results = await getFilteredResults(requestedFilter);
		featuredThemes = results;
		searchResults = results;
	}

	function inputContainerDivClicked() {
		searchBar?.focus();
	}

	// Port of the Angular search pipeline: debounceTime(100) + distinctUntilChanged + switchMap
	$effect(() => {
		// react to query changes
		void query;

		if (debounceTimeout) clearTimeout(debounceTimeout);
		debounceTimeout = setTimeout(async () => {
			if (!query) {
				searching = false;
				searchResults = featuredThemes;
				return;
			}

			searching = true;
			// Reset filter and create a new filter for search results.
			const searchFilter = new vst.VSFilterBody();
			searchFilter.addSearchFilter(query);
			const results = await getFilteredResults(searchFilter);
			searchResults = results;
			searching = false;
		}, searchDebounce);
	});

	onMount(() => {
		variants = getLocalThemeVariants() || [];

		void getFeaturedThemes();

		unsubs.push(
			localStorageService.valueChanges.subscribe((newVal) => {
				if (newVal && newVal.key === 'theme_name') {
					setTimeout(() => {
						variants = getLocalThemeVariants() || [];
					}, 0);
				}
			})
		);

		unsubs.push(
			activeThemeVariantName.subscribe((newVariant) => {
				currentVariantName = newVariant;
			})
		);

		return () => {
			if (debounceTimeout) clearTimeout(debounceTimeout);
			unsubs.forEach((un) => un());
			// NOTE: any in-flight VsCard theme changes are cancelled by each
			// VsCard's own destroy handler when this menu unmounts.
		};
	});

	onDestroy(() => {
		if (debounceTimeout) clearTimeout(debounceTimeout);
	});
</script>

<div
	id="inner-fullscreen"
	class="relative flex size-full flex-col gap-3"
>
	<div class="flex flex-row flex-wrap items-center justify-between gap-2">
		<div
			onclick={inputContainerDivClicked}
			onkeydown={inputContainerDivClicked}
			onfocus={inputContainerDivClicked}
			class="flex h-11 w-full items-center gap-2 rounded-full bg-system-700 pl-4 pr-2 ring-1 ring-black/10 transition-all focus-within:ring-accent1/60 dark:ring-white/10 lg:w-1/2"
		>
			<!-- The class lands on the <svg> itself (MagnifyingGlass spreads
			     restProps onto it); `fill` inherits down to the path, which
			     has no fill of its own. The old [&_svg]: prefix matched only
			     *descendant* svgs — none existed — so the icon stayed black. -->
			<MagnifyingGlass class="h-5 w-5 shrink-0 fill-system-200" />
			<input
				bind:this={searchBar}
				onclick={hideVariantPanel}
				bind:value={query}
				class="w-full bg-transparent text-sm font-semibold text-contrast placeholder:font-normal placeholder:text-system-200 focus:outline-none lg:text-[15px]"
				placeholder="Search themes in VS marketplace"
			/>
		</div>
		<button
			type="button"
			onclick={() =>
				viewingVariants ? hideVariantPanel() : showVariantPanel()
			}
			class="flex h-11 grow cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold ring-1 ring-black/10 transition-all active:scale-[0.98] dark:ring-white/10 lg:text-[15px]"
			class:bg-system-700={viewingVariants}
			class:text-contrast={viewingVariants}
			class:bg-theme-300={!viewingVariants}
			class:text-foreground={!viewingVariants}
		>
			{#if !viewingVariants}
				Change variant of current theme
				<div class="rounded-full bg-theme-600 px-2 py-0.5 text-xs font-bold text-accent1">
					{variants.length} total
				</div>
			{:else}
				Go back to marketplace
			{/if}
		</button>
	</div>

	<div
		id="content"
		class="relative mb-1 flex size-full min-h-0 grow justify-center overflow-y-auto pb-2 lg:pr-2 lg:pt-2"
	>
		{#if viewingVariants}
			<div class="flex h-fit w-full flex-col gap-2">
				{#each variants as ext (ext.name)}
					<button
						type="button"
						class="grid w-full cursor-pointer grid-cols-[55%_45%] items-center flex-wrap gap-3 rounded-xl px-4 py-2.5 text-start ring-1 ring-black/5 transition-all active:scale-[0.99] dark:ring-white/10 md:grid-cols-[50%_50%] lg:grid-cols-[45%_55%] xl:grid-cols-[40%_60%]"
						class:bg-accent1={ext.name === currentVariantName}
						class:text-theme-900={ext.name === currentVariantName}
						class:hover:brightness-105={ext.name === currentVariantName}
						class:active:brightness-110={ext.name === currentVariantName}
						class:bg-system-700={ext.name !== currentVariantName}
						class:hover:bg-system-600={ext.name !== currentVariantName}
						onclick={() => changeVariant(ext.name)}
					>
						<div class="flex size-full flex-col">
							<span class="font-semibold">{ext.name}</span>

							<span
								class="mt-1 w-fit rounded-full px-3 py-0.5 text-xs font-semibold"
								class:bg-theme-900={ext.name === currentVariantName}
								class:text-contrast={ext.name === currentVariantName}
								class:bg-accent1={ext.name !== currentVariantName}
								class:text-theme-900={ext.name !== currentVariantName}
								>{ext.theme === 'dark' ? 'Dark' : 'Light'}</span
							>
						</div>

						<div
							class="flex h-16 overflow-hidden rounded-lg ring-1 ring-black/10 dark:ring-white/10 lg:h-20"
						>
							<div class="block size-full" style="background: {ext.accent1}"></div>
							<div class="block size-full" style="background: {ext.accent2}"></div>
							<div class="block size-full" style="background: {ext.theme300}"></div>
							<div class="block size-full" style="background: {ext.theme600}"></div>
							<div class="block size-full" style="background: {ext.theme900}"></div>
							<div class="block size-full" style="background: {ext.system}"></div>
							<div class="block size-full" style="background: {ext.text}"></div>
						</div>
					</button>
				{/each}
			</div>
		{:else}
			<div
				id="contentbody"
				class="grid h-fit grow grid-flow-row-dense grid-cols-2 justify-between gap-3 rounded-lg sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5"
			>
				{#if searching || searchResults === null}
					{#each [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] as i (i)}
						<div class="size-full overflow-hidden rounded-2xl bg-system-700">
							<div class="block aspect-square h-full w-full bg-system-600"></div>
						</div>
					{/each}
				{:else}
					{#each searchResults!.results[0].extensions as ext (ext.extensionId)}
						<div class="aspect-square h-fit w-full lg:w-full">
							<VsCard cardInfo={ext} />
						</div>
					{/each}
				{/if}
			</div>
		{/if}
	</div>
</div>