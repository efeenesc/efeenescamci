import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { get } from 'svelte/store';

vi.mock('$app/env', () => ({ browser: true, dev: false, building: false }));

import {
	applyExtensionTheme,
	cancelThemeApply,
	themeApplyState,
	activeThemeId,
	setThemeInternal,
	extensionStatistic,
	marketplaceIconUrl
} from '#lib/services/vs-theme.js';
import { VSFilterBody, VSSortBy } from '#lib/types/vs-types.js';

function ext(id: string) {
	return {
		extensionId: id,
		displayName: id,
		publisher: { displayName: 'p', publisherName: 'p' },
		versions: [
			{
				files: [
					{ assetType: 'Microsoft.VisualStudio.Services.VSIXPackage', source: `https://x/${id}.vsix` },
					{ assetType: 'Microsoft.VisualStudio.Services.Icons.Default', source: `https://x/${id}.png` }
				]
			}
		],
		statistics: [{ statisticName: 'install', value: 1200 }]
	} as any;
}

class PendingXHR {
	static instances: PendingXHR[] = [];
	onload: (() => void) | null = null;
	onerror: (() => void) | null = null;
	onprogress: ((p: { lengthComputable: boolean; loaded: number; total: number }) => void) | null = null;
	status = 0;
	responseType = '';
	response: unknown = null;
	aborted = false;
	constructor() {
		PendingXHR.instances.push(this);
	}
	open() {}
	send() {}
	abort() {
		this.aborted = true;
	}
}

describe('theme apply', () => {
	beforeEach(() => {
		PendingXHR.instances = [];
		vi.stubGlobal('XMLHttpRequest', PendingXHR);
		vi.spyOn(console, 'error').mockImplementation(() => {});
		cancelThemeApply();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
		localStorage.clear();
	});

	it('reports download progress for the theme being applied', async () => {
		void applyExtensionTheme(ext('a'));
		await vi.waitFor(() => expect(PendingXHR.instances).toHaveLength(1));
		PendingXHR.instances[0].onprogress!({ lengthComputable: true, loaded: 50, total: 100 });
		expect(get(themeApplyState)).toEqual({ status: 'applying', extensionId: 'a', progress: 50 });
	});

	it('starting a second theme aborts the first download', async () => {
		void applyExtensionTheme(ext('a'));
		await vi.waitFor(() => expect(PendingXHR.instances).toHaveLength(1));
		void applyExtensionTheme(ext('b'));
		await vi.waitFor(() => expect(PendingXHR.instances).toHaveLength(2));
		expect(PendingXHR.instances[0].aborted).toBe(true);
		expect(get(themeApplyState)).toMatchObject({ status: 'applying', extensionId: 'b' });
	});

	it('cancelling returns to idle without an error', async () => {
		const done = applyExtensionTheme(ext('a'));
		await vi.waitFor(() => expect(PendingXHR.instances).toHaveLength(1));
		cancelThemeApply();
		await done;
		expect(PendingXHR.instances[0].aborted).toBe(true);
		expect(get(themeApplyState)).toEqual({ status: 'idle' });
	});

	it('a failed download is reported as an error for that theme', async () => {
		const done = applyExtensionTheme(ext('a'));
		await vi.waitFor(() => expect(PendingXHR.instances).toHaveLength(1));
		PendingXHR.instances[0].onerror!();
		await done;
		expect(get(themeApplyState)).toEqual({ status: 'error', extensionId: 'a' });
	});

	it('saving a theme updates the active theme id', () => {
		setThemeInternal({ themeId: 'xyz', themeName: 'X', themeAuthor: 'p' }, 'X');
		expect(get(activeThemeId)).toBe('xyz');
	});
});

describe('extension helpers', () => {
	it('reads statistics and the icon url', () => {
		expect(extensionStatistic(ext('a'), 'install')).toBe(1200);
		expect(extensionStatistic(ext('a'), 'averagerating')).toBeUndefined();
		expect(marketplaceIconUrl(ext('a'))).toBe('https://x/a.png');
		expect(marketplaceIconUrl({ versions: [] } as any)).toBeNull();
	});
});

describe('VSFilterBody', () => {
	it('sets paging, sort order and extension ids', () => {
		const f = new VSFilterBody();
		f.setPage(3, 30);
		f.setSort(VSSortBy.InstallCount);
		f.addExtensionIds(['a', 'b']);
		expect(f.filters[0]).toMatchObject({ pageNumber: 3, pageSize: 30, sortBy: 4, sortOrder: 2 });
		expect(f.filters[0].criteria.filter((c) => c.filterType === 4).map((c) => c.value)).toEqual(['a', 'b']);
		f.setSort(VSSortBy.Relevance);
		expect(f.filters[0].sortOrder).toBe(0);
	});
});
