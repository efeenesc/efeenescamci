import type { LayoutServerLoad } from './$types';
import {
	parseTheme,
	buildThemeCss,
	parseThemeMeta,
	THEME_COOKIE,
	THEME_META_COOKIE
} from '#lib/services/theme-cookie.js';

/**
 * SSR theme fidelity pass.
 *
 * The visitor's saved theme is mirrored into a cookie by vs-theme.ts (see
 * theme-cookie.ts). Parsing it here lets the server render the correct
 * palette into the very first HTML bytes — so view-source, no-JS loads, and
 * the instant before the pre-paint script in app.html runs all show the
 * right scheme instead of a flash of the default Beige Light.
 *
 * The cookie is a public input: parseTheme validates it strictly (hex-only
 * color values, known theme mode) before buildThemeCss emits anything, so
 * nothing unvalidated ever reaches a <style> block. A malformed or absent
 * cookie simply falls back to the default palette.
 */
export const load = (({ cookies }) => {
	let ssrThemeCss: string | null = null;
	let ssrThemeVariant: string | null = null;
	try {
		const cs = parseTheme(cookies.get(THEME_COOKIE));
		if (cs) {
			ssrThemeCss = buildThemeCss(cs);
			ssrThemeVariant = cs.name || null;
		}
	} catch {
		// Cookie access/parse failed — fall back to the default palette.
	}
	return {
		ssrThemeCss,
		ssrThemeVariant,
		ssrThemeMeta: parseThemeMeta(cookies.get(THEME_META_COOKIE))
	};
}) satisfies LayoutServerLoad;