import type { ColorScheme } from '#lib/classes/colorscheme.js';

/**
 * Cookie mirror of the active theme.
 *
 * The client applies themes by setting CSS variables on `<html>` (see
 * `changeColorVariables` in vs-theme.ts). To make the *server-rendered* HTML
 * carry the same palette — so the first bytes, view-source, and no-JS loads
 * don't show the default Beige Light scheme — the active theme is mirrored
 * into a cookie here and re-parsed during SSR (see the root layout's `load`).
 *
 * This module must stay free of DOM/browser imports: it runs on the server.
 */

export const THEME_COOKIE = 'vs_theme';

/** One year — themes are a persistent preference. */
const MAX_AGE = 60 * 60 * 24 * 365;

/** Strict hex palette: #rgb / #rrggbb / #rgba / #rrggbbaa. */
const HEX = /^#[0-9a-fA-F]{3,8}$/;

/** Fields that must be present and non-empty for the payload to be usable. */
const REQUIRED_COLOR_FIELDS = [
	'theme900',
	'theme600',
	'theme300',
	'text',
	'accent1',
	'accent2',
	'border1',
	'contrast',
	'inverse',
	'system'
] as const;

/** Optional workbench colours, each exposed as `--<name>`; components fall back when one is missing. */
export const THEME_VARS = [
	'selection',
	'scrollbar',
	'scrollbar-hover',
	'link',
	'link-hover',
	'code-bg',
	'code-fg',
	'quote-bg',
	'quote-border',
	'line-number',
	'line-number-active',
	'focus',
	'progress',
	'list-hover',
	'list-active',
	'list-match',
	'menu-bg',
	'menu-border',
	'shadow',
	'muted',
	'button-bg',
	'button-fg',
	'error',
	'warning'
] as const;

export type ThemeVar = (typeof THEME_VARS)[number];
export type ThemeVars = Partial<Record<ThemeVar, string>>;

/** Keeps only known names with hex values; one bad entry shouldn't cost the whole palette. */
export function sanitizeThemeVars(raw: unknown): ThemeVars {
	const out: ThemeVars = {};
	if (!raw || typeof raw !== 'object') return out;
	for (const name of THEME_VARS) {
		const v = (raw as Record<string, unknown>)[name];
		if (typeof v === 'string' && HEX.test(v)) out[name] = v;
	}
	return out;
}

/** Fields that may legitimately be empty (a theme without a highlight). */
const OPTIONAL_COLOR_FIELDS = ['highlight', 'highlight_solid'] as const;

export interface SsrTheme {
	name: string;
	theme: 'light' | 'dark';
	theme900: string;
	theme600: string;
	theme300: string;
	text: string;
	accent1: string;
	accent2: string;
	border1: string;
	contrast: string;
	inverse: string;
	highlight: string;
	highlight_solid: string;
	system: string;
	vars: ThemeVars;
}

/** Serializes the CSS-relevant subset of a ColorScheme for the cookie. */
export function serializeTheme(cs: ColorScheme): string {
	return JSON.stringify({
		name: cs.name,
		theme: cs.theme,
		theme900: cs.theme900,
		theme600: cs.theme600,
		theme300: cs.theme300,
		text: cs.text,
		accent1: cs.accent1,
		accent2: cs.accent2,
		border1: cs.border1,
		contrast: cs.contrast,
		inverse: cs.inverse,
		highlight: cs.highlight,
		highlight_solid: cs.highlight_solid,
		system: cs.system,
		vars: sanitizeThemeVars(cs.vars)
	});
}

/**
 * Parses a cookie value (raw or URL-encoded) into a validated theme.
 * Returns null for anything that isn't a well-formed, safe payload — the
 * cookie is a public input, so it is validated like one before it ever
 * reaches a `<style>` block.
 */
export function parseTheme(raw: string | null | undefined): SsrTheme | null {
	if (!raw) return null;

	let obj: unknown;
	try {
		obj = JSON.parse(raw);
	} catch {
		try {
			obj = JSON.parse(decodeURIComponent(raw));
		} catch {
			return null;
		}
	}

	if (!obj || typeof obj !== 'object') return null;
	const o = obj as Record<string, unknown>;

	if (o.theme !== 'light' && o.theme !== 'dark') return null;
	if (typeof o.name !== 'string') return null;

	for (const field of REQUIRED_COLOR_FIELDS) {
		const v = o[field];
		if (typeof v !== 'string' || !HEX.test(v)) return null;
	}
	for (const field of OPTIONAL_COLOR_FIELDS) {
		const v = o[field];
		if (v !== '' && v !== undefined && (typeof v !== 'string' || !HEX.test(v)))
			return null;
	}

	return {
		name: o.name,
		theme: o.theme,
		theme900: o.theme900 as string,
		theme600: o.theme600 as string,
		theme300: o.theme300 as string,
		text: o.text as string,
		accent1: o.accent1 as string,
		accent2: o.accent2 as string,
		border1: o.border1 as string,
		contrast: o.contrast as string,
		inverse: o.inverse as string,
		highlight: (o.highlight as string) || '',
		highlight_solid: (o.highlight_solid as string) || '',
		system: o.system as string,
		vars: sanitizeThemeVars(o.vars)
	};
}

/**
 * Builds the `:root` CSS that reproduces what `changeColorVariables` applies
 * on the client — including the accent1-equals-text fallback and the mixed
 * `--system` color — plus the system palette for the theme's light/dark mode
 * so `bg-system-*` utilities resolve before the inline script runs.
 */
export function buildThemeCss(cs: SsrTheme): string {
	const accent1 =
		cs.accent1 === cs.text ? cs.accent2 || cs.accent1 : cs.accent1;

	const declarations: [string, string][] = [
		['--theme-900', cs.theme900],
		['--theme-600', cs.theme600],
		['--theme-300', cs.theme300],
		['--foreground', cs.text],
		['--accent1', accent1],
		['--accent2', cs.accent2],
		['--border1', cs.border1],
		['--contrast', cs.contrast],
		['--inverse', cs.inverse],
		['--highlight', cs.highlight],
		['--highlight-solid', cs.highlight_solid],
		['--system', `color-mix(in srgb, ${cs.theme900} 50%, ${cs.system} 50%)`]
	];

	const systemPalette: [string, string][] = (
		[
			['--system-900', '900'],
			['--system-700', '700'],
			['--system-600', '600'],
			['--system-300', '300'],
			['--system-200', '200']
		] as [string, string][]
	).map(([cssVar, token]) => [cssVar, `var(--${cs.theme}-system-${token})`]);

	const vars = THEME_VARS.filter((name) => cs.vars[name]).map(
		(name) => [`--${name}`, cs.vars[name]!] as [string, string]
	);

	const all = [...declarations, ...vars, ...systemPalette].filter(
		([, value]) => value !== ''
	);

	return `:root{${all.map(([k, v]) => `${k}:${v}`).join(';')}}`;
}

/** Cookie attribute suffix for `document.cookie` writes (client-side). */
export function themeCookieAttributes(): string {
	const secure =
		typeof location !== 'undefined' && location.protocol === 'https:'
			? '; secure'
			: '';
	return `path=/; max-age=${MAX_AGE}; samesite=lax${secure}`;
}

/**
 * Wraps theme CSS in a style tag for SSR head injection. Built here (rather
 * than in a component template) so CSS-extraction tooling never sees a
 * `<style>` element whose contents are Svelte expressions.
 */
export function buildThemeStyleTag(css: string | null | undefined): string {
	if (!css) return '';
	return `<style>${css}</style>`;
}
export const THEME_META_COOKIE = 'vs_theme_meta';

export interface ThemeMeta {
	name: string;
	author: string;
	icon: string;
	/** Marketplace extension id; empty for the built-in Beige. */
	id: string;
}

export const DEFAULT_THEME_META: ThemeMeta = { name: 'Beige', author: 'efeenesc', icon: '/beige_icon.jpg', id: '' };

const MAX_META_TEXT = 120;
const ICON_URL = /^(\/[^/\\]|https:\/\/[a-z0-9.-]+\.(vsassets\.io|visualstudio\.com)\/)/i;

export function serializeThemeMeta(meta: ThemeMeta): string {
	return JSON.stringify(meta);
}

/** The cookie is a public input: only short strings and an icon on our origin or the marketplace CDN pass. */
export function parseThemeMeta(raw: string | null | undefined): ThemeMeta | null {
	if (!raw) return null;
	let o: unknown;
	try {
		o = JSON.parse(raw);
	} catch {
		return null;
	}
	if (!o || typeof o !== 'object') return null;
	const { name, author, icon, id = '' } = o as Record<string, unknown>;
	if (typeof name !== 'string' || !name || name.length > MAX_META_TEXT) return null;
	if (typeof author !== 'string' || author.length > MAX_META_TEXT) return null;
	if (typeof icon !== 'string' || icon.length > 1024 || (icon && !ICON_URL.test(icon))) return null;
	if (typeof id !== 'string' || !/^[0-9a-f-]{0,64}$/i.test(id)) return null;
	return { name, author, icon, id };
}
