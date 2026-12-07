import { describe, it, expect } from 'vitest';
import { parseThemeMeta, serializeThemeMeta, DEFAULT_THEME_META } from '#lib/services/theme-cookie.js';

describe('theme meta cookie', () => {
	it('round-trips a marketplace theme', () => {
		const meta = {
			name: 'Noir',
			author: 'andrewberty',
			icon: 'https://andrewberty.gallerycdn.vsassets.io/extensions/andrewberty/noir-theme-bundle/1.7.0/1738375552790/Microsoft.VisualStudio.Services.Icons.Small',
			id: 'c56274bf-4605-4ffe-8302-a1c94ca32e76'
		};
		expect(parseThemeMeta(serializeThemeMeta(meta))).toEqual(meta);
		expect(parseThemeMeta(serializeThemeMeta(DEFAULT_THEME_META))).toEqual(DEFAULT_THEME_META);
	});

	it('reads cookies written before the id existed', () => {
		expect(parseThemeMeta(JSON.stringify({ name: 'Noir', author: 'a', icon: '' }))?.id).toBe('');
	});

	it('rejects icons from other origins and malformed input', () => {
		const bad = (icon: string) => parseThemeMeta(JSON.stringify({ name: 'x', author: 'y', icon }));
		expect(bad('https://evil.example/x.png')).toBeNull();
		expect(bad('//evil.example/x.png')).toBeNull();
		expect(bad('javascript:alert(1)')).toBeNull();
		expect(parseThemeMeta('not json')).toBeNull();
		expect(parseThemeMeta(JSON.stringify({ name: 'x', author: 'y', icon: '', id: '"><script>' }))).toBeNull();
		expect(parseThemeMeta(JSON.stringify({ name: '', author: 'y', icon: '' }))).toBeNull();
	});
});

import { parseTheme, serializeTheme, buildThemeCss } from '#lib/services/theme-cookie.js';
import { ColorScheme } from '#lib/classes/colorscheme.js';

describe('theme cookie vars', () => {
	it('round-trips known vars and drops unknown or unsafe ones', () => {
		const cs = Object.assign(new ColorScheme('dark'), { name: 'x', highlight: '', highlight_solid: '' });
		cs.vars = { link: '#8be9fd', 'button-bg': '#44475a', evil: '#fff', focus: 'red;}body{x:y' } as Record<string, string>;
		const parsed = parseTheme(serializeTheme(cs))!;
		expect(parsed.vars).toEqual({ link: '#8be9fd', 'button-bg': '#44475a' });
		const css = buildThemeCss(parsed);
		expect(css).toContain('--link:#8be9fd');
		expect(css).not.toContain('evil');
		expect(css).not.toContain('body');
	});

	it('accepts cookies written before vars existed', () => {
		const cs = Object.assign(new ColorScheme('light'), { name: 'old', highlight: '', highlight_solid: '' });
		const legacy = JSON.parse(serializeTheme(cs));
		delete legacy.vars;
		expect(parseTheme(JSON.stringify(legacy))?.vars).toEqual({});
	});
});
