<script lang="ts">
	import gsap from 'gsap';

	let { progress }: { progress?: number } = $props();

	let progressBar = $state<HTMLDivElement>();

	// Port of the Angular effect() that animates the bar to the given progress
	$effect(() => {
		if (progress !== undefined && progressBar) {
			gsap.to(progressBar, {
				width: progress + '%',
				duration: 0.05,
				ease: 'power1.inOut'
			});
		}
	});
</script>

<div
	class="block size-full items-center justify-center overflow-hidden rounded-full bg-theme-300 outline outline-1 outline-border1"
>
	<div bind:this={progressBar} class="h-full w-0 bg-blue-500"></div>
</div>