<script lang="ts">
	import type { NormalCardInfo } from '#lib/types/card.js';

	let { info }: { info: NormalCardInfo } = $props();

	let loaded = $state(false);

	let isSameHost = $derived(info.source_url.startsWith('/'));
</script>

<a
	href={info.source_url}
	target={isSameHost ? null : '_blank'}
	class="card relative flex w-full gap-3 rounded-2xl bg-theme-600 p-4 shadow-light transition-shadow ring-1 ring-black/5 hover:ring-accent1/40 focus-visible:outline-none focus-visible:ring-focus dark:ring-white/10"
>
	{#if info.icon_url}
		<div
			class="relative block aspect-square h-fit w-14 shrink-0 items-center justify-center justify-self-center overflow-hidden rounded-xl bg-theme-900 xs:w-16"
		>
			{#if !loaded}
				<div class="block aspect-square h-full w-full bg-system-600"></div>
			{/if}
			<img
				loading="lazy"
				onload={() => (loaded = true)}
				onerror={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')}
				src={info.icon_url}
				alt={info.name + 'icon'}
				class="pointer-events-none"
			/>
		</div>
	{/if}

	<div class="flex flex-col">
		<h2 class="font-semibold text-contrast">
			{info.name}
		</h2>
		<p class="text-sm text-contrast/75 lg:text-base">
			{info.desc}
		</p>
	</div>
</a>
