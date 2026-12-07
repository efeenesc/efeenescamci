import type { ThemeColors, ThemeType } from '#lib/classes/colorscheme.js';
import type { ThemeVar, ThemeVars } from '#lib/services/theme-cookie.js';

type Rgba = { r: number; g: number; b: number; a: number };

/** Surfaces further apart than this read as different colours, not shades of one background. */
const SAME_SURFACE_MAX_CONTRAST = 1.6;
const MIN_TEXT_CONTRAST = 3;
const MIN_ACCENT_CONTRAST = 2.5;
const MIN_BODY_CONTRAST = 4.5;
/** Below this a scrollbar, border or button would blend into the page. */
const MIN_VISIBLE_CONTRAST = 1.2;
/** Hover and selection washes only need to be noticeable, not readable. */
const MIN_WASH_CONTRAST = 1.08;
/** Opaque `widget.shadow` values are meant for thin widget edges; on large cards they need softening. */
const OPAQUE_SHADOW_ALPHA = '59';
/** Mid-grey backgrounds where the theme file's own `type` is a better guide than luminance. */
const AMBIGUOUS_LUMINANCE: [number, number] = [0.1, 0.3];
/** Relative luminance where black and white text have equal contrast. */
const DARK_LUMINANCE = 0.179;

export function parseHex(hex: string | undefined): Rgba | null {
	if (typeof hex !== 'string') return null;
	let h = hex.trim().replace(/^#/, '');
	if (!/^([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(h)) return null;
	if (h.length <= 4) h = [...h].map((c) => c + c).join('');
	const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
	return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
}

/** Colours that are mostly transparent can't serve as a background on their own. */
function solid(hex: string | undefined): string | undefined {
	const c = parseHex(hex);
	return c && c.a >= 0.5 ? hex : undefined;
}

export function luminance(hex: string | undefined): number | null {
	const c = parseHex(hex);
	if (!c) return null;
	const ch = (v: number) => {
		const s = v / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
}

export function contrast(a: string | undefined, b: string | undefined): number {
	const la = luminance(a);
	const lb = luminance(b);
	if (la === null || lb === null) return 0;
	return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function mix(a: string, b: string, t: number): string {
	const x = parseHex(a)!;
	const y = parseHex(b)!;
	const ch = (p: number, q: number) =>
		Math.round(p + (q - p) * t)
			.toString(16)
			.padStart(2, '0');
	return `#${ch(x.r, y.r)}${ch(x.g, y.g)}${ch(x.b, y.b)}`;
}

/** Composites a translucent colour over a background, which is what the eye actually sees. */
export function flatten(color: string, background: string): string {
	const c = parseHex(color)!;
	const hex = `#${[c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
	return c.a >= 1 ? hex : mix(background, hex, c.a);
}

export function modeOf(background: string | undefined, fallback: ThemeType, fileType?: unknown): ThemeType {
	const l = luminance(background);
	if (l === null) return fallback;
	const declared = fileType === 'light' || fileType === 'hcLight' ? 'light' : fileType === 'dark' || fileType === 'hc' ? 'dark' : null;
	if (declared && l > AMBIGUOUS_LUMINANCE[0] && l < AMBIGUOUS_LUMINANCE[1]) return declared;
	return l < DARK_LUMINANCE ? 'dark' : 'light';
}

function firstReadable(on: string | undefined, min: number, candidates: (string | undefined)[]) {
	if (!on) return candidates.find(Boolean);
	return candidates.find((c) => solid(c) && contrast(c, on) >= min);
}

/**
 * Maps a VS Code colour theme onto the site's palette roles.
 *
 * Light/dark comes from the chosen background, not `uiTheme`: some themes declare
 * `vs-dark` while shipping a white editor, which left white text on white cards.
 */
export function mapWorkbenchTheme(
	colors: Record<string, string>,
	token: (scope: string) => string | undefined,
	declared: ThemeType,
	fileType?: unknown
): { mode: ThemeType; colors: ThemeColors; vars: ThemeVars } {
	const editorBg = solid(colors['editor.background']);
	const sideBg = solid(colors['sideBar.background']);
	// Brand-coloured sidebars (Slack's aubergine, teal...) make a jarring page background.
	const sidebarFits = !!sideBg && (!editorBg || contrast(sideBg, editorBg) < SAME_SURFACE_MAX_CONTRAST);

	const base = sidebarFits ? sideBg : (editorBg ?? sideBg);
	const mode = modeOf(base, declared, fileType);
	const ink = mode === 'dark' ? '#ffffff' : '#000000';

	const surface = sidebarFits ? editorBg : base && mix(base, ink, 0.04);
	const input = solid(colors['input.background']);
	const raised =
		input && base && contrast(input, base) < SAME_SURFACE_MAX_CONTRAST ? input : base && mix(base, ink, 0.08);
	const on = surface ?? base;

	const text = firstReadable(on, MIN_TEXT_CONTRAST, [
		token('constant.other') ||
			token('variable.other.constant') ||
			token('constant.other.color') ||
			token('constant'),
		colors['editor.foreground'],
		colors['foreground']
	]);

	const accentFallbacks = [
		colors['textLink.foreground'],
		colors['button.background'],
		colors['focusBorder'],
		colors['activityBarBadge.background'],
		sidebarFits ? undefined : sideBg
	];
	const accent1 = firstReadable(on, MIN_ACCENT_CONTRAST, [token('string'), ...accentFallbacks]);
	// A brand sidebar that can't be the background is the theme's identity, so it leads the second accent.
	const accent2 = firstReadable(on, MIN_ACCENT_CONTRAST, [
		sidebarFits ? undefined : sideBg,
		token('variable.parameter'),
		...accentFallbacks
	]);

	const vars = workbenchVars(colors, { base, surface, raised, ink, sidebarFits });

	return {
		mode,
		vars,
		colors: {
			theme900: base,
			theme600: surface,
			theme300: raised,
			text,
			accent1,
			accent2,
			highlight: colors['editor.lineHighlightBackground'],
			border1:
				colors['panel.border'] ??
				colors['editorGroup.border'] ??
				colors['contrastBorder'] ??
				colors['sideBar.border']
		}
	};
}

type Surfaces = {
	base?: string;
	surface?: string;
	raised?: string;
	ink: string;
	sidebarFits: boolean;
};

/** Picks the optional workbench colours, dropping any that would be unreadable or invisible on the site. */
function workbenchVars(colors: Record<string, string>, { base, surface, raised, ink, sidebarFits }: Surfaces): ThemeVars {
	const vars: ThemeVars = {};
	const page = [base, surface].filter((c): c is string => !!parseHex(c));
	if (!page.length) return vars;

	const valid = (c: string | undefined): c is string => !!parseHex(c);
	const readable = (c: string | undefined, min: number, on: (string | undefined)[] = page) => {
		const bgs = on.filter(valid);
		return valid(c) && bgs.length > 0 && bgs.every((bg) => contrast(flatten(c, bg), bg) >= min) ? c : undefined;
	};
	// A background is only usable if the site's text still reads on top of it.
	const inkReadsOn = (bg: string | undefined) =>
		valid(bg) && page.every((p) => contrast(ink, flatten(bg, p)) >= MIN_BODY_CONTRAST) ? bg : undefined;
	const wash = (bg: string | undefined) =>
		inkReadsOn(bg) && page.every((p) => contrast(flatten(bg!, p), p) >= MIN_WASH_CONTRAST) ? bg : undefined;
	const put = (name: ThemeVar, value: string | undefined) => {
		if (value) vars[name] = value;
	};

	put('selection', inkReadsOn(colors['editor.selectionBackground']));
	put('scrollbar', readable(colors['scrollbarSlider.background'], MIN_VISIBLE_CONTRAST));
	put('scrollbar-hover', readable(colors['scrollbarSlider.hoverBackground'], MIN_VISIBLE_CONTRAST));

	put('link', readable(colors['textLink.foreground'], MIN_TEXT_CONTRAST));
	put('link-hover', readable(colors['textLink.activeForeground'], MIN_TEXT_CONTRAST));

	const codeBg = inkReadsOn(colors['textCodeBlock.background']);
	put('code-bg', codeBg);
	if (codeBg) put('code-fg', readable(colors['textPreformat.foreground'], MIN_TEXT_CONTRAST, page.map((p) => flatten(codeBg, p))));

	put('quote-bg', inkReadsOn(colors['textBlockQuote.background']));
	put('quote-border', readable(colors['textBlockQuote.border'], MIN_VISIBLE_CONTRAST));

	put('line-number', readable(colors['editorLineNumber.foreground'], 2, [surface]));
	put('line-number-active', readable(colors['editorLineNumber.activeForeground'], MIN_TEXT_CONTRAST, [surface]));

	put('focus', readable(colors['focusBorder'], MIN_TEXT_CONTRAST));
	put('progress', readable(colors['progressBar.background'], 2, [surface, raised]));

	// List colours are designed for the sidebar, so they only fit when the sidebar became the page.
	if (sidebarFits) {
		put('list-hover', wash(colors['list.hoverBackground']));
		put('list-active', wash(colors['list.inactiveSelectionBackground']) ?? wash(colors['list.activeSelectionBackground']));
	}
	// The match sits inside a name drawn in the page's ink, so it has to stand apart from it.
	const match = readable(colors['list.highlightForeground'], MIN_TEXT_CONTRAST);
	if (match && contrast(match, ink) >= 1.25) put('list-match', match);

	const menuBg = colors['menu.background'] ?? colors['editorWidget.background'];
	if (valid(menuBg) && parseHex(menuBg)!.a >= 0.9 && contrast(ink, menuBg) >= MIN_BODY_CONTRAST) {
		put('menu-bg', menuBg);
		put('menu-border', [colors['menu.border'], colors['editorWidget.border']].find(valid));
	}

	const shadow = colors['widget.shadow'];
	if (valid(shadow)) put('shadow', parseHex(shadow)!.a < 1 ? shadow : `${flatten(shadow, shadow)}${OPAQUE_SHADOW_ALPHA}`);
	put('muted', readable(colors['descriptionForeground'], MIN_BODY_CONTRAST));

	const buttonBg = colors['button.background'];
	const buttonFg = colors['button.foreground'] ?? '#ffffff';
	if (
		valid(buttonBg) &&
		valid(buttonFg) &&
		parseHex(buttonBg)!.a >= 0.9 &&
		contrast(buttonFg, buttonBg) >= MIN_BODY_CONTRAST &&
		page.every((p) => contrast(buttonBg, p) >= MIN_VISIBLE_CONTRAST)
	) {
		put('button-bg', buttonBg);
		put('button-fg', buttonFg);
	}

	put('error', readable(colors['errorForeground'] ?? colors['editorError.foreground'], MIN_TEXT_CONTRAST));
	put('warning', readable(colors['editorWarning.foreground'] ?? colors['list.warningForeground'], MIN_TEXT_CONTRAST));

	return vars;
}
