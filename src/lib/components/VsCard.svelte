<script lang="ts">
	import { untrack } from 'svelte';
	import type { VSExtension } from '@apptypes/vs-types';
	import { afterSkeletonCycle } from '@services/skeleton';
	import {
		activeThemeId,
		themeApplyState,
		applyExtensionTheme,
		cancelThemeApply,
		marketplaceIconUrl,
		extensionStatistic,
		setDefaultColorScheme
	} from '@services/vs-theme';
	import MissingIcon from '@icons/MissingIcon.svelte';
	import ArrowUpRight from '@icons/ArrowUpRight.svelte';
	import XMark from '@icons/XMark.svelte';
	import beigeIcon from '@icons/beigeiconb64';

	let {
		cardInfo,
		variant = 'row'
	}: {
		cardInfo: VSExtension;
		variant?: 'row' | 'tile';
	} = $props();

	const BEIGE_ID = '0';
	const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

	let iconFailed = $state(false);

	const hasData = $derived(cardInfo.displayName !== undefined);
	let revealed = $state(untrack(() => cardInfo.displayName !== undefined));
	let skeletonEl = $state<HTMLElement>();
	const loaded = $derived(hasData && revealed);

	$effect(() => {
		if (!hasData || revealed) return;
		let cancelled = false;
		void afterSkeletonCycle(skeletonEl).then(() => {
			if (!cancelled) revealed = true;
		});
		return () => {
			cancelled = true;
		};
	});
	const isBeige = $derived(cardInfo.extensionId === BEIGE_ID);
	const icon = $derived(
		typeof cardInfo.extensionIcon === 'string' ? cardInfo.extensionIcon : marketplaceIconUrl(cardInfo)
	);
	const active = $derived(($activeThemeId || BEIGE_ID) === cardInfo.extensionId);
	const applying = $derived(
		$themeApplyState.status === 'applying' && $themeApplyState.extensionId === cardInfo.extensionId
			? $themeApplyState.progress
			: null
	);
	const failed = $derived(
		$themeApplyState.status === 'error' && $themeApplyState.extensionId === cardInfo.extensionId
	);
	const installs = $derived(loaded ? extensionStatistic(cardInfo, 'install') : undefined);
	const rating = $derived(
		loaded && (extensionStatistic(cardInfo, 'ratingcount') ?? 0) > 0
			? extensionStatistic(cardInfo, 'averagerating')
			: undefined
	);
	const publisherUrl = $derived(
		isBeige
			? 'https://github.com/efeenesc'
			: `https://marketplace.visualstudio.com/items?itemName=${cardInfo.publisher?.publisherName}.${cardInfo.extensionName}`
	);

	function apply() {
		if (!loaded || applying !== null) return;
		if (isBeige) {
			cancelThemeApply();
			setDefaultColorScheme('default', beigeIcon);
			return;
		}
		void applyExtensionTheme(cardInfo);
	}
</script>

{#snippet iconBox(size: string)}
	<div class="relative shrink-0 {size}">
		{#if !loaded}
			<div bind:this={skeletonEl} class="skeleton size-full rounded-xl bg-theme-300"></div>
		{:else if icon && !iconFailed}
			<img
				src={icon}
				alt=""
				loading="lazy"
				decoding="async"
				draggable="false"
				onerror={() => (iconFailed = true)}
				class="reveal size-full select-none rounded-xl object-contain"
			/>
		{:else}
			<div class="reveal flex size-full items-center justify-center rounded-xl bg-theme-300">
				<MissingIcon class="size-1/2 stroke-foreground opacity-50" />
			</div>
		{/if}
		{#if applying !== null}
			<svg class="absolute -inset-1 size-[calc(100%+0.5rem)] -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
				<circle cx="18" cy="18" r="16.5" fill="none" stroke-width="2" class="stroke-theme-300" />
				<circle
					cx="18"
					cy="18"
					r="16.5"
					fill="none"
					stroke-width="2"
					stroke-linecap="round"
					pathLength="100"
					stroke-dasharray="{Math.max(applying, 4)} 100"
					class="stroke-accent1 transition-[stroke-dasharray] duration-200"
				/>
			</svg>
		{/if}
	</div>
{/snippet}

{#snippet status()}
	{#if applying !== null}
		<span class="flex items-center gap-1.5 text-xs font-semibold tabular-nums text-accent1">
			{applying}%
			<button
				type="button"
				class="relative z-10 flex size-6 items-center justify-center rounded-full hover:bg-theme-300"
				aria-label="Cancel applying {cardInfo.displayName}"
				onclick={cancelThemeApply}
			>
				<XMark class="size-3 fill-foreground" />
			</button>
		</span>
	{:else if failed}
		<span class="text-xs font-semibold text-red-500">Failed · Retry</span>
	{:else if active}
		<span class="flex items-center gap-1 rounded-full bg-accent1 px-2.5 py-1 text-xs font-bold text-inverse">
			<svg viewBox="0 0 16 16" class="size-3 fill-none stroke-current" stroke-width="2.5" aria-hidden="true"
				><path d="M3 8.5l3 3 7-7" stroke-linecap="round" stroke-linejoin="round" /></svg
			>
			Active
		</span>
	{:else}
		<span
			class="rounded-full px-2.5 py-1 text-xs font-semibold text-foreground opacity-0 ring-1 ring-black/15 transition-opacity dark:ring-white/20 group-hover:opacity-100 group-focus-within:opacity-100"
			aria-hidden="true">Apply</span
		>
	{/if}
{/snippet}

{#if variant === 'row'}
	<div
		class="group relative flex items-center gap-3 rounded-2xl p-2.5 pr-3 transition-colors hover:bg-theme-600 has-[:focus-visible]:bg-theme-600 {active
			? 'bg-theme-600'
			: ''}"
	>
		{@render iconBox('size-12')}
		<div class="flex min-w-0 grow flex-col gap-0.5">
			{#if loaded}
				<button
					type="button"
					onclick={apply}
					class="reveal truncate text-left text-[15px] font-semibold leading-tight text-contrast after:absolute after:inset-0 after:rounded-2xl focus:outline-none"
					aria-label="Apply {cardInfo.displayName}{active ? ' (active)' : ''}"
				>
					{cardInfo.displayName}
				</button>
				<span class="reveal flex min-w-0 items-center gap-1.5 text-xs text-foreground/70">
					<a
						href={publisherUrl}
						target="_blank"
						rel="noopener"
						class="relative z-10 truncate hover:text-accent1 hover:underline"
						>{cardInfo.publisher.displayName}</a
					>
					{#if installs !== undefined}
						<span aria-hidden="true">·</span>
						<span class="shrink-0" title="{installs.toLocaleString('en')} installs"
							>{compact.format(installs)} installs</span
						>
					{/if}
					{#if rating}
						<span aria-hidden="true">·</span>
						<span class="shrink-0">★ {rating.toFixed(1)}</span>
					{/if}
				</span>
				{#if cardInfo.shortDescription}
					<span class="reveal truncate text-xs text-contrast/60">{cardInfo.shortDescription}</span>
				{/if}
			{:else}
				<div class="h-4 w-2/3 skeleton rounded bg-theme-300"></div>
				<div class="mt-1 h-3 w-1/2 skeleton rounded bg-theme-300"></div>
			{/if}
		</div>
		<div class="shrink-0">
			{#if loaded}{@render status()}{/if}
		</div>
	</div>
{:else}
	<div
		class="group relative flex h-full flex-col gap-3 rounded-2xl bg-theme-600 p-4 ring-1 ring-black/5 transition-all hover:-translate-y-0.5 hover:ring-accent1/40 has-[:focus-visible]:ring-accent1 dark:ring-white/10 {active
			? '!ring-2 !ring-accent1'
			: ''}"
	>
		<div class="flex items-start justify-between gap-2">
			{@render iconBox('size-14')}
			{#if loaded}{@render status()}{/if}
		</div>
		<div class="mt-auto flex min-w-0 flex-col gap-0.5">
			{#if loaded}
				<button
					type="button"
					onclick={apply}
					class="reveal line-clamp-2 text-left font-semibold leading-snug text-contrast after:absolute after:inset-0 after:rounded-2xl focus:outline-none"
					aria-label="Apply {cardInfo.displayName}{active ? ' (active)' : ''}"
				>
					{cardInfo.displayName}
				</button>
				<a
					href={publisherUrl}
					target="_blank"
					rel="noopener"
					class="reveal relative z-10 flex w-fit max-w-full items-center gap-1 text-xs text-foreground/70 hover:text-accent1 [&_svg]:stroke-current"
				>
					<span class="truncate">{cardInfo.publisher.displayName}</span>
					<ArrowUpRight class="size-3 shrink-0" />
				</a>
			{:else}
				<div class="h-4 w-3/4 skeleton rounded bg-theme-300"></div>
				<div class="mt-1 h-3 w-1/2 skeleton rounded bg-theme-300"></div>
			{/if}
		</div>
	</div>
{/if}
