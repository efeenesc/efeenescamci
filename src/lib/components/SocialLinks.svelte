<script lang="ts">
	let { class: className = '' }: { class?: string } = $props();

	const chip =
		'flex size-10 items-center justify-center rounded-xl transition-transform duration-200 hover:-translate-y-0.5 hover:-rotate-3 active:translate-y-0';
</script>

<div
	class="flex w-fit gap-1.5 rounded-2xl bg-theme-600/60 p-1.5 shadow-light ring-1 ring-black/10 backdrop-blur-sm dark:ring-white/10 {className}"
>
	<a
		href="https://github.com/efeenesc"
		target="_blank"
		rel="noopener"
		aria-label="GitHub"
		class="{chip} bg-gradient-to-tl from-neutral-800 to-neutral-900 p-1.5"
	>
		<img class="pointer-events-none size-full select-none object-contain" src="/github-mark-white.png" alt="" />
	</a>
	<a
		href="https://linkedin.com/in/efeenescamci"
		target="_blank"
		rel="noopener"
		aria-label="LinkedIn"
		class="{chip} bg-gradient-to-tl from-[#0a66c2] to-blue-400 p-1.5"
	>
		<img class="pointer-events-none size-full select-none object-contain" src="/InBug-White-Inverse.png" alt="" />
	</a>
	<a
		href="mailto:hello@efeenescamci.com"
		aria-label="Email"
		class="{chip} bg-gradient-to-tl from-theme-300 to-theme-900 p-2"
	>
		<svg viewBox="0 0 24 24" fill="none" class="size-full stroke-contrast" aria-hidden="true">
			<path
				d="M7.39999 6.32003L15.89 3.49003C19.7 2.22003 21.77 4.30003 20.51 8.11003L17.68 16.6C15.78 22.31 12.66 22.31 10.76 16.6L9.91999 14.08L7.39999 13.24C1.68999 11.34 1.68999 8.23003 7.39999 6.32003Z"
				stroke-width="1.5"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			<path d="M10.11 13.6501L13.69 10.0601" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
	</a>
</div>
