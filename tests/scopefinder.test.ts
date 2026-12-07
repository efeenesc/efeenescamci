import { describe, it, expect } from 'vitest';
import { ScopeFinder } from '#lib/classes/scopefinder.js';

describe('ScopeFinder', () => {
	describe('json type (VS Code tokenColors)', () => {
		const tokenColors = [
			{ scope: 'string.quoted.double', settings: { foreground: '#ce9178' } },
			{ scope: 'comment.line.double-slash', settings: { foreground: '#6A9955' } },
			{ scope: 'variable.other.constant', settings: { foreground: '#4FC1FF' } }
		];

		it('finds the foreground of an exact scope match', () => {
			const sf = new ScopeFinder('json', tokenColors);
			expect(sf.GetForeground('string.quoted.double')).toBe('#ce9178');
		});

		it('finds scopes by substring inclusion', () => {
			// The stored scope is "string.quoted.double"; searching "quoted"
			// matches because the finder checks `scope.includes(scope)`.
			const sf = new ScopeFinder('json', tokenColors);
			expect(sf.GetForeground('quoted')).toBe('#ce9178');
		});

		it('returns undefined for unknown scopes', () => {
			const sf = new ScopeFinder('json', tokenColors);
			expect(sf.GetForeground('nonexistent.scope')).toBeUndefined();
		});

		it('survives malformed entries', () => {
			const sf = new ScopeFinder('json', [null, { settings: {} }]);
			expect(() => sf.GetForeground('string')).not.toThrow();
			expect(sf.GetForeground('string')).toBeUndefined();
		});
	});

	describe('plist type', () => {
		const plistTheme = {
			settings: {
				foreground: '#d4d4d4',
				background: '#1e1e1e',
				'editor.background': '#212121',
				constant: {
					foreground: '#569cd6',
					language: '#569cd6'
				}
			}
		};

		it('finds a scope in the settings object', () => {
			const sf = new ScopeFinder('plist', plistTheme);
			expect(sf.GetForeground('foreground')).toBe('#d4d4d4');
			expect(sf.GetForeground('editor.background')).toBe('#212121');
		});

		it('returns the raw value for object-key scopes', () => {
			const sf = new ScopeFinder('plist', plistTheme);
			// The plist finder returns `settings[pname]` as-is: nested objects
			// come back untouched (original behavior), and dotted paths never
			// match object keys.
			expect(sf.GetForeground('constant')).toMatchObject({
				foreground: '#569cd6'
			});
			expect(sf.GetForeground('constant.language')).toBeUndefined();
		});

		it('walks arrays of settings entries', () => {
			const arrayTheme = {
				settings: [
					{ scope: 'variable', settings: { foreground: '#9cdcfe' } }
				]
			};
			const sf = new ScopeFinder('plist', arrayTheme);
			expect(sf.GetForeground('variable')).toBe('#9cdcfe');
		});

		it('falls back to background when foreground is missing', () => {
			const theme = { settings: [{ scope: 'x', settings: { background: '#101010' } }] };
			const sf = new ScopeFinder('plist', theme);
			expect(sf.GetForeground('x')).toBe('#101010');
		});

		it('returns undefined for missing scopes', () => {
			const sf = new ScopeFinder('plist', plistTheme);
			expect(sf.GetForeground('nothing.here')).toBeUndefined();
		});
	});
});