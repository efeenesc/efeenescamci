import { describe, it, expect, vi, afterEach } from 'vitest';
import { get } from 'svelte/store';

// Vitest transforms with the SSR condition, so $app/environment reports
// browser=false even under jsdom. Force it to true for these tests.
vi.mock('$app/environment', () => ({
	browser: true,
	dev: false,
	building: false
}));

import { windowService } from '@services/window';

afterEach(() => {
	vi.useRealTimers();
});

describe('windowService', () => {
	it('detects non-touch devices for the default jsdom user agent', () => {
		expect(windowService.isTouchDevice()).toBe(false);
	});

	it('detects touch devices from the user agent', () => {
		const original = navigator.userAgent;
		Object.defineProperty(navigator, 'userAgent', {
			value:
				'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
			configurable: true
		});
		try {
			expect(windowService.isTouchDevice()).toBe(true);
		} finally {
			Object.defineProperty(navigator, 'userAgent', {
				value: original,
				configurable: true
			});
		}
	});

	it('reports the window size', () => {
		Object.defineProperty(window, 'innerWidth', {
			value: 1234,
			configurable: true,
			writable: true
		});
		Object.defineProperty(window, 'innerHeight', {
			value: 567,
			configurable: true,
			writable: true
		});
		try {
			expect(windowService.getWindowSize()).toEqual({ x: 1234, y: 567 });
		} finally {
			Object.defineProperty(window, 'innerWidth', {
				value: 1024,
				configurable: true,
				writable: true
			});
			Object.defineProperty(window, 'innerHeight', {
				value: 768,
				configurable: true,
				writable: true
			});
		}
	});

	it('init() publishes the window size and is idempotent', () => {
		windowService.init();
		windowService.init(); // second call must be a no-op

		let latest = { x: -1, y: -1 };
		const unsub = windowService.sizeObservable.subscribe((v) => (latest = v));
		unsub();

		// The store is initialized with the current window size during init()
		expect(get(windowService.sizeObservable)).toEqual({
			x: window.innerWidth,
			y: window.innerHeight
		});
	});

	it('resize updates the size store unless overflow is hidden', () => {
		windowService.init();

		Object.defineProperty(window, 'innerWidth', {
			value: 800,
			configurable: true,
			writable: true
		});

		// Overflow hidden (e.g. drawer open) → resize is ignored
		document.body.style.overflow = 'hidden';
		window.dispatchEvent(new Event('resize'));
		expect(get(windowService.sizeObservable).x).toBe(1024);

		// Overflow restored → resize updates the store
		document.body.style.removeProperty('overflow');
		window.dispatchEvent(new Event('resize'));
		expect(get(windowService.sizeObservable).x).toBe(800);

		Object.defineProperty(window, 'innerWidth', {
			value: 1024,
			configurable: true,
			writable: true
		});
	});

	it('scroll events are throttled to ~3ms', async () => {
		windowService.init();

		Object.defineProperty(window, 'scrollY', {
			value: 0,
			configurable: true,
			writable: true
		});

		// Let the throttle window expire since init()
		await new Promise((r) => setTimeout(r, 10));

		window.scrollY = 123;
		window.dispatchEvent(new Event('scroll'));
		expect(get(windowService.scrollObservable)).toBe(123);

		// Immediate second event → throttled away
		window.scrollY = 456;
		window.dispatchEvent(new Event('scroll'));
		expect(get(windowService.scrollObservable)).toBe(123);

		// After the throttle window → next event goes through
		await new Promise((r) => setTimeout(r, 10));
		window.dispatchEvent(new Event('scroll'));
		expect(get(windowService.scrollObservable)).toBe(456);
	});
});