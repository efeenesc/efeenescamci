export const SKELETON_CYCLE_MS = 1100;

/** Resolves when `el`'s current skeleton pulse cycle ends, so content never cuts an animation short. */
export function afterSkeletonCycle(el: Element | null | undefined): Promise<void> {
	if (!el || typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
		return Promise.resolve();
	}
	return new Promise((resolve) => {
		const done = () => {
			el.removeEventListener('animationiteration', done);
			clearTimeout(timer);
			resolve();
		};
		const timer = setTimeout(done, SKELETON_CYCLE_MS + 100);
		el.addEventListener('animationiteration', done);
	});
}
