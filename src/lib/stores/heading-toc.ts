import { writable, derived, get } from 'svelte/store';
import { fakeLoadingBarService } from '#lib/services/fake-loading-bar.js';

export interface HeadingMeta {
	el: HTMLElement;
	type: 1 | 2 | 3 | 4 | 5 | 6;
}

/**
 * Port of the Angular HeadingDirective's static state.
 * Tracks heading elements on the page, their visibility (via IntersectionObserver)
 * and computes the active heading index for the table of contents.
 */
const tocElements = writable<HeadingMeta[]>([]);
const visibleMap = writable<Map<HTMLElement, boolean>>(new Map());
export const activeIndex = writable<number>(-1);

export const orderedTocElements = derived(tocElements, (elements) =>
	[...elements].sort(orderDOMElements),
);

let observer: IntersectionObserver | null = null;
let lastScrollY = 0;
let initialized = false;

function orderDOMElements(a: HeadingMeta, b: HeadingMeta): number {
	/**
	 * if POSITION_PRECEDING (2), subtracting by 3 returns negative value;
	 * if POSITION_FOLLOWING (4), subtracting by 3 returns positive value
	 */
	return b.el.compareDocumentPosition(a.el) - 3;
}

function ensureInitialized() {
	if (initialized || typeof window === 'undefined') return;
	initialized = true;
	lastScrollY = window.scrollY;

	// Port of the Angular HeadingDirective constructor's loader subscription:
	// once the (fake) loading bar completes, scroll to the URL hash if present.
	fakeLoadingBarService.state.subscribe((state) => {
		if (state === 'completed') {
			setTimeout(() => handleHashChange(), 200); // arbitrary timeout, could've subscribed to items here but too lazy
		}
	});

	// Mirror of the Angular effect(): recompute active index when visibility changes
	visibleMap.subscribe(() => {
		const metas = get(orderedTocElements);
		const vis = get(visibleMap);

		if (metas.length === 0) {
			activeIndex.set(-1);
			return;
		}

		const idx = metas.findIndex((m) => vis.get(m.el) === true);

		if (idx === -1) {
			const currentScrollY = window.scrollY;
			const scrollingUp = currentScrollY < lastScrollY;
			const currentIndex = get(activeIndex);

			if (scrollingUp && currentIndex > 0) {
				activeIndex.set(currentIndex - 1);
			}

			lastScrollY = currentScrollY;
		} else {
			activeIndex.set(idx);
			lastScrollY = window.scrollY;
		}
	});
}

function ensureObserver(): IntersectionObserver {
	if (!observer) {
		observer = new IntersectionObserver(
			(entries) => {
				visibleMap.update((map) => {
					let changed = false;
					const next = new Map(map);
					for (const entry of entries) {
						const target = entry.target as HTMLElement;
						const newState = entry.isIntersecting;
						if (next.get(target) !== newState) {
							next.set(target, newState);
							changed = true;
						}
					}
					return changed ? next : map;
				});
			},
			{ rootMargin: '0% 0px 0% 0px', threshold: 0 },
		);
	}
	return observer;
}

export function getTag(el: HTMLElement): number {
	switch (el.tagName) {
		case 'H1':
		case 'H2':
		case 'H3':
		case 'H4':
		case 'H5':
		case 'H6':
			return Number(el.tagName.slice(1, 2));
		default:
			return -1;
	}
}

/**
 * Registers a heading element with the TOC state. Returns a cleanup function
 * (used by the `heading` Svelte action and by components directly).
 */
export function registerHeading(el: HTMLElement, type: HeadingMeta['type']) {
	ensureInitialized();

	const meta: HeadingMeta = { el, type };
	tocElements.update((elements) => [...elements, meta]);
	ensureObserver().observe(el);

	return () => {
		observer?.unobserve(el);

		tocElements.update((elements) =>
			elements.filter((item) => item.el !== el),
		);

		visibleMap.update((map) => {
			const next = new Map(map);
			next.delete(el);
			return next;
		});

		if (get(tocElements).length === 0) {
			observer?.disconnect();
			observer = null;
			activeIndex.set(-1);
		}
	};
}

/** Also the heading's `id`, so `#slug` links work before (or without) JS. */
export function headingSlug(text: string): string {
	return text.trim().replaceAll(' ', '-').toLocaleLowerCase();
}

/** Upgrades the anchor's jump into a smooth scroll that keeps the URL in sync. */
function onAnchorClick(this: HTMLAnchorElement, e: MouseEvent) {
	if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
	e.preventDefault();
	window.history.replaceState(null, '', this.hash);

	const { top } = this.parentElement!.getBoundingClientRect();
	scrollTo({ behavior: 'smooth', top: Math.floor(window.scrollY + top - 100) });
}

/**
 * Svelte action replacing the `[is-heading]` Angular directive.
 * Registers the heading in the TOC state; pass `excludeLink: true` to skip
 * the click-to-link behaviour.
 */
export function heading(
	node: HTMLElement,
	params: { excludeLink?: boolean } | undefined = {},
) {
	const tag = getTag(node);
	if (tag === -1) return { destroy() {} };

	const anchor = params.excludeLink
		? null
		: node.querySelector<HTMLAnchorElement>(':scope > a.heading-anchor');
	anchor?.addEventListener('click', onAnchorClick);

	const cleanup = registerHeading(node, tag as HeadingMeta['type']);
	return {
		destroy() {
			anchor?.removeEventListener('click', onAnchorClick);
			cleanup();
		},
	};
}

export function handleHashChange() {
	const encodedHeading = window.location.hash;
	if (!encodedHeading) return;

	try {
		const decodedHeading = decodeURIComponent(
			encodedHeading.replaceAll('-', ' ').slice(1),
		);
		scrollToHeading(decodedHeading);
	} catch {
		console.warn('Failed to decode heading hash:', encodedHeading);
	}
}

export function scrollToHeading(headingText: string) {
	const elements = get(orderedTocElements);
	const targetElement = elements.find(
		(meta) =>
			meta.el.textContent?.trim().toLocaleLowerCase() ===
			headingText.toLocaleLowerCase(),
	);

	if (targetElement) {
		const { top } = targetElement.el.getBoundingClientRect();
		scrollTo({ behavior: 'smooth', top: window.scrollY + top - 100 });
	}
}
