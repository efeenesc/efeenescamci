<script lang="ts">
	import { VSFilterBody, type VSExtension } from '@apptypes/vs-types';
	import { getFilteredResults } from '@services/vs-theme';
	import { localStorageService } from '@services/local-storage';
	import { VsCardStyle } from '@apptypes/card';
	import VsCard from '@components/VsCard.svelte';
	import { deferLoad } from '@directives/deferload';
	import { heading } from '@stores/heading-toc';
	import beigeIcon from '@icons/beigeiconb64';

	const favoriteThemes = [
		'0',
		'c56274bf-4605-4ffe-8302-a1c94ca32e76', // Noir
		'f5d7ffda-c1d6-4070-ba80-803c705a1ee6', // Monokai Pro
		'469aea7c-9f56-40d2-bf75-2874886663be', // C64 Purple Pro
		'043cbe69-59a0-4952-a548-2366587a1226', // GitHub Theme
		'26a529c9-2654-4b95-a63f-02f6a52429e6' // One Dark Pro
	];

	const defaultTheme: VSExtension = {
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
	};

	let placeholders = $state<VSExtension[]>(
		favoriteThemes.map((id) => {
			return { extensionId: id } as VSExtension;
		})
	);

	const vsCardTheme = new VsCardStyle({
		bg300Class: 'bg-theme-600',
		bg900Class: 'bg-theme-900',
		hoverClass: 'group-hover:bg-highlight-solid',
		fgTextClass: 'text-foreground',
		fgTextAccent: 'text-accent1',
		fgSvg: '[&_svg]:fill-accent1'
	});

	async function beginLoading() {
		// Parity note: the Angular original stored the current theme id here but
		// never read it; kept the read for behavioral parity (no visible effect).
		void localStorageService.get('theme_id');

		await Promise.all(
			favoriteThemes.map(async (themeId, idx) => {
				let newValue: VSExtension | undefined;
				if (themeId !== '0') {
					const filter = new VSFilterBody();
					filter.addSearchFilter(themeId);
					filter.filters[0].pageSize = 1;

					const val = await getFilteredResults(filter);

					if (val && val.results[0] && val.results[0].extensions[0]) {
						newValue = val.results[0].extensions[0];
					}
				} else {
					newValue = defaultTheme;
				}

				// BUGFIX vs. Angular original: the original assigned `undefined`
				// to the placeholder when the lookup came up empty, crashing the
				// template. Skip the update instead.
				if (!newValue) return;
				placeholders[idx] = newValue;
			})
		);
	}
</script>

<div
	use:deferLoad={beginLoading}
	class="relative flex min-h-full w-full grow flex-col items-center justify-center py-2"
>
	<h1
		use:heading
		class="mb-4 self-start text-xl font-extrabold text-foreground antialiased md:text-2xl lg:text-3xl"
	>
		Themes
	</h1>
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
	<div class="z-0 grid w-full grid-cols-2 flex-wrap gap-2 sm:grid-cols-3">
		{#each placeholders as ext (ext.extensionId)}
			<div class="aspect-square">
				<VsCard cardInfo={ext} cardStyle={vsCardTheme} />
			</div>
		{/each}
	</div>
</div>