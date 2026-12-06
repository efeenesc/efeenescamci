<script lang="ts">
	import gsap from 'gsap';
	import { onMount } from 'svelte';
	import { localStorageService } from '@services/local-storage';
	import MissingIcon from '@icons/MissingIcon.svelte';

	let {
		animationSeekAt = 0,
		onClicked,
		class: className = ''
	}: {
		animationSeekAt?: number;
		onClicked?: () => void;
		class?: string;
	} = $props();

	let vsSearch = $state<HTMLDivElement>();
	let vsThemeAuthor = $state<HTMLSpanElement>();
	let vsThemeName = $state<HTMLSpanElement>();

	let themeName = $state<string | null>(null);
	let themeAuthor = $state<string | null>(null);
	let themeIcon = $state<string | null>(null);

	let valueChangesUnsub: (() => void) | undefined;

	function restoreThemeInformation() {
		themeAuthor = localStorageService.get('theme_author');
		themeName = localStorageService.get('theme_name');
		const icon = localStorageService.get('theme_icon');
		if (!icon) return;

		if (icon.startsWith('data:image')) {
			themeIcon = icon;
		} else {
			themeIcon = 'data:image/png;base64,' + icon;
		}
	}

	function cardClicked() {
		onClicked?.();
	}

	function keyPressed(event: KeyboardEvent) {
		if (event.key === 'Enter') cardClicked();
	}

	function playScrollAnimation(progress: number) {
		if (!vsThemeAuthor || !vsThemeName) return;

		gsap.to(vsThemeAuthor, {
			opacity: progress,
			duration: 0.01,
			ease: 'none',
			force3D: true
		});

		const translateY = (1 - progress) * 50;

		gsap.to(vsThemeName, {
			y: translateY + '%',
			duration: 0.01,
			ease: 'none',
			force3D: true,
			transformOrigin: 'center top'
		});
	}

	// Port of the Angular effect(): replay the scroll animation on progress change
	$effect(() => {
		playScrollAnimation(animationSeekAt);
	});

	onMount(() => {
		restoreThemeInformation();
		valueChangesUnsub = localStorageService.valueChanges.subscribe((obj) => {
			if (!obj) return;
			switch (obj.key) {
				case 'theme_author':
					themeAuthor = obj.value;
					break;

				case 'theme_name':
					themeName = obj.value;
					break;

				case 'theme_icon':
					if (obj.value.trim() === '') {
						themeIcon = null;
					} else if (obj.value.startsWith('data:image')) {
						themeIcon = obj.value;
					} else {
						themeIcon = 'data:image/png;base64,' + obj.value;
					}
					break;
			}
		});

		return () => valueChangesUnsub?.();
	});
</script>

<div
	bind:this={vsSearch}
	class="flex w-fit cursor-pointer select-none flex-row gap-2.5 {className}"
	tabindex="0"
	onkeydown={keyPressed}
	onclick={cardClicked}
>
	<!-- Safari fix - need div to enforce aspect-square on img -->
	<div class="z-20 aspect-square h-full object-contain">
		{#if themeIcon}
			<img
				id="theme_icon"
				alt={'Icon for ' + themeName}
				class="pointer-events-none aspect-square h-full w-full select-none rounded-full bg-none object-contain p-1"
				src={themeIcon}
			/>
		{:else}
			<div
				id="theme_icon"
				class="pointer-events-none aspect-square h-full w-full select-none rounded-full bg-system-600 bg-none object-contain p-1.5"
			>
				<MissingIcon class="aspect-square h-full w-full stroke-contrast opacity-60" />
			</div>
		{/if}
	</div>
	<div class="z-20 flex h-full flex-col justify-center overflow-visible">
		<span
			bind:this={vsThemeName}
			class="relative text-base font-semibold leading-tight text-ellipsis text-nowrap"
		>
			{themeName}
		</span>
		<span bind:this={vsThemeAuthor} class="text-xs leading-tight opacity-100"
			>{themeAuthor}</span
		>
	</div>
</div>