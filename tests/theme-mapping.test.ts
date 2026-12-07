import { describe, it, expect } from 'vitest';
import { mapWorkbenchTheme, contrast, modeOf } from '#lib/services/theme-mapping.js';
import { uniqueNames } from '#lib/services/vs-theme.js';
import { ColorScheme } from '#lib/classes/colorscheme.js';

const tokens = (map: Record<string, string>) => (scope: string) => map[scope];

describe('mapWorkbenchTheme', () => {
	it('keeps the sidebar as the page background when it matches the editor', () => {
		const { mode, colors } = mapWorkbenchTheme(
			{ 'sideBar.background': '#21222c', 'editor.background': '#282a36', 'input.background': '#21222c' },
			tokens({ string: '#f1fa8c', 'variable.parameter': '#ffb86c', constant: '#bd93f9' }),
			'dark'
		);
		expect(mode).toBe('dark');
		expect(colors.theme900).toBe('#21222c');
		expect(colors.theme600).toBe('#282a36');
		expect(colors.theme300).toBe('#21222c');
		expect(colors.accent1).toBe('#f1fa8c');
	});

	it('ignores a brand-coloured sidebar and trusts the editor over a wrong uiTheme', () => {
		// Slack Theme Monument: declared vs-dark, teal sidebar, white editor.
		const { mode, colors } = mapWorkbenchTheme(
			{ 'sideBar.background': '#007E82', 'editor.background': '#FFF', 'input.background': '#FFF', 'editor.foreground': '#000' },
			tokens({ string: '#a44185', 'variable.parameter': '#b1108e', constant: '#174781' }),
			'dark'
		);
		expect(mode).toBe('light');
		expect(colors.theme900).toBe('#FFF');
		expect(contrast('#000000', colors.theme600 as string)).toBeGreaterThan(15);
		expect(colors.text).toBe('#174781');
		expect(colors.accent2).toBe('#007E82');
	});

	it('swaps unreadable accents for readable workbench colours', () => {
		const { colors } = mapWorkbenchTheme(
			{ 'editor.background': '#ffffff', 'textLink.foreground': '#0066cc' },
			tokens({ string: '#fefefe' }),
			'light'
		);
		expect(colors.accent1).toBe('#0066cc');
	});

	it('reads the border from workbench colours', () => {
		const { colors } = mapWorkbenchTheme({ 'editor.background': '#1e1e1e', 'panel.border': '#333333' }, tokens({}), 'dark');
		expect(colors.border1).toBe('#333333');
	});

	it('treats transparent backgrounds as missing', () => {
		const { colors } = mapWorkbenchTheme({ 'sideBar.background': '#00000000', 'editor.background': '#1e1e1e' }, tokens({}), 'dark');
		expect(colors.theme900).toBe('#1e1e1e');
	});
});

describe('modeOf', () => {
	it('classifies by luminance and falls back when unknown', () => {
		expect(modeOf('#ffffff', 'dark')).toBe('light');
		expect(modeOf('#1e1e1e', 'light')).toBe('dark');
		expect(modeOf(undefined, 'dark')).toBe('dark');
	});
});

describe('uniqueNames', () => {
	it('disambiguates repeated variant labels', () => {
		const make = (name: string, theme: 'light' | 'dark') => Object.assign(new ColorScheme(theme), { name });
		const names = uniqueNames([
			make('Slack Theme Aubergine', 'light'),
			make('Slack Theme Aubergine', 'dark'),
			make('Slack Theme Hoth', 'light'),
			make('Twin', 'dark'),
			make('Twin', 'dark')
		]).map((s) => s.name);
		expect(names).toEqual([
			'Slack Theme Aubergine (Light)',
			'Slack Theme Aubergine (Dark)',
			'Slack Theme Hoth',
			'Twin',
			'Twin 2'
		]);
	});
});

describe('workbench vars', () => {
	const dark = {
		'sideBar.background': '#21222c',
		'editor.background': '#282a36',
		'textLink.foreground': '#8be9fd',
		'focusBorder': '#6272a4',
		'descriptionForeground': '#f8f8f2b3',
		'button.background': '#44475a',
		'button.foreground': '#f8f8f2',
		'list.hoverBackground': '#44475a75',
		'list.activeSelectionBackground': '#0060c0',
		'list.highlightForeground': '#8be9fd',
		'errorForeground': '#ff5555',
		'editor.selectionBackground': '#44475a',
		'textCodeBlock.background': '#0a0a0a50',
		'textPreformat.foreground': '#ffb86c',
		'widget.shadow': '#00000080'
	};

	it('maps readable workbench colours', () => {
		const { vars } = mapWorkbenchTheme(dark, tokens({}), 'dark');
		expect(vars).toMatchObject({
			link: '#8be9fd',
			focus: '#6272a4',
			muted: '#f8f8f2b3',
			'button-bg': '#44475a',
			'button-fg': '#f8f8f2',
			'list-hover': '#44475a75',
			'list-match': '#8be9fd',
			error: '#ff5555',
			selection: '#44475a',
			'code-bg': '#0a0a0a50',
			'code-fg': '#ffb86c',
			shadow: '#00000080'
		});
	});

	it('drops colours that would be unreadable on the site', () => {
		const { vars } = mapWorkbenchTheme(
			{ ...dark, 'textLink.foreground': '#2a2c38', 'button.foreground': '#454858', 'editor.selectionBackground': '#f0f0f0' },
			tokens({}),
			'dark'
		);
		expect(vars.link).toBeUndefined();
		expect(vars['button-bg']).toBeUndefined();
		expect(vars.selection).toBeUndefined();
	});

	it('drops washes that match the page and matches that blend into the text', () => {
		const { vars } = mapWorkbenchTheme(
			{ ...dark, 'list.hoverBackground': '#21222c', 'list.highlightForeground': '#ffffff' },
			tokens({}),
			'dark'
		);
		expect(vars['list-hover']).toBeUndefined();
		expect(vars['list-match']).toBeUndefined();
	});

	it('softens opaque widget shadows', () => {
		const { vars } = mapWorkbenchTheme({ ...dark, 'widget.shadow': '#19181a' }, tokens({}), 'dark');
		expect(vars.shadow).toBe('#19181a59');
	});

	it('skips sidebar list colours when the sidebar is a brand colour', () => {
		const { vars } = mapWorkbenchTheme(
			{ 'sideBar.background': '#007E82', 'editor.background': '#FFF', 'list.hoverBackground': '#00000010' },
			tokens({}),
			'dark'
		);
		expect(vars['list-hover']).toBeUndefined();
	});

	it('lets the file type settle mid-grey backgrounds', () => {
		expect(modeOf('#6b6b6b', 'light', 'dark')).toBe('dark');
		expect(modeOf('#6b6b6b', 'dark', 'light')).toBe('light');
		expect(modeOf('#ffffff', 'dark', 'dark')).toBe('light');
	});
});
