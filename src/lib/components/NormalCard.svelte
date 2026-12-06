<script lang="ts">
	import type { NormalCardInfo } from '@apptypes/card';

	let { info }: { info: NormalCardInfo } = $props();

	let loaded = $state(false);

	let isSameHost = $derived(info.source_url.startsWith('/'));
</script>

<a
	href={info.source_url}
	target={isSameHost ? null : '_blank'}
	class="card relative flex w-full gap-3 rounded-2xl bg-theme-600 p-3 shadow-light transition-all hover:-translate-y-1 hover:bg-highlight-solid active:translate-y-1 active:shadow-dark-inset"
>
	{#if info.icon_url}
		<div
			class="relative block aspect-square h-fit w-14 shrink-0 items-center justify-center justify-self-center overflow-hidden rounded-xl bg-theme-900 xs:w-20"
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
		<h2 class="font-semibold text-foreground">
			{info.name}
		</h2>
		<p class="text-contrast">
			{info.desc}
		</p>
	</div>
</a>

<style>
	/* Port of the Angular NormalCardComponent styles (ViewEncapsulation.None) */
	:global(.card) {
		transition-property: transform;
		transition-duration: var(--duration, 400ms);
		transition-timing-function: cubic-bezier(0.25, 0.46, 0.45, 0.94);
		transition-delay: var(--delay, 0ms);
	}
</style>