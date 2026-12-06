import { describe, it, expect, vi, afterEach } from 'vitest';

// Vitest transforms with the SSR condition, so $app/environment reports
// browser=false even under jsdom. Force it to true for these tests.
vi.mock('$app/environment', () => ({
	browser: true,
	dev: false,
	building: false
}));

import {
	correctOverflow,
	preOverflowHidden,
	postOverflowHidden,
	setOverflowHidden,
	removeOverflowHidden,
	getAllElements
} from '@directives/overflow';

// The Action type permits a void return; calling it directly in tests
// always yields the handle with destroy/update.
type OverflowHandle = {
	update: (params?: { padBy?: number; useTransform?: boolean; usePadding?: boolean }) => void;
	destroy: () => void;
};

function register(
	el: HTMLElement,
	params?: { padBy?: number; useTransform?: boolean; usePadding?: boolean }
): OverflowHandle {
	return correctOverflow(el, params) as unknown as OverflowHandle;
}

describe('correctOverflow (port of the Angular OverflowDirective)', () => {
	afterEach(() => {
		document.body.style.removeProperty('overflow');
	});

	it('setOverflowHidden pads registered elements by padBy', () => {
		const el = document.createElement('div');
		document.body.appendChild(el);

		const action = register(el, { padBy: 11 });
		try {
			// jsdom reports clientWidth 0 for the body, so the scrollbar-width
			// check (innerWidth - clientWidth === 0) does not bail out.
			setOverflowHidden();
			expect(document.body.style.overflow).toBe('hidden');
			expect(el.style.marginRight).toBe('11px');
			expect(el.dataset.originalPad).toBe('');

			removeOverflowHidden();
			expect(document.body.style.overflow).not.toBe('hidden');
			expect(el.style.marginRight).toBe('');
		} finally {
			action.destroy();
			el.remove();
		}
	});

	it('supports transform-based padding', () => {
		const el = document.createElement('div');
		el.style.transform = 'translateX(5px)';
		document.body.appendChild(el);

		const action = register(el, { padBy: 7, useTransform: true });
		try {
			preOverflowHidden();
			expect(el.style.transform).toBe('translateX(7px)');
			expect(el.dataset.originalPad).toBe('translateX(5px)');

			postOverflowHidden();
			expect(el.style.transform).toBe('translateX(5px)');
		} finally {
			action.destroy();
			el.remove();
		}
	});

	it('defaults to the measured scrollbar width', () => {
		const el = document.createElement('div');
		document.body.appendChild(el);
		const spy = vi
			.spyOn(document.documentElement, 'clientWidth', 'get')
			.mockReturnValue(window.innerWidth - 15);

		const action = register(el, undefined);
		try {
			setOverflowHidden();
			expect(el.style.marginRight).toBe('15px');
		} finally {
			action.destroy();
			el.remove();
			spy.mockRestore();
			document.body.style.removeProperty('overflow');
		}
	});

	it('pads fixed bars with padding instead of margin', () => {
		const el = document.createElement('div');
		el.style.paddingRight = '4px';
		document.body.appendChild(el);

		const action = register(el, { padBy: 10, usePadding: true });
		try {
			preOverflowHidden();
			expect(el.style.paddingRight).toBe('14px');
			expect(el.style.marginRight).toBe('');
			postOverflowHidden();
			expect(el.style.paddingRight).toBe('4px');
		} finally {
			action.destroy();
			el.remove();
		}
	});

	it('update() changes the registered padding', () => {
		const el = document.createElement('div');
		document.body.appendChild(el);

		const action = register(el, { padBy: 4 });
		try {
			action.update({ padBy: 9 });
			preOverflowHidden();
			expect(el.style.marginRight).toBe('9px');
		} finally {
			action.destroy();
			postOverflowHidden();
			el.remove();
		}
	});

	it('destroy() unregisters the element', () => {
		const el = document.createElement('div');
		document.body.appendChild(el);

		const action = register(el, { padBy: 11 });
		const before = getAllElements().length;
		action.destroy();
		expect(getAllElements()).toHaveLength(before - 1);
		el.remove();
	});
});