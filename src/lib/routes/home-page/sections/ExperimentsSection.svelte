<script lang="ts">
	import type { NormalCardInfo } from '#lib/types/card.js';
	import NormalCard from '#lib/components/NormalCard.svelte';
	import StackedCards from '#lib/components/StackedCards.svelte';
	import SectionTitle from '#lib/components/SectionTitle.svelte';


	const expCards: NormalCardInfo[] = [
		{
			id: 4,
			icon_url: '/logos/simple-invoice-latex.png',
			name: 'simple-invoice-latex',
			desc: 'A simple invoice generator. Comes with a nice LaTeX template; has a pipe-based date syntax in JSON. Built using TypeScript.',
			source_url: 'https://github.com/efeenesc/simple-invoice-latex',
			read_more: ''
		},
		{
			id: 3,
			icon_url: '/logos/WinFloatingDockPic.png',
			name: 'WinFloatingDock',
			desc: 'A floating, always-on-top transparent dock that functions like a minimal taskbar. Built using C++ and MSVC.',
			source_url: 'https://github.com/efeenesc/WinFloatingDock',
			read_more: ''
		},
		{
			id: 2,
			icon_url: '/logos/recap.png',
			name: 'Recap',
			desc: 'Get a Recap of your daily activity. Built using Go and Wails.',
			source_url: 'https://github.com/efeenesc/recap',
			read_more: ''
		},
		{
			id: 1,
			icon_url: '/logos/c-twig-server.png',
			name: 'c-twig-server',
			desc: 'C server that snaps like a twig. Educational purposes only.',
			source_url: 'https://github.com/efeenesc/c-twig-server',
			read_more: ''
		},
		{
			id: 0,
			icon_url: '/logos/efeenescamci-logo.png',
			name: 'efeenescamci',
			desc: 'This website. Built with SvelteKit and Go.',
			source_url: 'https://github.com/efeenesc/efeenescamci',
			read_more: ''
		}
	];
</script>

<div class="flex w-full flex-col">
	<SectionTitle title="Experiments" />

	<div class="relative z-[1] w-full">
		<p>A few side projects and tools I've built:</p>
		<div class="mt-6">
			<StackedCards items={expCards} key={(e) => e.name}>
				{#snippet card(exp)}<NormalCard info={exp} />{/snippet}
			</StackedCards>
		</div>
	</div>
</div>
