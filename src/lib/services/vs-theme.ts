import { writable, type Readable } from 'svelte/store';
import { browser } from '$app/environment';
import * as vst from '@apptypes/vs-types';
import stripJsonComments from 'strip-json-comments';
import type JSZip from 'jszip';
import { mapWorkbenchTheme, modeOf } from '@services/theme-mapping';
import { ScopeFinder } from '@classes/scopefinder';
import { ColorScheme } from '@classes/colorscheme';
import type { ThemeColors, ThemeType } from '@classes/colorscheme';
import { localStorageService } from './local-storage';
import {
	THEME_COOKIE,
	serializeTheme,
	serializeThemeMeta,
	themeCookieAttributes,
	THEME_META_COOKIE,
	THEME_VARS
} from './theme-cookie';
import type { ThemeMetadata, ThemePackage } from '@apptypes/vs/manifest';

export type IconDownloadConfig = 'none' | 'small' | 'large';

export interface ThemeInfo {
	themeId: string;
	themeName: string;
	themeAuthor: string;
	themeIcon?: string;
	iconUrl?: string;
}

/**
 * Port of the Angular VsThemeService.
 *
 * Fetches Visual Studio Code themes from the marketplace, extracts their color
 * schemes (JSON or plist) from the VSIX package, and applies them to the site
 * via CSS variables. Persists the active theme to localStorage.
 *
 * Browser-only: all methods that touch localStorage/DOM must be called client-side.
 */

let dJSZip: typeof JSZip | undefined; // Dynamically imported JSZip
let dPlistParse: ((input: string | ArrayBuffer) => unknown) | undefined; // Dynamically imported 'parse' method of '@plist/parse'

export const activeThemeVariantName = writable<string>('');

/** Marketplace extension ID of the applied theme; '' for the built-in Beige. */
export const activeThemeId = writable<string>(
	browser ? (localStorageService.get('theme_id') ?? '') : ''
);

/**
 * Initializes the service from localStorage. Call once on the client (e.g. in
 * the root layout's onMount). Restores the active theme variant name if present.
 */
export function initVsThemeService(): void {
	if (!browser) return;
	const currentVariant = localStorageService.get('theme_variant');
	if (currentVariant) activeThemeVariantName.set(currentVariant);
}

/**
 * Fetches and filters Visual Studio themes based on the provided filter criteria.
 * Optionally downloads theme icons based on the provided icon size configuration.
 */
export async function getFilteredResults(
	requestedFilter: vst.VSFilterBody,
	downloadIcons: IconDownloadConfig = 'none',
	signal?: AbortSignal
): Promise<vst.VSResultBody | null> {
	const postBody = JSON.stringify(requestedFilter);

	const postResult = await fetch(
		'https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery',
		{
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				accept: 'application/json;api-version=3.0-preview.1'
			},
			body: postBody,
			signal
		}
	);

	const finalObj = (await postResult.json()) as vst.VSResultBody;

	if (downloadIcons !== 'none') {
		for (const result of finalObj.results) {
			for (const ext of result.extensions) {
				ext.extensionIcon = await getIcon(ext, downloadIcons);
			}
		}
	}

	if (!finalObj.results?.[0]) return finalObj;

	finalObj.results[0].extensions = finalObj.results[0].extensions.filter(
		(ext) =>
			!ext.displayName.toLowerCase().includes('icon') && // Exclude any theme that includes the word icon in its name
			ext.displayName !== 'PowerShell' // Exclude PowerShell
	);

	return finalObj;
}

/**
 * Downloads a package file as a ZIP archive from the specified URL.
 * Supports tracking progress via a callback function and cancellation.
 */
export async function getPackageFile(
	requestedPackage: string,
	progressCallback?: (loaded: number, total: number) => void,
	signal?: AbortSignal
): Promise<JSZip> {
	if (typeof dJSZip === 'undefined') {
		dJSZip = (await import('jszip')).default;
	}

	return new Promise((resolve, reject) => {
		const client = new XMLHttpRequest();
		client.open('GET', requestedPackage, true);
		client.responseType = 'arraybuffer';

		// Abort logic
		if (signal) {
			signal.addEventListener('abort', () => {
				client.abort();
				reject(new Error('Download aborted'));
			});
		}

		client.onprogress = (prog) => {
			if (prog.lengthComputable && progressCallback) {
				progressCallback(prog.loaded, prog.total);
			}
		};

		client.onload = async () => {
			if (client.status === 200) {
				try {
					const zip = await dJSZip!.loadAsync(client.response);
					resolve(zip);
				} catch (error) {
					reject(error);
				}
			} else {
				reject(new Error(`HTTP error! status: ${client.status}`));
			}
		};

		client.onerror = () => {
			reject(new Error('Network error occurred'));
		};

		client.send();
	});
}

/**
 * Changes the current theme by extracting theme details from the provided VS Code
 * extension package. Applies the theme and updates the application accordingly.
 */
export async function changeTheme(
	ext: vst.VSExtension,
	progress?: (loaded: number, total: number) => void,
	signal?: AbortSignal
) {
	const fileArray = ext.versions[0].files;
	const pkglink: string = fileArray.find(
		(thing) =>
			thing['assetType'] === 'Microsoft.VisualStudio.Services.VSIXPackage'
	)!
		.source;

	const zip = await getPackageFile(pkglink, progress, signal);

	const packagemanifest = await zip.files['extension/package.json'].async(
		'string'
	);
	const pkg_json = JSON.parse(packagemanifest) as ThemePackage;
	let pkg_logo_path = pkg_json.icon;
	const pkg_themes = pkg_json.contributes.themes;
	let themeIcon;

	if (pkg_logo_path) {
		switch (pkg_logo_path.charAt(0)) {
			case '.':
				pkg_logo_path = pkg_logo_path.substring(2);
				break;
			case '/':
				pkg_logo_path = pkg_logo_path.substring(1);
				break;
			default:
				break;
		}
		themeIcon = await shrinkIcon(await zip.files[`extension/${pkg_logo_path}`].async('base64'));
	}

	const themeInfo: ThemeInfo = {
		themeId: ext.extensionId,
		themeName: pkg_json.displayName,
		themeAuthor: pkg_json.publisher,
		themeIcon,
		iconUrl: marketplaceIconUrl(ext, 'small') ?? ''
	};

	const themes = await readThemes(pkg_themes, zip);
	if (signal?.aborted) throw new Error('Theme change aborted');
	changeColorVariables(themes[0]);
	setThemeInternal(themeInfo, themes[0].name, themes);
}

/** Package icons are often 512px+; the theme button shows them at 36px, so store a small copy. */
async function shrinkIcon(base64: string, size = 96): Promise<string> {
	try {
		const img = new Image();
		img.src = 'data:image/png;base64,' + base64;
		await img.decode();
		const scale = size / Math.max(img.naturalWidth, img.naturalHeight);
		if (scale >= 1) return base64;
		const canvas = document.createElement('canvas');
		canvas.width = Math.round(img.naturalWidth * scale);
		canvas.height = Math.round(img.naturalHeight * scale);
		canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
		return canvas.toDataURL('image/png').split(',')[1];
	} catch {
		return base64;
	}
}

export type ThemeApplyState =
	| { status: 'idle' }
	| { status: 'applying'; extensionId: string; progress: number }
	| { status: 'error'; extensionId: string };

/** The one theme download in flight. Starting another cancels it. */
export const themeApplyState = writable<ThemeApplyState>({ status: 'idle' });

let applyController: AbortController | null = null;

export async function applyExtensionTheme(ext: vst.VSExtension): Promise<void> {
	applyController?.abort();
	const controller = new AbortController();
	applyController = controller;
	const id = ext.extensionId;

	themeApplyState.set({ status: 'applying', extensionId: id, progress: 0 });
	try {
		await changeTheme(
			ext,
			(loaded, total) => {
				if (controller.signal.aborted) return;
				themeApplyState.set({
					status: 'applying',
					extensionId: id,
					progress: Math.min(99, Math.round((loaded / total) * 100))
				});
			},
			controller.signal
		);
		if (applyController === controller) themeApplyState.set({ status: 'idle' });
	} catch (err) {
		if (controller.signal.aborted) return;
		console.error('Failed to apply theme', err);
		if (applyController === controller) themeApplyState.set({ status: 'error', extensionId: id });
	} finally {
		if (applyController === controller) applyController = null;
	}
}

export function cancelThemeApply(): void {
	applyController?.abort();
	applyController = null;
	themeApplyState.set({ status: 'idle' });
}

export function marketplaceIconUrl(ext: vst.VSExtension, size: 'small' | 'large' = 'small'): string | null {
	const files = ext.versions?.[0]?.files ?? [];
	const find = (t: string) => files.find((f) => f.assetType === `Microsoft.VisualStudio.Services.Icons.${t}`)?.source;
	return (size === 'small' ? find('Small') : undefined) ?? find('Default') ?? null;
}

export function extensionStatistic(ext: vst.VSExtension, name: string): number | undefined {
	return ext.statistics?.find((s) => s.statisticName === name)?.value;
}

/**
 * Saves the theme information and theme color schemes to local storage.
 */
export function writeThemeMetaCookie(name: string, author: string, icon: string, id: string) {
	try {
		document.cookie = `${THEME_META_COOKIE}=${encodeURIComponent(serializeThemeMeta({ name, author, icon, id }))}; ${themeCookieAttributes()}`;
	} catch {
		// Only costs SSR fidelity of the theme button.
	}
}

export function setThemeInternal(
	info: ThemeInfo,
	newVariantName: string,
	themes?: ColorScheme[]
) {
	localStorageService.set('theme_name', info.themeName);
	localStorageService.set('theme_author', info.themeAuthor);
	localStorageService.set('theme_id', info.themeId);
	localStorageService.set('theme_icon', info.themeIcon ?? '');
	localStorageService.set('theme_icon_url', info.iconUrl ?? '');
	writeThemeMetaCookie(info.themeName, info.themeAuthor, info.iconUrl ?? '', info.themeId);
	localStorageService.set('theme_variant', newVariantName);
	activeThemeId.set(info.themeId);

	if (themes) {
		localStorageService.set('themes', JSON.stringify(themes));
	}
}

/** Applies the given variant of the current theme. */
export function setThemeVariant(newVariant: ColorScheme) {
	changeColorVariables(newVariant);
}

/**
 * Reads and parses themes from the provided list and ZIP archive.
 * Supports both JSON and XML (plist) theme formats.
 */
async function readThemes(
	themesList: ThemeMetadata[],
	zip: JSZip
): Promise<ColorScheme[]> {
	const themePalettes: ColorScheme[] = await Promise.all(
		themesList.map(async (theme) => {
			const colorTheme = theme.uiTheme === 'vs-dark' || theme.uiTheme === 'hc-black' ? 'dark' : 'light';
			const path = `extension/${theme.path.replace(/^\.?\//, '')}`;
			const themeFile = await zip.files[path].async('string');

			const colorScheme = themeFile.trimStart().startsWith('<?xml')
				? await readPlistFile(themeFile, colorTheme as ThemeType)!
				: readJSONTheme(await loadJSONTheme(path, zip), colorTheme as ThemeType);

			colorScheme.name = theme.label;
			return colorScheme;
		})
	);

	return uniqueNames(themePalettes);
}

/** Packages may reuse a label for a light and a dark file; the variant picker needs distinct names. */
export function uniqueNames(schemes: ColorScheme[]): ColorScheme[] {
	const withMode = schemes.map((s) => {
		const twins = schemes.filter((o) => o.name === s.name);
		const modesDiffer = twins.some((o) => o.theme !== s.theme);
		return modesDiffer ? `${s.name} (${s.theme === 'dark' ? 'Dark' : 'Light'})` : s.name;
	});
	const seen = new Map<string, number>();
	schemes.forEach((s, i) => {
		const n = (seen.get(withMode[i]) ?? 0) + 1;
		seen.set(withMode[i], n);
		s.name = n > 1 ? `${withMode[i]} ${n}` : withMode[i];
	});
	return schemes;
}

type JSONTheme = { colors: Record<string, string>; tokenColors: unknown[]; type?: unknown };

function resolveZipPath(from: string, relative: string): string {
	const parts = from.split('/').slice(0, -1);
	for (const seg of relative.split('/')) {
		if (seg === '..') parts.pop();
		else if (seg && seg !== '.') parts.push(seg);
	}
	return parts.join('/');
}

/** Follows `include` chains and file-referenced `tokenColors`, which VS Code resolves before applying a theme. */
async function loadJSONTheme(path: string, zip: JSZip, depth = 0): Promise<JSONTheme> {
	const file = zip.files[path];
	if (!file || depth > 5) return { colors: {}, tokenColors: [] };
	const json = JSON.parse(stripJsonComments(await file.async('string'), { trailingCommas: true }));

	const parent: JSONTheme =
		typeof json.include === 'string'
			? await loadJSONTheme(resolveZipPath(path, json.include), zip, depth + 1)
			: { colors: {}, tokenColors: [] };

	let tokenColors: unknown[] = [];
	if (Array.isArray(json.tokenColors)) {
		tokenColors = json.tokenColors;
	} else if (typeof json.tokenColors === 'string') {
		tokenColors = await loadTokenColorsFile(resolveZipPath(path, json.tokenColors), zip);
	}

	return {
		type: json.type ?? parent.type,
		colors: { ...parent.colors, ...(json.colors ?? {}) },
		// Later rules win in VS Code, but our lookup takes the first match, so the theme's own rules go first.
		tokenColors: [...tokenColors, ...parent.tokenColors]
	};
}

async function loadTokenColorsFile(path: string, zip: JSZip): Promise<unknown[]> {
	const file = zip.files[path];
	if (!file) return [];
	const text = await file.async('string');
	if (text.trimStart().startsWith('<?xml')) {
		dPlistParse ??= ((await import('@plist/parse')) as { parse: (input: string | ArrayBuffer) => unknown }).parse;
		const settings = (dPlistParse(text) as { settings?: unknown }).settings;
		return Array.isArray(settings) ? settings : [];
	}
	const json = JSON.parse(stripJsonComments(text, { trailingCommas: true }));
	return Array.isArray(json) ? json : Array.isArray(json.tokenColors) ? json.tokenColors : [];
}

/**
 * Changes the current theme using a JSON string by parsing it into a ColorScheme
 * object and applying the parsed color scheme to the application.
 */
export async function changeThemeJson(themeJson: string) {
	if (!themeJson || themeJson.length <= 0) return;

	try {
		const themeObj = JSON.parse(themeJson) as ColorScheme;
		changeColorVariables(themeObj);
	} catch (ex) {
		console.error(`Error while applying theme: ${ex}`);
	}
}

/** Converts a Blob object to a Base64-encoded string asynchronously. */
function blobToBase64(
	blob: Blob
): Promise<string | null | ArrayBuffer> {
	return new Promise((resolve) => {
		const reader = new FileReader();
		reader.onloadend = () => resolve(reader.result);
		reader.readAsDataURL(blob);
	});
}

/**
 * Fetches an extension's icon based on the preferred icon size and converts it
 * to a Base64 string.
 */
export async function getIcon(
	ext: vst.VSExtension,
	iconSizePreference: 'small' | 'large' = 'small'
): Promise<string | null> {
	let extUri;

	if (iconSizePreference === 'small') {
		extUri = ext.versions[0].files?.find(
			(prop) =>
				prop.assetType === 'Microsoft.VisualStudio.Services.Icons.Small'
		)?.source;
	}

	if (iconSizePreference === 'large' || !extUri) {
		extUri = ext.versions[0].files?.find(
			(prop) =>
				prop.assetType === 'Microsoft.VisualStudio.Services.Icons.Default'
		)?.source;
	}

	if (!extUri) return null;

	const res = await fetch(extUri);
	const blob = await res.blob();
	const base64 = await blobToBase64(blob);

	if (typeof base64 === 'string') return base64;
	return null;
}

/**
 * Gets locally stored theme variants of the currently applied theme.
 * These variants are saved to local storage under the 'themes' key.
 */
export function getLocalThemeVariants(): ColorScheme[] | undefined {
	if (!browser) return undefined;
	const local = localStorageService.get('themes');
	if (!local) return;

	const themes: ColorScheme[] = JSON.parse(local);
	return themes;
}

/**
 * Reads and parses a plist file, extracting color scheme details from it.
 */
async function readPlistFile(
	filestr: string,
	themeType: ThemeType
): Promise<ColorScheme> {
	if (typeof dPlistParse === 'undefined') {
		dPlistParse = ((await import('@plist/parse')) as { parse: (input: string | ArrayBuffer) => unknown })
			.parse;
	}

	const pfile = dPlistParse!(filestr);

	const sf = new ScopeFinder('plist', pfile);
	const tc: ThemeColors = {};

	tc.theme900 = sf.GetForeground('background');
	tc.theme600 = sf.GetForeground('editor.background');
	tc.theme300 = sf.GetForeground('input.background');
	tc.text =
		sf.GetForeground('foreground') ||
		sf.GetForeground('constant.other') ||
		sf.GetForeground('variable.other.constant') ||
		sf.GetForeground('constant.other.color') ||
		sf.GetForeground('constant');
	tc.accent1 =
		sf.GetForeground('constant.language') ?? sf.GetForeground('string');
	tc.accent2 = sf.GetForeground('constant.numeric');
	tc.highlight = sf.GetForeground('lineHighlight');
	const cs = new ColorScheme(modeOf(tc.theme900 ?? tc.theme600, themeType));
	cs.assignColorsSafe(tc);

	return cs;
}

/** Maps a resolved JSON theme onto the site's palette. */
function readJSONTheme(theme: JSONTheme, declared: ThemeType): ColorScheme {
	const sf = new ScopeFinder('json', theme.tokenColors);
	const { mode, colors, vars } = mapWorkbenchTheme(
		theme.colors,
		(scope) => sf.GetForeground(scope),
		declared,
		theme.type
	);
	const cs = new ColorScheme(mode);
	cs.assignColorsSafe(colors);
	cs.vars = vars;
	return cs;
}

/**
 * Applies the provided ColorScheme to the application by setting relevant CSS
 * variables on the document root.
 */
export function changeColorVariables(cs: ColorScheme) {
	if (!browser) return;

	const root = document.documentElement;

	root.style.setProperty('--theme-900', cs.theme900);
	root.style.setProperty('--theme-600', cs.theme600);
	root.style.setProperty('--theme-300', cs.theme300);
	root.style.setProperty('--foreground', cs.text);
	root.style.setProperty(
		'--accent1',
		cs.accent1 === cs.text ? cs.accent2 || cs.accent1 : cs.accent1
	);
	root.style.setProperty('--accent2', cs.accent2);
	root.style.setProperty('--border1', cs.border1);

	root.style.setProperty('--contrast', cs.contrast);
	root.style.setProperty('--inverse', cs.inverse);

	root.style.setProperty('--highlight', cs.highlight);
	root.style.setProperty('--highlight-solid', cs.highlight_solid);
	root.style.setProperty(
		'--system',
		`color-mix(in srgb, ${cs.theme900} 50%, ${cs.system} 50%)`
	);
	for (const name of THEME_VARS) {
		const v = cs.vars?.[name];
		if (v) root.style.setProperty(`--${name}`, v);
		else root.style.removeProperty(`--${name}`);
	}
	document.documentElement.setAttribute('data-theme', cs.theme);

	// Mirror the theme into a cookie so the server can render the same
	// palette into the SSR HTML bytes (theme-cookie.ts + the root layout's
	// load). Best-effort: a failed write only costs SSR fidelity, since the
	// pre-paint script in app.html reads localStorage first anyway.
	try {
		document.cookie = `${THEME_COOKIE}=${encodeURIComponent(serializeTheme(cs))}; ${themeCookieAttributes()}`;
	} catch {
		// Ignore cookie write failures (e.g. storage disabled).
	}

	saveToLocalStorage(cs);
}

/**
 * Sets the default color scheme for the application, applying a predefined
 * Beige light/dark theme.
 */
export function setDefaultColorScheme(
	theme: 'light' | 'dark' | 'default',
	extIcon?: string
): void {
	if (theme === 'default') {
		theme =
			(window?.matchMedia?.('(prefers-color-scheme:dark)')?.matches ?? false)
				? 'dark'
				: 'light';
	}

	const colorSchemes: ColorScheme[] = [
		Object.assign(new ColorScheme('light'), {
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
		}),
		Object.assign(new ColorScheme('dark'), {
			name: 'Beige Dark',
			theme900: '#2d2c29',
			theme600: '#403F3A',
			theme300: '#53514b',
			text: '#e5e5e2',
			accent1: '#d97757',
			accent2: '#594a9b',
			border1: '#414141',
			contrast: '#ffffff',
			highlight: '#735a457c',
			highlight_solid: '#735a45',
			theme: 'dark',
			inverse: '#000000',
			system: '#0d0d0d'
		}),
		Object.assign(new ColorScheme('dark'), {
			name: 'Beige Inverted',
			theme900: '#20263a',
			theme600: '#373a56',
			theme300: '#373a56',
			text: '#c1c5d5',
			accent1: '#52739a',
			accent2: '#b3b6b6',
			border1: '#8a8a8a',
			contrast: '#ffffff',
			highlight: '#0d3e6c7c',
			highlight_solid: '#0d3e6c',
			theme: 'dark',
			inverse: '#000000',
			system: '#0d0d0d'
		})
	];

	const newTheme = colorSchemes.find((cs) => cs.theme === theme)!;

	changeColorVariables(newTheme);
	setThemeInternal(
		{
			themeId: '',
			themeAuthor: 'efeenesc',
			themeIcon: extIcon!,
			iconUrl: '/beige_icon.jpg',
			themeName: 'Beige'
		},
		newTheme.name,
		colorSchemes
	);
}

/** Saves the provided color scheme to local storage as a JSON string. */
function saveToLocalStorage(cs: ColorScheme): void {
	const jsonVal = JSON.stringify(cs);
	activeThemeVariantName.set(cs.name);
	localStorageService.set('theme_val', jsonVal);
}

/**
 * Retrieves a saved color scheme from local storage, if available.
 */
export function getFromLocalStorage(): ColorScheme | undefined {
	if (!browser) return undefined;
	const jsonVal = localStorageService.get('theme_val');
	if (!jsonVal) return;

	const parsed = JSON.parse(jsonVal);
	return parsed as ColorScheme;
}
