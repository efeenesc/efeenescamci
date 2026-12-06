import { writable } from 'svelte/store';

/**
 * Height of the hero/header "portal" content container, in pixels.
 *
 * In the Angular app, TopBar read this from the PortalService's embedded view
 * (`getPortalContent('header')`) to know at which scroll position the
 * scrolled top-bar background should be applied. Here the root layout tracks
 * the portal container's height with a ResizeObserver and stores it here;
 * TopBar subscribes to it.
 */
export const portalHeaderHeight = writable<number>(0);