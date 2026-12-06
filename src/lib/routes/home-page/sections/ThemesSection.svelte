<script lang="ts">
	import { onMount } from 'svelte';
	import { VSFilterBody, type VSExtension } from '@apptypes/vs-types';
	import { getFilteredResults, activeThemeVariantName } from '@services/vs-theme';
	import { localStorageService } from '@services/local-storage';
	import { themeDrawerOpen } from '@stores/theme-drawer';
	import VsCard from '@components/VsCard.svelte';
	import SectionTitle from '@components/SectionTitle.svelte';
	import { deferLoad } from '@directives/deferload';
	import beigeIcon from '@icons/beigeiconb64';

	const favoriteThemes = [
		'0',
		'c56274bf-4605-4ffe-8302-a1c94ca32e76', // Noir
		'f5d7ffda-c1d6-4070-ba80-803c705a1ee6', // Monokai Pro
		'469aea7c-9f56-40d2-bf75-2874886663be', // C64 Purple Soft
		'043cbe69-59a0-4952-a548-2366587a1226', // Github Theme (Thomas Pink)
		'26a529c9-2654-4b95-a63f-02f6a52429e6' // One Dark Pro
	];

	const beige = {
		publisher: {
			displayName: 'efeenesc',
			publisherId: '0',
			publisherName: 'efeenesc',
			flags: '0',
			isDomainVerified: true,
			domain: 'efeenescamci.com'
		},
		extensionId: '0',
		extensionName: 'Beige',
		displayName: 'Beige',
		extensionIcon: beigeIcon,
		flags: '0',
		lastUpdated: '',
		publishedDate: '',
		releaseDate: '',
		shortDescription: '',
		versions: [],
		categories: [],
		tags: [],
		statistics: [],
		deploymentType: 0
	} satisfies VSExtension;

	let favorites = $state<VSExtension[]>(
		favoriteThemes.map((id) => (id === '0' ? beige : ({ extensionId: id } as VSExtension)))
	);

	let themeName = $state('Beige');
	let themeAuthor = $state('efeenesc');

	const palette = [
		{ name: 'base', v: '--theme-900' },
		{ name: 'surface', v: '--theme-600' },
		{ name: 'raised', v: '--theme-300' },
		{ name: 'text', v: '--foreground' },
		{ name: 'accent', v: '--accent1' },
		{ name: 'accent 2', v: '--accent2' },
		{ name: 'line', v: '--highlight-solid' }
	];

	const punct = 'text-contrast/60';
	const key = 'text-foreground';
	const str = 'text-accent1';
	const lines = $derived([
		[{ t: '{', c: punct }],
		[
			{ t: '  "workbench.colorTheme"', c: key },
			{ t: ': ', c: punct },
			{ t: `"${$activeThemeVariantName || themeName}"`, c: str },
			{ t: ',', c: punct }
		],
		[
			{ t: '  "theme.publisher"', c: key },
			{ t: ': ', c: punct },
			{ t: `"${themeAuthor}"`, c: str },
			{ t: ',', c: punct }
		],
		[
			{ t: '  "editor.fontFamily"', c: key },
			{ t: ': ', c: punct },
			{ t: '"Inter Tight"', c: str }
		],
		[{ t: '}', c: punct }]
	]);

	async function loadFavorites() {
		const ids = favoriteThemes.filter((id) => id !== '0');
		const filter = new VSFilterBody();
		filter.addExtensionIds(ids);
		filter.setPage(1, ids.length);
		const found = (await getFilteredResults(filter).catch(() => null))?.results?.[0]?.extensions ?? [];
		favorites = favorites.map((f) => found.find((e) => e.extensionId === f.extensionId) ?? f);
	}

	onMount(() => {
		themeName = localStorageService.get('theme_name') ?? 'Beige';
		themeAuthor = localStorageService.get('theme_author') ?? 'efeenesc';
		return localStorageService.valueChanges.subscribe((c) => {
			if (c?.key === 'theme_name') themeName = c.value;
			if (c?.key === 'theme_author') themeAuthor = c.value;
		});
	});
</script>

<div use:deferLoad={loadFavorites} class="flex w-full min-w-0 flex-col">
	<SectionTitle title="Themes" />

	<div class="mb-4 w-full flex-col text-contrast">
		<p class="mb-4">
			I couldn't decide on a theme or a color scheme. Choose one yourself from
			the
			<b style="--color: var(--accent2)">Visual Studio marketplace!</b>
		</p>
		<p>
			Click the theme button on the top right corner to search for your favorite
			Visual Studio Code theme, or pick from one of my favorites:
		</p>
	</div>

	<figure
		class="mt-2 overflow-hidden rounded-2xl bg-theme-600 shadow-light ring-1 ring-black/10 dark:ring-white/10"
		aria-label="The theme this site is wearing right now"
	>
		<div class="flex items-center gap-2 border-b border-black/5 bg-theme-300/60 px-4 py-2.5 dark:border-white/5">
			<span class="size-3 rounded-full bg-[#ff5f57]"></span>
			<span class="size-3 rounded-full bg-[#febc2e]"></span>
			<span class="size-3 rounded-full bg-[#28c840]"></span>
			<span class="ml-3 font-mono text-xs text-contrast/60">settings.json</span>
		</div>
		<pre class="overflow-x-auto py-4 font-mono text-[13px] leading-6 sm:text-sm"><code>{#each lines as line, i (i)}<span class="flex {i === 1 ? 'bg-highlight' : ''}"><span class="inline-block w-10 shrink-0 select-none pr-4 text-right text-contrast/30">{i + 1}</span><span class="pr-4">{#each line as tok, j (j)}<span class={tok.c}>{tok.t}</span>{/each}</span></span>{/each}</code></pre>
		<figcaption class="grid grid-cols-7 border-t border-black/5 dark:border-white/5">
			{#each palette as p (p.v)}
				<div class="flex flex-col">
					<span class="h-8 w-full sm:h-10" style="background: var({p.v})"></span>
					<span class="truncate px-1 py-1.5 text-center font-mono text-[10px] text-contrast/60 sm:text-[11px]"
						>{p.name}</span
					>
				</div>
			{/each}
		</figcaption>
	</figure>

	<div class="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
		{#each favorites as ext (ext.extensionId)}
			<VsCard cardInfo={ext} variant="tile" />
		{/each}
	</div>

	<button type="button" class="ui-pill mt-4 self-start" onclick={() => themeDrawerOpen.set(true)}>
		Browse all marketplace themes
	</button>
</div>
