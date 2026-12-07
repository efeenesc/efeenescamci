<script lang="ts">
	import { onMount } from 'svelte';
	import gsap from 'gsap';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { orderedTocElements, activeIndex } from '#lib/stores/heading-toc.js';
	import { correctOverflow } from '#lib/directives/overflow.js';
	import SiteLogo from '#lib/icons/SiteLogo.svelte';
	import type { StaticTocItem } from '#lib/services/static-toc.js';
	import VsSearch from './VsSearch.svelte';

	let {
		onThemeButtonClicked,
		fallbackSections = []
	}: { onThemeButtonClicked?: () => void; fallbackSections?: StaticTocItem[] } = $props();

	const MAX_INLINE = 5;
	const SCROLL_OFFSET = 88;

	let ready = $state(false);
	let menuOpen = $state(false);
	let inlineList = $state<HTMLDivElement>();
	let menuButton = $state<HTMLButtonElement>();
	let menuList = $state<HTMLUListElement>();
	let logo = $state<HTMLButtonElement>();
	let pill = $state({ left: 0, width: 0 });

	// The hero's h1 (name or post title) is already in view at the top, so it isn't a section.
	const offset = $derived($orderedTocElements[0]?.el.closest('[data-hero]') ? 1 : 0);
	const sections = $derived<(StaticTocItem & { el?: HTMLElement })[]>(
		$orderedTocElements.length
			? $orderedTocElements.slice(offset).map((h) => ({ el: h.el, type: h.type, label: h.el.innerText.trim() }))
			: fallbackSections
	);
	const active = $derived($activeIndex - offset);
	const minLevel = $derived(sections.length ? Math.min(...sections.map((s) => s.type)) : 1);
	const inline = $derived(
		sections.length > 0 && sections.length <= MAX_INLINE && sections.every((s) => s.type === minLevel)
	);
	function scrollToSection(item: { el?: HTMLElement }) {
		menuOpen = false;
		if (!item.el) return;
		const { top } = item.el.getBoundingClientRect();
		window.scrollTo({ behavior: 'smooth', top: window.scrollY + top - SCROLL_OFFSET });
	}

	function measurePill() {
		const btn = inlineList?.querySelectorAll<HTMLElement>('[data-section]')[active];
		pill = btn ? { left: btn.offsetLeft, width: btn.offsetWidth } : { left: 0, width: 0 };
	}

	$effect(() => {
		void active;
		void sections.length;
		requestAnimationFrame(measurePill);
	});

	$effect(() => {
		if (!menuOpen) return;
		requestAnimationFrame(() =>
			menuList?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
		);
	});

	function onWindowClick(e: MouseEvent) {
		const t = e.target as Node;
		if (menuOpen && !menuButton?.contains(t) && !menuList?.contains(t)) menuOpen = false;
	}

	let dragStart: { x: number; y: number } | null = null;
	let dragged = false;

	function onLogoPointerDown(e: PointerEvent) {
		if (e.button !== 0 || !logo) return;
		dragStart = { x: e.clientX, y: e.clientY };
		dragged = false;
		logo.setPointerCapture(e.pointerId);
		document.body.classList.add('select-none');
	}

	function onLogoPointerMove(e: PointerEvent) {
		if (!dragStart || !logo) return;
		const x = e.clientX - dragStart.x;
		const y = e.clientY - dragStart.y;
		if (!dragged && Math.hypot(x, y) < 4) return;
		dragged = true;
		gsap.to(logo, { x, y, duration: 0.1 });
	}

	function onLogoPointerUp() {
		if (!dragStart || !logo) return;
		dragStart = null;
		document.body.classList.remove('select-none');
		if (dragged) gsap.to(logo, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(0.5, 0.5)' });
	}

	function onLogoClick() {
		if (dragged) {
			dragged = false;
			return;
		}
		if (logo) {
			gsap.to(logo, {
				scale: 0.8,
				rotate: (Math.random() - 0.5) * 100,
				duration: 0.1,
				ease: 'power2.out',
				onComplete: () => {
					if (logo) gsap.to(logo, { scale: 1, rotate: 0, duration: 0.25, ease: 'power2.in' });
				}
			});
		}
		if (page.url.pathname === '/') window.scrollTo({ behavior: 'smooth', top: 0 });
		else void goto('/');
	}

	function logoHover(on: boolean) {
		if (logo && !dragStart) gsap.to(logo, { scale: on ? 1.08 : 1, duration: 0.15, ease: 'power2.inOut' });
	}

	onMount(() => {
		ready = true;
	});
</script>

<svelte:window onclick={onWindowClick} onkeydown={(e) => e.key === 'Escape' && (menuOpen = false)} />

<div
	class="pointer-events-none fixed inset-x-0 top-3 z-30 flex justify-center px-3"
	use:correctOverflow={{ usePadding: true }}
	inert={!ready}
>
	<nav
		aria-label="Site"
		class="pointer-events-auto relative flex w-full items-center sm:w-auto sm:max-w-full gap-1 rounded-full bg-theme-600/85 p-1.5 text-contrast shadow-deep ring-1 ring-black/10 backdrop-blur-md dark:text-white dark:ring-white/10"
	>
		<button
			bind:this={logo}
			type="button"
			onclick={onLogoClick}
			onpointerdown={onLogoPointerDown}
			onpointermove={onLogoPointerMove}
			onpointerup={onLogoPointerUp}
			onpointercancel={onLogoPointerUp}
			onmouseenter={() => logoHover(true)}
			onmouseleave={() => logoHover(false)}
			aria-label={page.url.pathname === '/' ? 'Back to top' : 'Home'}
			class="relative z-10 flex size-11 shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-full bg-theme-900 fill-contrast p-1 active:cursor-grabbing dark:fill-white"
		>
			<SiteLogo />
		</button>

		{#if sections.length}
			<span class="mx-1 h-6 w-px shrink-0 bg-current opacity-15" aria-hidden="true"></span>

			{#if inline}
				<div bind:this={inlineList} class="relative hidden items-center md:flex">
					<span
						class="absolute inset-y-0 rounded-full bg-theme-900 transition-all duration-300 ease-out"
						style="left: {pill.left}px; width: {pill.width}px; opacity: {pill.width ? 1 : 0}"
						aria-hidden="true"
					></span>
					{#each sections as s, i (i)}
						<button
							type="button"
							data-section
							onclick={() => scrollToSection(s)}
							aria-current={i === active ? 'location' : undefined}
							class="relative rounded-full px-3.5 py-2.5 text-sm font-semibold transition-opacity {i === active
								? ''
								: 'opacity-65 hover:opacity-100'}">{s.label}</button
						>
					{/each}
				</div>
			{/if}

			<button
				bind:this={menuButton}
				type="button"
				aria-expanded={menuOpen}
				aria-haspopup="true"
				onclick={() => (menuOpen = !menuOpen)}
				class="flex min-w-0 max-w-32 shrink-[4] items-center gap-1.5 rounded-full px-3 py-2.5 text-sm font-semibold hover:bg-theme-900/60 md:max-w-60 {inline
					? 'md:hidden'
					: ''}"
			>
				<span class="truncate">{active >= 0 && sections[active] ? sections[active].label : 'Contents'}</span>
				<svg
					viewBox="0 0 16 16"
					class="size-3.5 shrink-0 fill-none stroke-current transition-transform {menuOpen ? 'rotate-180' : ''}"
					stroke-width="2"
					aria-hidden="true"><path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round" /></svg
				>
			</button>
		{/if}

		<span class="ml-auto mr-1 h-6 w-px shrink-0 bg-current opacity-15 sm:ml-1" aria-hidden="true"></span>

		<div class="min-w-0">
			<VsSearch onClicked={onThemeButtonClicked} embedded />
		</div>

		{#if menuOpen}
			<ul
				bind:this={menuList}
				class="absolute left-1/2 top-full mt-3 max-h-[min(60vh,28rem)] w-max min-w-52 max-w-[min(26rem,calc(100vw-1.5rem))] -translate-x-1/2 overflow-y-auto overscroll-contain rounded-2xl bg-menu p-1.5 shadow-deep ring-1 ring-menu-border"
			>
				{#each sections as s, i (i)}
					{@const depth = s.type - minLevel}
					<li>
						<button
							type="button"
							onclick={() => scrollToSection(s)}
							aria-current={i === active ? 'location' : undefined}
							title={s.label}
							class="w-full truncate rounded-xl py-2 pr-3 text-left transition-colors {depth === 0
								? 'text-sm font-semibold'
								: 'text-[13px] opacity-80'} {i === active ? 'bg-theme-900 !opacity-100' : 'hover:bg-theme-900/60'}"
							style="padding-left: {0.75 + Math.min(depth, 3) * 0.875}rem">{s.label}</button
						>
					</li>
				{/each}
			</ul>
		{/if}
	</nav>
</div>
