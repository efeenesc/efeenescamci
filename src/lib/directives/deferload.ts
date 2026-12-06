import type { Action } from 'svelte/action';

/**
 * Port of the Angular DeferLoadDirective (`[defer]` + `(deferLoad)`).
 *
 * Fires the given callback once the element scrolls into the viewport,
 * then disconnects the observer.
 *
 * Usage: `<div use:deferLoad={beginLoading}>`
 */
export const deferLoad: Action<HTMLElement, () => void> = (node, callback) => {
	const observer = new IntersectionObserver((entries) => {
		if (entries[0].isIntersecting) {
			callback();
			observer.disconnect();
		}
	});
	observer.observe(node);

	return {
		destroy() {
			observer.disconnect();
		},
	};
};