import { writable, type Readable } from 'svelte/store';
import { browser } from '$app/environment';

export interface WindowSize {
	x: number;
	y: number;
}

function throttle(fn: () => void, duration: number) {
	let time = performance.now();
	return function () {
		if (time + duration - performance.now() < 0) {
			fn();
			time = performance.now();
		}
	};
}

/**
 * Port of the Angular WindowService.
 * Tracks window scroll/resize and forwards them to Svelte stores.
 */
function createWindowService() {
	const scrollObservable = writable<number>(0);
	const sizeObservable = writable<WindowSize>({ x: 0, y: 0 });

	function getWindowSize(): WindowSize {
		return {
			x: window.innerWidth,
			y: window.innerHeight
		};
	}

	function isTouchDevice(): boolean {
		if (!browser) return false;
		const ua = navigator.userAgent;
		return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|mobile|CriOS/i.test(
			ua
		);
	}

	let initialized = false;

	return {
		scrollObservable: scrollObservable as Readable<number>,
		sizeObservable: sizeObservable as Readable<WindowSize>,

		/**
		 * Starts listening to window events. Call once from a component's onMount
		 * (browser only). Safe to call multiple times.
		 */
		init() {
			if (!browser || initialized) return;
			initialized = true;

			window.addEventListener('resize', () => {
				if (document.body.style.overflow !== 'hidden') {
					sizeObservable.set(getWindowSize());
				}
			});

			window.addEventListener(
				'scroll',
				throttle(() => {
					scrollObservable.set(window.scrollY);
				}, 3)
			);

			sizeObservable.set(getWindowSize());
		},

		getWindowSize,
		isTouchDevice
	};
}

export const windowService = createWindowService();
