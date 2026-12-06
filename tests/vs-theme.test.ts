import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { get } from 'svelte/store';

// Vitest transforms with the SSR condition, so $app/environment reports
// browser=false even under jsdom. Force it to true for these tests.
vi.mock('$app/environment', () => ({
	browser: true,
	dev: false,
	building: false
}));

import {
	getFilteredResults,
	setThemeInternal,
	changeColorVariables,
	getFromLocalStorage,
	getLocalThemeVariants,
	initVsThemeService,
	activeThemeVariantName
} from '@services/vs-theme';
import { ColorScheme } from '@classes/colorscheme';

function extension(displayName: string, extensionId: string) {
	return {
		extensionName: extensionId,
		displayName,
		publisher: { displayName: 'someone', publisherId: 'someone' },
		extensionId,
		versions: [],
		shortDescription: ''
	} as any;
}

describe('vs-theme service', () => {
	beforeEach(() => {
		localStorage.clear();
		vi.spyOn(console, 'error').mockImplementation(() => {});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
		localStorage.clear();
	});

	describe('getFilteredResults', () => {
		it('excludes themes containing "icon" and "PowerShell"', async () => {
			vi.stubGlobal(
				'fetch',
				vi.fn(async () => ({
					json: async () => ({
						results: [
							{
								extensions: [
									extension('Monokai Pro', 'monokai'),
									extension('Silicon Icon Theme', 'icons'),
									extension('PowerShell', 'powershell'),
									extension('GitHub Theme', 'github')
								]
							}
						]
					})
				}))
			);

			const res = await getFilteredResults({} as any);
			const names = res!.results[0].extensions.map((e: any) => e.displayName);
			expect(names).toEqual(['Monokai Pro', 'GitHub Theme']);
		});

		it('posts the filter body to the marketplace query API', async () => {
			const fetchMock = vi.fn(async () => ({
				json: async () => ({ results: [{ extensions: [] }] })
			}));
			vi.stubGlobal('fetch', fetchMock);

			await getFilteredResults({ FilterType: 4 } as any);
			expect(fetchMock).toHaveBeenCalledWith(
				'https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery',
				expect.objectContaining({ method: 'POST' })
			);
		});
	});

	describe('localStorage persistence', () => {
		it('setThemeInternal stores theme metadata', () => {
			setThemeInternal(
				{
					themeId: 'id-1',
					themeName: 'Monokai Pro',
					themeAuthor: 'monokai'
				},
				'Monokai Pro'
			);

			expect(localStorage.getItem('theme_name')).toBe('Monokai Pro');
			expect(localStorage.getItem('theme_author')).toBe('monokai');
			expect(localStorage.getItem('theme_id')).toBe('id-1');
			expect(localStorage.getItem('theme_variant')).toBe('Monokai Pro');
		});

		it('changeColorVariables applies CSS vars and persists the scheme', () => {
			const cs = new ColorScheme('dark');
			cs.name = 'Test Theme';
			changeColorVariables(cs);

			// Theme type attribute is set on <html>
			expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

			// Variant name store updated
			expect(get(activeThemeVariantName)).toBe('Test Theme');

			// The scheme was persisted
			const saved = JSON.parse(localStorage.getItem('theme_val')!);
			expect(saved.name).toBe('Test Theme');
			expect(getFromLocalStorage()!.name).toBe('Test Theme');
		});

		it('getFromLocalStorage returns undefined when nothing is stored', () => {
			expect(getFromLocalStorage()).toBeUndefined();
		});

		it('getLocalThemeVariants returns stored variants', () => {
			const schemes = [
				Object.assign(new ColorScheme('light'), { name: 'A' }),
				Object.assign(new ColorScheme('dark'), { name: 'B' })
			];
			setThemeInternal(
				{ themeId: '', themeName: 'X', themeAuthor: 'y' },
				'A',
				schemes
			);

			const variants = getLocalThemeVariants();
			expect(variants).toHaveLength(2);
			expect(variants!.map((v) => v.name)).toEqual(['A', 'B']);
		});

		it('initVsThemeService restores the variant name', () => {
			localStorage.setItem('theme_variant', 'GitHub Theme');
			activeThemeVariantName.set('');

			initVsThemeService();
			expect(get(activeThemeVariantName)).toBe('GitHub Theme');
		});
	});
});