import { describe, it, expect } from 'vitest';
import { ColorScheme } from '#lib/classes/colorscheme.js';

describe('ColorScheme', () => {
	describe('constructor defaults', () => {
		it('applies dark theme defaults', () => {
			const cs = new ColorScheme('dark');
			expect(cs.theme).toBe('dark');
			expect(cs.theme300).toBe('#1e1e1e');
			expect(cs.theme600).toBe('#1e1e1e'); // theme600 = theme300
			expect(cs.theme900).toBe('#252526');
			expect(cs.text).toBe('#e1e4e8');
			expect(cs.accent1).toBe('#4fc1ff');
			expect(cs.accent2).toBe('#ce9178');
			expect(cs.contrast).toBe('#fff');
			expect(cs.inverse).toBe('#000');
			expect(cs.border1).toBe('#30363d');
			expect(cs.system).toBe('#0d0d0d');
		});

		it('applies light theme defaults', () => {
			const cs = new ColorScheme('light');
			expect(cs.theme).toBe('light');
			expect(cs.theme300).toBe('#ffffff');
			expect(cs.theme600).toBe('#ffffff');
			expect(cs.theme900).toBe('#f3f3f3');
			expect(cs.text).toBe('#1f2328');
			expect(cs.contrast).toBe('#000');
			expect(cs.inverse).toBe('#fff');
			expect(cs.border1).toBe('#d3d3d3');
			expect(cs.system).toBe('#1c1c1e');
		});
	});

	describe('assignColorsSafe', () => {
		it('generates a highlight by lightening theme600 for dark themes', () => {
			const cs = new ColorScheme('dark');
			cs.assignColorsSafe({
				theme600: '#3c3c3c',
				text: '#ffffff'
			});

			// 0x3c = 60; 60 * (100+200)/100 = 180 = 0xb4
			expect(cs.highlight).toBe('#b4b4b4');
			// Solid highlight with no alpha == highlight
			expect(cs.highlight_solid).toBe('#b4b4b4');
		});

		it('keeps a provided highlight and derives the solid variant from its alpha', () => {
			const cs = new ColorScheme('dark');
			cs.assignColorsSafe({
				theme600: '#000000',
				highlight: '#ff000080' // 50% alpha red
			});

			// Provided highlight is kept (expanded, already full-length)
			expect(cs.highlight).toBe('#ff000080');
			// Solid: alpha 0x80 = 128 → 128/255 ≈ 0.502 onto #000000 → 0x80
			expect(cs.highlight_solid).toBe('#800000');
		});

		it('expands shorthand hex colors', () => {
			const cs = new ColorScheme('dark');
			cs.assignColorsSafe({
				theme600: '#abc', // #aabbcc
				text: '#fff' // #ffffff
			});

			expect(cs.theme600).toBe('#aabbcc');
			expect(cs.text).toBe('#ffffff');
		});

		it('expands 4-character RGBA shorthand', () => {
			const cs = new ColorScheme('dark');
			cs.assignColorsSafe({
				theme600: '#1234', // #11223344
				highlight: '#1234'
			});

			expect(cs.theme600).toBe('#11223344');
			expect(cs.highlight).toBe('#11223344');
		});

		it('blends a full-alpha-less highlight onto the theme background', () => {
			const cs = new ColorScheme('dark');
			cs.assignColorsSafe({
				theme600: '#ffffff',
				highlight: '#00ff0080'
			});

			// 0x80/255 ≈ 0.502 → R: 0*0.502 + 255*0.498 ≈ 127, G: 255
			expect(cs.highlight_solid).toMatch(/^#(7f|80)ff(7f|80)$/);
		});

		it('does not overwrite undefined keys with undefined', () => {
			const cs = new ColorScheme('dark');
			cs.text = '#111111';
			cs.assignColorsSafe({ theme600: '#000000' });
			expect(cs.text).toBe('#111111'); // untouched
		});
	});
});