import { describe, it, expect } from 'vitest';
import { ColorScheme } from '#lib/classes/colorscheme.js';
import {
	THEME_COOKIE,
	serializeTheme,
	parseTheme,
	buildThemeCss,
	buildThemeStyleTag
} from '#lib/services/theme-cookie.js';

function beigeLight(): ColorScheme {
	return Object.assign(new ColorScheme('light'), {
		name: 'Beige Light',
		theme900: '#ded8c4',
		theme600: '#e5dfca',
		theme300: '#eee8d2',
		text: '#3d3929',
		accent1: '#7a5c33',
		accent2: '#4b4848',
		border1: '#747474',
		contrast: '#000000',
		highlight: '#e39d837c',
		highlight_solid: '#e39d83',
		theme: 'light',
		inverse: '#ffffff',
		system: '#1c1c1e'
	});
}

describe('theme-cookie', () => {
	describe('serializeTheme / parseTheme round-trip', () => {
		it('round-trips a full color scheme', () => {
			const cs = beigeLight();
			const parsed = parseTheme(serializeTheme(cs));
			expect(parsed).not.toBeNull();
			expect(parsed!.name).toBe('Beige Light');
			expect(parsed!.theme).toBe('light');
			expect(parsed!.theme900).toBe('#ded8c4');
			expect(parsed!.text).toBe('#3d3929');
			expect(parsed!.accent1).toBe('#7a5c33');
			expect(parsed!.highlight).toBe('#e39d837c');
			expect(parsed!.highlight_solid).toBe('#e39d83');
			expect(parsed!.system).toBe('#1c1c1e');
		});

		it('round-trips through URL encoding (cookie wire format)', () => {
			const cs = beigeLight();
			const encoded = encodeURIComponent(serializeTheme(cs));
			const parsed = parseTheme(encoded);
			expect(parsed).not.toBeNull();
			expect(parsed!.theme900).toBe('#ded8c4');
		});

		it('accepts short hex forms produced by ColorScheme defaults', () => {
			const cs = new ColorScheme('dark');
			cs.name = 'Default Dark';
			const parsed = parseTheme(serializeTheme(cs));
			expect(parsed).not.toBeNull();
			expect(parsed!.contrast).toBe('#fff');
		});

		it('keeps the cookie payload well under the 4KB limit', () => {
			expect(serializeTheme(beigeLight()).length).toBeLessThan(4096);
		});
	});

	describe('parseTheme rejection (cookie is a public input)', () => {
		it('rejects non-JSON', () => {
			expect(parseTheme('not-json')).toBeNull();
			expect(parseTheme('')).toBeNull();
			expect(parseTheme(null)).toBeNull();
			expect(parseTheme(undefined)).toBeNull();
		});

		it('rejects payloads with a missing or bogus theme mode', () => {
			expect(parseTheme('{}')).toBeNull();
			expect(parseTheme(JSON.stringify({ ...JSON.parse(serializeTheme(beigeLight())), theme: 'neon' }))).toBeNull();
		});

		it('rejects non-string or non-hex color values', () => {
			const base = JSON.parse(serializeTheme(beigeLight()));
			expect(parseTheme(JSON.stringify({ ...base, theme900: 123 }))).toBeNull();
			expect(parseTheme(JSON.stringify({ ...base, theme900: 'red' }))).toBeNull();
			expect(parseTheme(JSON.stringify({ ...base, text: null }))).toBeNull();
		});

		it('rejects CSS injection attempts in color values', () => {
			const base = JSON.parse(serializeTheme(beigeLight()));
			expect(
				parseTheme(
					JSON.stringify({ ...base, theme900: 'red}body{display:none' })
				)
			).toBeNull();
			expect(
				parseTheme(
					JSON.stringify({ ...base, accent1: 'url(javascript:alert(1))' })
				)
			).toBeNull();
		});

		it('rejects a missing name', () => {
			const base = JSON.parse(serializeTheme(beigeLight()));
			delete base.name;
			expect(parseTheme(JSON.stringify(base))).toBeNull();
		});

		it('allows empty highlight fields (themes without one)', () => {
			const base = JSON.parse(serializeTheme(beigeLight()));
			base.highlight = '';
			base.highlight_solid = '';
			const parsed = parseTheme(JSON.stringify(base));
			expect(parsed).not.toBeNull();
			expect(parsed!.highlight).toBe('');
		});
	});

	describe('buildThemeCss', () => {
		it('mirrors the changeColorVariables mapping', () => {
			const css = buildThemeCss(parseTheme(serializeTheme(beigeLight()))!);
			expect(css.startsWith(':root{')).toBe(true);
			expect(css).toContain('--theme-900:#ded8c4');
			expect(css).toContain('--theme-600:#e5dfca');
			expect(css).toContain('--theme-300:#eee8d2');
			expect(css).toContain('--foreground:#3d3929');
			expect(css).toContain('--accent1:#7a5c33');
			expect(css).toContain('--accent2:#4b4848');
			expect(css).toContain('--contrast:#000000');
			expect(css).toContain('--inverse:#ffffff');
			expect(css).toContain('--highlight:#e39d837c');
			expect(css).toContain('--highlight-solid:#e39d83');
			expect(css).toContain(
				'--system:color-mix(in srgb, #ded8c4 50%, #1c1c1e 50%)'
			);
		});

		it('includes the light system palette for light themes', () => {
			const css = buildThemeCss(parseTheme(serializeTheme(beigeLight()))!);
			expect(css).toContain('--system-900:var(--light-system-900)');
			expect(css).toContain('--system-200:var(--light-system-200)');
		});

		it('includes the dark system palette for dark themes', () => {
			const cs = beigeLight();
			cs.theme = 'dark';
			const css = buildThemeCss(parseTheme(serializeTheme(cs))!);
			expect(css).toContain('--system-900:var(--dark-system-900)');
		});

		it('applies the accent1-equals-text fallback', () => {
			const cs = beigeLight();
			cs.text = '#123456';
			cs.accent1 = '#123456'; // same as text → invisible
			cs.accent2 = '#654321';
			const css = buildThemeCss(parseTheme(serializeTheme(cs))!);
			expect(css).toContain('--accent1:#654321');
			expect(css).toContain('--foreground:#123456');
		});

		it('skips empty declarations', () => {
			const cs = beigeLight();
			cs.highlight = '';
			cs.highlight_solid = '';
			const css = buildThemeCss(parseTheme(serializeTheme(cs))!);
			expect(css).not.toContain('--highlight:;');
			expect(css).not.toContain('--highlight-solid:;');
		});
	});

	it('names the cookie vs_theme', () => {
		expect(THEME_COOKIE).toBe('vs_theme');
	});

	describe('buildThemeStyleTag', () => {
		it('wraps theme CSS in a style tag', () => {
			expect(buildThemeStyleTag(':root{--accent1:#fff}')).toBe(
				'<style>:root{--accent1:#fff}</style>'
			);
		});

		it('renders nothing for absent CSS', () => {
			expect(buildThemeStyleTag(null)).toBe('');
			expect(buildThemeStyleTag(undefined)).toBe('');
			expect(buildThemeStyleTag('')).toBe('');
		});
	});
});