<script lang="ts">
	import { browser } from '$app/environment';
	import { fakeLoadingBarService } from '@services/fake-loading-bar';

	// Port of the ErrorPageComponent constructor: complete the loading bar.
	// (In the Angular original this was a no-op unless a previous page had
	// left the strategy set to "custom"; kept for behavioral parity.)
	if (browser) {
		fakeLoadingBarService.complete('custom');
	}
</script>

<div class="relative mx-auto flex h-max flex-col gap-12 overflow-hidden">
	<div class="hidden flex-col items-center justify-center p-8 text-center sm:block">
		<p class="mb-4 text-xl text-foreground">
			Whoops! This page seems to have wandered off somewhere.
		</p>
		<a href="/" class="text-lg text-accent1 underline">
			Let's head back home
		</a>
	</div>
</div>