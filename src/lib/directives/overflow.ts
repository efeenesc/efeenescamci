import type { Action } from 'svelte/action';
import { windowService } from '#lib/services/window.js';

interface RegisteredElement {
	el: HTMLElement;
	val?: number;
	useTransform: boolean;
	usePadding: boolean;
}

interface OverflowParams {
	padBy?: number;
	useTransform?: boolean;
	usePadding?: boolean;
}

function scrollbarWidth(): number {
	return window.innerWidth - document.documentElement.clientWidth;
}

/**
 * Port of the Angular OverflowDirective.
 *
 * Registers absolutely positioned elements so their padding can be corrected
 * while the document overflow is set to 'hidden' (e.g. while the drawer is
 * open), preventing them from shifting when the scrollbar disappears.
 */
const elements = new Set<RegisteredElement>();

export function getAllElements(): RegisteredElement[] {
	return Array.from(elements);
}

/**
 * Corrects document overflow being set to 'hidden' by getting registered
 * elements' margin-right (or transform) before setting it to the value
 * specified in 'padBy'. This prevents the element from shifting when the
 * overflow is set to 'hidden'.
 *
 * Call this right before setting overflow to 'hidden'.
 */
export function preOverflowHidden(): void {
	if (typeof window === 'undefined') return;
	if (window.innerWidth - document.body.clientWidth === 0) return;
	const measured = scrollbarWidth();

	getAllElements().forEach(({ el, val, useTransform, usePadding }) => {
		const amount = val ?? measured;
		let origPad: string;

		if (useTransform) {
			origPad = el.style.transform;
			el.style.transform = `translateX(${amount}px)`;
		} else if (usePadding) {
			origPad = el.style.paddingRight;
			const current = parseFloat(getComputedStyle(el).paddingRight) || 0;
			el.style.paddingRight = current + amount + 'px';
		} else {
			origPad = el.style.marginRight;
			el.style.marginRight = el.style.marginRight + amount + 'px';
		}

		el.dataset['originalPad'] = origPad;
	});
}

/**
 * Resets the margin-right style of all registered elements.
 *
 * Call this right after setting overflow to its initial, non-hidden value.
 */
export function postOverflowHidden(): void {
	if (typeof window === 'undefined') return;
	if (window.innerWidth - document.body.clientWidth === 0) return;

	getAllElements().forEach(({ el, useTransform, usePadding }) => {
		if (useTransform) {
			el.style.transform = el.dataset['originalPad']!;
		} else if (usePadding) {
			el.style.paddingRight = el.dataset['originalPad']!;
		} else {
			el.style.marginRight = el.dataset['originalPad']!;
		}
	});
}

export function setOverflowHidden(): void {
	if (typeof document === 'undefined') return;
	if (!windowService.isTouchDevice()) {
		preOverflowHidden();
	}
	document.body.style.overflow = 'hidden';
}

export function removeOverflowHidden(): void {
	if (typeof document === 'undefined') return;
	document.body.style.removeProperty('overflow');
	if (!windowService.isTouchDevice()) {
		postOverflowHidden();
	}
}

/**
 * Svelte action replacing the `[correct-overflow]` Angular directive.
 *
 * Usage: `<div use:correctOverflow>` (pads by the measured scrollbar width),
 * `{ usePadding: true }` for fixed full-width bars, `{ padBy: n }` to override.
 */
export const correctOverflow: Action<HTMLElement, OverflowParams | undefined> = (
	node,
	params = {}
) => {
	const entry: RegisteredElement = {
		el: node,
		val: params.padBy,
		useTransform: params.useTransform ?? false,
		usePadding: params.usePadding ?? false
	};
	elements.add(entry);

	return {
		update(nextParams = {}) {
			entry.val = nextParams.padBy;
			entry.useTransform = nextParams.useTransform ?? false;
			entry.usePadding = nextParams.usePadding ?? false;
		},
		destroy() {
			elements.delete(entry);
		}
	};
};
