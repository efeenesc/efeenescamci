export interface PrecomputedCell {
	x: number;
	y: number;
	distance: number;
	canvasX: number;
	canvasY: number;
	waveMultiplier: number;
	sinValues: number[];
	intensityValues: number[];
}

/**
 * Port of the Angular RippleCacheService — a plain mutable singleton holding
 * precomputed ripple cells and canvas bitmaps.
 */
export const rippleCache = {
	precomputedCells: [] as PrecomputedCell[],
	charBitmaps: new Map<string, HTMLCanvasElement>(),
	intensityToBitmapCache: new Map<number, HTMLCanvasElement | undefined>(),
	isInitialized: false
};
