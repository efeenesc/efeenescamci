<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { activeThemeVariantName } from '#lib/services/vs-theme.js';
	import { rippleCache } from '#lib/services/ripple-cache.js';

	let canvas = $state<HTMLCanvasElement>();
	let drawn = $state(false);

	let ctx: CanvasRenderingContext2D | undefined;
	let CANVAS_WIDTH = 0;
	let CANVAS_HEIGHT = 0;
	let GRID_WIDTH = 0;
	let GRID_HEIGHT = 0;
	let rippleX = 10;
	let rippleY = 10;

	let bg = '';
	let fg = '';

	const CHARS = " .':~*+=oxOXM@#";
	const CHAR_SIZE = 14;

	// Animation constants
	const PHASE_MULTIPLIER = 0.02;
	const WAVE_FREQUENCY = 0.2;
	const INTENSITY_THRESHOLD = 0.0;
	const CHARS_LENGTH_MINUS_ONE = CHARS.length - 1;

	const LOOP_DURATION_FRAMES = 63; // near perfect loop
	const FRAMES_PER_RENDER = 5;

	// Design tuning: the texture should whisper behind the content, not
	// compete with it — scale the intensity down and slow the loop.
	const INTENSITY_SCALE = 0.7;
	const ANIMATION_FPS = 8;

	let resizeDebouncer: ReturnType<typeof setTimeout> | null = null;

	let currentLoopFrame = 0;
	let isVisible = true;
	let animationIntervalId: ReturnType<typeof setInterval> | null = null;
	let initializerTimeout: ReturnType<typeof setTimeout> | null = null;

	function readColors() {
		const styles = getComputedStyle(document.documentElement);
		bg = styles.getPropertyValue('--theme-600').trim();
		const accent = styles.getPropertyValue('--accent1').trim();
		// Mute the character color by blending accent1 toward the hero
		// surface, so the ripple stays a subtle texture on every theme.
		fg = blendHex(accent, bg, 0.45) ?? accent;
	}

	/** Linearly blends two #rrggbb colors; returns null if either fails to parse. */
	function blendHex(a: string, b: string, t: number): string | null {
		const ca = getRgbValues(a);
		const cb = getRgbValues(b);
		if ([ca.r, ca.g, ca.b, cb.r, cb.g, cb.b].some(Number.isNaN)) {
			return null;
		}
		const mix = (x: number, y: number) => Math.round(x + (y - x) * t);
		const hex = (x: number) => x.toString(16).padStart(2, '0');
		return `#${hex(mix(ca.r, cb.r))}${hex(mix(ca.g, cb.g))}${hex(
			mix(ca.b, cb.b)
		)}`;
	}

	function handleResize() {
		if (resizeDebouncer) {
			clearTimeout(resizeDebouncer);
		}

		resizeDebouncer = setTimeout(() => {
			stop();
			initializeAnimation(true);
			start();
		}, 500);
	}

	function loadOrGeneratePrecomputedData(recalculate = false) {
		if (!rippleCache.isInitialized || recalculate) {
			generateCharBitmaps();
			precomputeIntensityMappings();
			precomputeCellData();
			rippleCache.isInitialized = true;
		}
	}

	function generateCharBitmaps() {
		rippleCache.charBitmaps.clear();
		rippleCache.intensityToBitmapCache.clear();
		const accent2Rgb = getRgbValues(fg);

		CHARS.split('').forEach((char) => {
			const charCanvas = document.createElement('canvas');
			charCanvas.width = CHAR_SIZE;
			charCanvas.height = CHAR_SIZE;
			const charCtx = charCanvas.getContext('2d')!;
			charCtx.font = `${CHAR_SIZE}px monospace`;
			charCtx.textAlign = 'left';
			charCtx.textBaseline = 'top';
			charCtx.fillStyle = `rgb(${accent2Rgb.r}, ${accent2Rgb.g}, ${accent2Rgb.b})`;
			charCtx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
			charCtx.fillText(char, 0, 0);
			rippleCache.charBitmaps.set(char, charCanvas);
		});
	}

	function precomputeIntensityMappings() {
		for (let i = 0; i < CHARS.length; i++) {
			const intensity = i / CHARS.length;
			const charIndex = Math.floor(intensity * CHARS_LENGTH_MINUS_ONE);
			const char = CHARS[charIndex];
			const bitmap = rippleCache.charBitmaps.get(char);

			rippleCache.intensityToBitmapCache.set(i, bitmap);
		}
	}

	function getRgbValues(colorString: string): {
		r: number;
		g: number;
		b: number;
	} {
		const hex = colorString.slice(1);

		return {
			r: parseInt(hex.slice(0, 2), 16),
			g: parseInt(hex.slice(2, 4), 16),
			b: parseInt(hex.slice(4, 6), 16)
		};
	}

	function initializeAnimation(recalculate = false) {
		if (!canvas) return;
		if (!ctx) {
			ctx = canvas.getContext('2d', {
				alpha: true,
				desynchronized: true
			})!;
		}

		const w = canvas.clientWidth;
		const h = canvas.clientHeight;

		// if either of these is zero, canvas's parent hasn't appeared yet; retry in 10ms
		if (w === 0 || h === 0) {
			if (initializerTimeout) clearTimeout(initializerTimeout);

			initializerTimeout = setTimeout(() => initializeAnimation(recalculate), 10);
			return;
		}

		CANVAS_WIDTH = w * 0.8;
		CANVAS_HEIGHT = h * 0.8;

		// Port of the Angular [width]/[height] canvas attribute bindings
		canvas.width = CANVAS_WIDTH;
		canvas.height = CANVAS_HEIGHT;

		GRID_WIDTH = Math.ceil(CANVAS_WIDTH / CHAR_SIZE);
		GRID_HEIGHT = Math.ceil(CANVAS_HEIGHT / CHAR_SIZE);

		loadOrGeneratePrecomputedData(recalculate);

		currentLoopFrame = 0;
		start();
	}

	function precomputeCellData() {
		rippleCache.precomputedCells = [];

		for (let y = 0; y < GRID_HEIGHT; y++) {
			for (let x = 0; x < GRID_WIDTH; x++) {
				const distance = Math.sqrt(
					(x - rippleX) ** 2 + (y - rippleY) ** 2
				);

				const waveMultiplier = distance * WAVE_FREQUENCY;

				const sinValues: number[] = [];
				const intensityValues: number[] = [];

				for (let frame = 0; frame < LOOP_DURATION_FRAMES; frame++) {
					const phase = frame * FRAMES_PER_RENDER * PHASE_MULTIPLIER;

					const wave = Math.sin(waveMultiplier - phase) * 0.5;
					const intensity = Math.max(0, Math.min(1, (wave + 1) / 2));

					sinValues.push(wave);
					intensityValues.push(intensity);
				}

				rippleCache.precomputedCells.push({
					x,
					y,
					distance,
					canvasX: x * CHAR_SIZE,
					canvasY: y * CHAR_SIZE,
					waveMultiplier,
					sinValues,
					intensityValues
				});
			}
		}
	}

	function renderFrame() {
		if (!ctx) return;
		ctx.fillStyle = bg;
		ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

		if (rippleCache.charBitmaps.size === 0) return;

		// Process precomputed cells using precomputed values
		for (const cell of rippleCache.precomputedCells) {
			// Get precomputed intensity for current frame in the loop, scaled
			// down so the densest characters never render (subtler texture).
			const intensity =
				cell.intensityValues[currentLoopFrame] * INTENSITY_SCALE;

			if (intensity < INTENSITY_THRESHOLD) continue;

			// Use precomputed intensity mappings
			const intensityKey = Math.floor(intensity * CHARS.length);
			const bitmap = rippleCache.intensityToBitmapCache.get(intensityKey);

			if (!bitmap) continue;

			ctx.drawImage(bitmap, cell.canvasX, cell.canvasY);
		}
		drawn = true;
	}

	const animate = () => {
		renderFrame();

		// Advance the loop frame counter
		currentLoopFrame = (currentLoopFrame + 1) % LOOP_DURATION_FRAMES;
	};

	function prefersReducedMotion(): boolean {
		return (
			typeof window !== 'undefined' &&
			(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ??
				false)
		);
	}

	function start() {
		renderFrame();

		if (animationIntervalId) {
			clearInterval(animationIntervalId);
			animationIntervalId = null;
		}

		// Respect prefers-reduced-motion: draw a single static frame and
		// skip the animation loop.
		if (prefersReducedMotion()) return;

		animationIntervalId = setInterval(animate, 1000 / ANIMATION_FPS);
	}

	function stop() {
		if (animationIntervalId) {
			clearInterval(animationIntervalId);
			animationIntervalId = null;
		}
	}

	let variantUnsub: (() => void) | undefined;
	let observer: IntersectionObserver | undefined;

	onMount(() => {
		readColors();
		window.addEventListener('resize', handleResize, { passive: true });

		variantUnsub = activeThemeVariantName.subscribe(() => {
			readColors();

			generateCharBitmaps();
			precomputeIntensityMappings();

			if (ctx) {
				loadOrGeneratePrecomputedData();
			}
		});

		initializeAnimation();

		if (canvas) {
			observer = new IntersectionObserver(
				(entries) => {
					entries.forEach((entry) => {
						if (entry.isIntersecting && !isVisible) {
							isVisible = true;
							start();
						} else if (!entry.isIntersecting && isVisible) {
							isVisible = false;
							stop();
						}
					});
				},
				{ threshold: 0 }
			);
			observer.observe(canvas);
		}

		return () => {
			stop();
			variantUnsub?.();
			observer?.disconnect();
			window.removeEventListener('resize', handleResize);
			if (resizeDebouncer) clearTimeout(resizeDebouncer);
			if (initializerTimeout) clearTimeout(initializerTimeout);
			// Don't clear the data - it's cached in the service for reuse
		};
	});

	onDestroy(() => {
		stop();
	});
</script>

<canvas
	bind:this={canvas}
	class="block h-full w-full transition-opacity duration-1000 ease-out {drawn ? 'opacity-100' : 'opacity-0'}"
></canvas>