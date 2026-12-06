import type { Action } from 'svelte/action';
import { windowService } from '@services/window';

interface RegisteredElement {
	el: HTMLElement;
	val: number;
	useTransform: boolean;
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

	getAllElements().forEach(({ el, val, useTransform }) => {
		let origPad: string;
		let newPad: string;

		if (useTransform) {
			origPad = el.style.transform;
			newPad = `translateX(${val}px)`;
			el.style.transform = newPad;
		} else {
			origPad = el.style.marginRight;
			newPad = el.style.marginRight + val + 'px';
			el.style.marginRight = newPad;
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

	getAllElements().forEach(({ el, useTransform }) => {
		if (useTransform) {
			el.style.transform = el.dataset['originalPad']!;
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
 * Usage: `<div use:correctOverflow={{ padBy: 11 }}>`
 */
export const correctOverflow: Action<
	HTMLElement,
	{ padBy?: number; useTransform?: boolean } | undefined
> = (node, params = {}) => {
	const entry: RegisteredElement = {
		el: node,
		val: params.padBy ?? 10,
		useTransform: params.useTransform ?? false,
	};
	elements.add(entry);

	return {
		update(nextParams = {}) {
			entry.val = nextParams.padBy ?? 10;
			entry.useTransform = nextParams.useTransform ?? false;
		},
		destroy() {
			elements.delete(entry);
		},
	};
};