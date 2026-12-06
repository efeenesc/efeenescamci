<script lang="ts">
	import { onMount } from 'svelte';
	import { localStorageService } from '@services/local-storage';
	import MissingIcon from '@icons/MissingIcon.svelte';

	let { onClicked, progress = 1 }: { onClicked?: () => void; progress?: number } = $props();

	let themeName = $state<string | null>(null);
	let themeAuthor = $state<string | null>(null);
	let themeIcon = $state<string | null>(null);

	function toIconSrc(icon: string | null) {
		if (!icon || !icon.trim()) return null;
		return icon.startsWith('data:image') ? icon : 'data:image/png;base64,' + icon;
	}

	onMount(() => {
		themeName = localStorageService.get('theme_name');
		themeAuthor = localStorageService.get('theme_author');
		themeIcon = toIconSrc(localStorageService.get('theme_icon'));

		return localStorageService.valueChanges.subscribe((change) => {
			if (!change) return;
			if (change.key === 'theme_name') themeName = change.value;
			if (change.key === 'theme_author') themeAuthor = change.value;
			if (change.key === 'theme_icon') themeIcon = toIconSrc(change.value);
		});
	});
</script>

<button
	type="button"
	onclick={() => onClicked?.()}
	aria-label="Change theme (current: {themeName ?? 'Beige'})"
	class="flex h-11 max-w-full sm:max-w-64 items-center gap-2.5 rounded-full bg-theme-600 py-1 pl-1 pr-3 text-left text-contrast shadow-light ring-1 ring-black/10 transition-[transform,box-shadow] duration-200 hover:scale-105 hover:ring-accent1/50 active:scale-95 dark:ring-white/10"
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
			class="truncate text-[11px] leading-[14px] text-contrast/60"
			style="height: {progress * 14}px; opacity: {progress}">{themeAuthor ?? 'efeenesc'}</span
		>
	</span>
	<span class="ml-1 flex shrink-0 -space-x-1.5" aria-hidden="true">
		<span class="size-3.5 rounded-full bg-accent1 ring-2 ring-theme-600"></span>
		<span class="size-3.5 rounded-full bg-accent2 ring-2 ring-theme-600"></span>
		<span class="size-3.5 rounded-full bg-foreground ring-2 ring-theme-600"></span>
	</span>
</button>
