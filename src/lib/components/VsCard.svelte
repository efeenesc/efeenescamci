<script lang="ts">
	import { untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import { browser } from '$app/env';
	import { page } from '$app/state';
	import type { VSExtension } from '#lib/types/vs-types.js';
	import { afterSkeletonCycle } from '#lib/services/skeleton.js';
	import {
		activeThemeId,
		themeApplyState,
		applyExtensionTheme,
		cancelThemeApply,
		marketplaceIconUrl,
		extensionStatistic,
		setDefaultColorScheme
	} from '#lib/services/vs-theme.js';
	import MissingIcon from '#lib/icons/MissingIcon.svelte';
	import ArrowUpRight from '#lib/icons/ArrowUpRight.svelte';
	import XMark from '#lib/icons/XMark.svelte';
	import beigeIcon from '#lib/icons/beigeiconb64.js';

	let {
		cardInfo,
		variant = 'row',
		match = ''
	}: {
		cardInfo: VSExtension;
		variant?: 'row' | 'tile';
		match?: string;
	} = $props();

	const BEIGE_ID = '0';
	const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

	let iconFailed = $state(false);
	let iconLoaded = $state(false);

	// A cached or server-rendered image can finish before hydration, so its load event never reaches us.
	function checkLoaded(img: HTMLImageElement) {
		if (img.complete && img.naturalWidth > 0) iconLoaded = true;
	}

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
	const nameParts = $derived.by(() => {
		const name = cardInfo.displayName ?? '';
		const q = match.trim().toLowerCase();
		const at = q ? name.toLowerCase().indexOf(q) : -1;
		return at < 0 ? null : [name.slice(0, at), name.slice(at, at + q.length), name.slice(at + q.length)];
	});
	const icon = $derived(
		typeof cardInfo.extensionIcon === 'string' ? cardInfo.extensionIcon : marketplaceIconUrl(cardInfo, variant === 'tile' ? 'large' : 'small')
	);
	// The store is filled from localStorage, which the server can't see; the meta cookie stands in until hydration.
	const currentId = $derived(browser ? $activeThemeId : (page.data.ssrThemeMeta?.id ?? ''));
	const active = $derived((currentId || BEIGE_ID) === cardInfo.extensionId);
	const applying = $derived(
		$themeApplyState.status === 'applying' && $themeApplyState.extensionId === cardInfo.extensionId
			? $themeApplyState.progress
			: null
	);
	// Downloads often finish in a few ms; the bar eases to 100% so the progress is actually visible.
	const shown = new Tween(0, { duration: 500, easing: cubicOut });
	let progressVisible = $state(false);

	$effect(() => {
		const p = applying;
		const succeeded = active;
		untrack(() => {
			if (p !== null) {
				progressVisible = true;
				shown.target = p;
			} else if (progressVisible) {
				if (!succeeded) {
					progressVisible = false;
					void shown.set(0, { duration: 0 });
					return;
				}
				void shown.set(100).then(() =>
					setTimeout(() => {
						if (applying !== null) return;
						progressVisible = false;
						void shown.set(0, { duration: 0 });
					}, 250)
				);
			}
		});
	});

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
			{#if !iconLoaded}
				<div class="skeleton absolute inset-0 rounded-xl bg-theme-300"></div>
			{/if}
			<img
				use:checkLoaded
				onload={() => (iconLoaded = true)}
				src={icon}
				alt=""
				loading="lazy"
				decoding="async"
				draggable="false"
				onerror={() => (iconFailed = true)}
				class="size-full select-none rounded-xl object-contain {iconLoaded ? 'reveal' : 'opacity-0'}"
			/>
		{:else}
			<div class="reveal flex size-full items-center justify-center rounded-xl bg-theme-300">
				<MissingIcon class="size-1/2 stroke-foreground opacity-50" />
			</div>
		{/if}
	</div>
{/snippet}

{#snippet progressBar()}
	{#if progressVisible}
		<div
			class="pointer-events-none absolute inset-x-4 bottom-2 h-1 overflow-hidden rounded-full bg-theme-300"
			aria-hidden="true"
		>
			<div class="h-full rounded-full bg-progress" style="width: {Math.max(shown.current, 3)}%"></div>
		</div>
	{/if}
{/snippet}

{#snippet status()}
	{#if progressVisible}
		<span class="flex items-center gap-1.5 text-xs font-semibold tabular-nums text-accent1">
			{Math.round(shown.current)}%
			{#if applying !== null}
				<button
					type="button"
					class="relative z-10 flex size-6 items-center justify-center rounded-full hover:bg-theme-300"
					aria-label="Cancel applying {cardInfo.displayName}"
					onclick={cancelThemeApply}
				>
					<XMark class="size-3 fill-foreground" />
				</button>
			{/if}
		</span>
	{:else if failed}
		<span class="text-xs font-semibold text-error">Failed · Retry</span>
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
		class="group relative flex items-center gap-3 rounded-2xl p-2.5 pr-3 transition-[background-color,padding] duration-200 hover:bg-list-hover {progressVisible
			? 'pb-6'
			: ''} has-[:focus-visible]:bg-list-hover {active
			? '!bg-list-active'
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
					{#if nameParts}{nameParts[0]}<mark class="bg-transparent text-list-match">{nameParts[1]}</mark
						>{nameParts[2]}{:else}{cardInfo.displayName}{/if}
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
					<span class="reveal truncate text-xs text-muted">{cardInfo.shortDescription}</span>
				{/if}
			{:else}
				<div class="h-4 w-2/3 skeleton rounded bg-theme-300"></div>
				<div class="mt-1 h-3 w-1/2 skeleton rounded bg-theme-300"></div>
			{/if}
		</div>
		<div class="shrink-0">
			{#if loaded}{@render status()}{/if}
		</div>
		{@render progressBar()}
	</div>
{:else}
	<div
		class="group relative flex h-full flex-col gap-3 rounded-2xl bg-theme-600 p-4 shadow-light ring-1 ring-black/5 transition-all hover:-translate-y-0.5 hover:ring-accent1/40 has-[:focus-visible]:ring-focus dark:ring-white/10 {active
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
		{@render progressBar()}
	</div>
{/if}
