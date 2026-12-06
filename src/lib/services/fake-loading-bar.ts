import { writable, derived, get } from 'svelte/store';

export type LoadingBarState = 'started' | 'completed';
export type LoadingStrategy = 'pageload' | 'custom';

/**
 * Port of the Angular FakeLoadingBarService.
 *
 * Fakes page-load progress: value creeps toward 99 with diminishing steps,
 * then snaps to 100 when navigation/load completes.
 */
function createFakeLoadingBarService() {
	const state = writable<LoadingBarState>('started');
	const value = writable<number>(0);

	let strategy: LoadingStrategy = 'pageload';
	let updateInterval: ReturnType<typeof setInterval> | undefined;

	/** Updates loading bar progress by faking progress. */
	function update() {
		let modifier: number;
		const val = get(value);

		if (val < 25) {
			modifier = 3;
		} else if (val < 50) {
			modifier = 2;
		} else if (val < 75) {
			modifier = 1;
		} else if (val < 99) {
			modifier = 0.7;
		} else {
			return;
		}

		const incr = Math.random() * modifier;
		value.set(Math.round(val + incr));
	}

	return {
		state,
		value,

		/** Start the loading animation. */
		start() {
			state.set('started');
			value.set(0);

			if (updateInterval) clearInterval(updateInterval);
			updateInterval = setInterval(update, 100);
		},

		/**
		 * Complete the loading bar. The bar quickly moves to its 100% completed state.
		 *
		 * @param strategy use "custom" if the current page has set the loading strategy to "custom".
		 */
		complete(completeStrategy: LoadingStrategy = 'pageload') {
			if (completeStrategy !== strategy) return;
			state.set('completed');
			value.set(100);

			if (updateInterval) clearInterval(updateInterval);
			updateInterval = undefined;
			strategy = 'pageload'; // reset the strategy to pageload
		},

		/**
		 * Set page load strategy.
		 *
		 * - pageload (default): loading is complete when navigation completes.
		 * - custom: for pages that need additional data before display; call
		 *   `setStrategy('custom')` then `complete('custom')` when done.
		 *
		 * The strategy resets to "pageload" after complete is called.
		 */
		setStrategy(newStrategy: LoadingStrategy = 'custom') {
			strategy = newStrategy;
		}
	};
}

export const fakeLoadingBarService = createFakeLoadingBarService();
