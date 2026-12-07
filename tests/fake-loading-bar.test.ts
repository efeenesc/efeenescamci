import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { get } from 'svelte/store';
import { fakeLoadingBarService } from '#lib/services/fake-loading-bar.js';

describe('fakeLoadingBarService', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		// Deterministic progress: incr = random() * modifier
		vi.spyOn(Math, 'random').mockReturnValue(0.5);
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
		// Reset any state left behind by the test
		fakeLoadingBarService.setStrategy('pageload');
		fakeLoadingBarService.complete('pageload');
	});

	it('start() resets value to 0 and state to started', () => {
		fakeLoadingBarService.start();
		expect(get(fakeLoadingBarService.value)).toBe(0);
		expect(get(fakeLoadingBarService.state)).toBe('started');
	});

	it('progress creeps up with the diminishing-step modifier', () => {
		fakeLoadingBarService.start();

		// val < 25 → modifier 3; incr = 0.5 * 3 = 1.5 → round(0 + 1.5) = 2
		vi.advanceTimersByTime(100);
		expect(get(fakeLoadingBarService.value)).toBe(2);

		// Jump into the "< 50" band: modifier 2; incr = 0.5 * 2 = 1
		fakeLoadingBarService.value.set(30);
		vi.advanceTimersByTime(100);
		expect(get(fakeLoadingBarService.value)).toBe(31);

		// "< 75" band: modifier 1; incr = 0.5 → round(60.5) = 61
		fakeLoadingBarService.value.set(60);
		vi.advanceTimersByTime(100);
		expect(get(fakeLoadingBarService.value)).toBe(61);

		// "< 99" band: modifier 0.7; incr = 0.35 → round(80.35) = 80
		fakeLoadingBarService.value.set(80);
		vi.advanceTimersByTime(100);
		expect(get(fakeLoadingBarService.value)).toBe(80);
	});

	it('stops creeping at 99', () => {
		fakeLoadingBarService.start();
		fakeLoadingBarService.value.set(99);
		vi.advanceTimersByTime(500);
		// update() early-returns at >= 99 — value never moves past 99
		expect(get(fakeLoadingBarService.value)).toBe(99);
	});

	it('complete() snaps to 100 and stops the interval', () => {
		fakeLoadingBarService.start();
		vi.advanceTimersByTime(300);

		fakeLoadingBarService.complete();
		expect(get(fakeLoadingBarService.value)).toBe(100);
		expect(get(fakeLoadingBarService.state)).toBe('completed');

		// interval must be cleared — value stays at 100
		vi.advanceTimersByTime(500);
		expect(get(fakeLoadingBarService.value)).toBe(100);
	});

	it('complete() ignores a mismatched strategy', () => {
		fakeLoadingBarService.start();

		// Strategy is "pageload"; completing with "custom" must be a no-op
		fakeLoadingBarService.complete('custom');
		expect(get(fakeLoadingBarService.state)).toBe('started');
		expect(get(fakeLoadingBarService.value)).not.toBe(100);
	});

	it('custom strategy: only complete("custom") works, then resets to pageload', () => {
		fakeLoadingBarService.start();
		fakeLoadingBarService.setStrategy('custom');

		// A pageload completion is ignored while strategy is custom
		fakeLoadingBarService.complete('pageload');
		expect(get(fakeLoadingBarService.state)).toBe('started');

		// The custom completion works
		fakeLoadingBarService.complete('custom');
		expect(get(fakeLoadingBarService.state)).toBe('completed');
		expect(get(fakeLoadingBarService.value)).toBe(100);

		// Strategy reset to pageload — the next default completion works again
		fakeLoadingBarService.start();
		fakeLoadingBarService.complete();
		expect(get(fakeLoadingBarService.state)).toBe('completed');
	});
});