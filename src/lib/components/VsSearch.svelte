<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { localStorageService } from '#lib/services/local-storage.js';
	import { writeThemeMetaCookie } from '#lib/services/vs-theme.js';
	import { DEFAULT_THEME_META } from '#lib/services/theme-cookie.js';
	import MissingIcon from '#lib/icons/MissingIcon.svelte';

	let {
		onClicked,
		progress = 1,
		embedded = false
	}: { onClicked?: () => void; progress?: number; embedded?: boolean } = $props();

	const ssrMeta = page.data.ssrThemeMeta ?? null;
	const initial = ssrMeta ?? DEFAULT_THEME_META;

	let themeName = $state<string | null>(initial.name);
	let themeAuthor = $state<string | null>(initial.author);
	let themeIconUrl = $state<string | null>(initial.icon || null);
	let themeIconData = $state<string | null>(null);
	const themeIcon = $derived(themeIconUrl || themeIconData);

	function toIconSrc(icon: string | null) {
		if (!icon || !icon.trim()) return null;
		return icon.startsWith('data:image') ? icon : 'data:image/png;base64,' + icon;
	}

	onMount(() => {
		const name = localStorageService.get('theme_name');
		if (name) {
			themeName = name;
			themeAuthor = localStorageService.get('theme_author');
			themeIconUrl = localStorageService.get('theme_icon_url') || null;
			themeIconData = toIconSrc(localStorageService.get('theme_icon'));
			// Themes applied before the cookie carried all of this: mirror them so the next load renders right.
			const id = localStorageService.get('theme_id') ?? '';
			if (!ssrMeta || ssrMeta.id !== id) writeThemeMetaCookie(name, themeAuthor ?? '', themeIconUrl ?? '', id);
		}

		return localStorageService.valueChanges.subscribe((change) => {
			if (!change) return;
			if (change.key === 'theme_name') themeName = change.value;
			if (change.key === 'theme_author') themeAuthor = change.value;
			if (change.key === 'theme_icon_url') themeIconUrl = change.value || null;
			if (change.key === 'theme_icon') themeIconData = toIconSrc(change.value);
		});
	});
</script>

<button
	type="button"
	onclick={() => onClicked?.()}
	aria-label="Change theme (current: {themeName ?? 'Beige'})"
	class="flex h-11 max-w-full items-center gap-2.5 rounded-full py-1 pl-1 pr-3 text-left transition-[transform,box-shadow,background-color] duration-200 hover:scale-105 active:scale-95 sm:max-w-64 {embedded
		? 'hover:bg-theme-900/60'
		: 'bg-theme-600 text-contrast shadow-light ring-1 ring-black/10 hover:ring-accent1/50 dark:ring-white/10'}"
>
	{#if themeIcon}
		<img
			id="theme_icon"
			src={themeIcon}
			alt=""
			class="size-9 shrink-0 select-none rounded-full bg-theme-900 object-contain p-1"
		/>
	{:else}
		<span id="theme_icon" class="flex size-9 shrink-0 items-center justify-center rounded-full bg-theme-900">
			<MissingIcon class="size-5 stroke-contrast opacity-50" />
		</span>
	{/if}
	<span class="flex min-w-0 flex-col leading-tight">
		<span class="truncate text-sm font-semibold">{themeName ?? 'Beige'}</span>
		<span
			class="truncate text-[11px] leading-[14px] {embedded ? '' : 'text-muted'}"
			style="height: {progress * 14}px; opacity: {progress}">{themeAuthor ?? 'efeenesc'}</span
		>
	</span>
	<span class="ml-1 flex shrink-0 -space-x-1.5" aria-hidden="true">
		<span class="size-3.5 rounded-full bg-accent1 ring-2 ring-theme-600"></span>
		<span class="size-3.5 rounded-full bg-accent2 ring-2 ring-theme-600"></span>
		<span class="size-3.5 rounded-full bg-foreground ring-2 ring-theme-600"></span>
	</span>
</button>
