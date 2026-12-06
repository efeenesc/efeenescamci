import type { Action } from 'svelte/action';
import gsap from 'gsap';
import { setOverflowHidden, removeOverflowHidden } from './overflow';

/**
 * Port of the image click-to-fullscreen behaviour of the Angular
 * MarkdownRendererDirective (`setupImageClickHandler`).
 *
 * Attaches a click handler to markdown images: the first click expands the
 * image to fill (almost) the viewport with an animation, the next click
 * restores it to its original position and size.
 *
 * Usage: `<img use:imageFullscreen src="..." />`
 */
export const imageFullscreen: Action<HTMLImageElement> = (node) => {
	const onClick = () => {
		if (node.dataset['fullscreen'] !== 'true') {
			enterFullscreen(node);
		} else {
			exitFullscreen(node);
		}
	};

	node.addEventListener('click', onClick);

	return {
		destroy() {
			node.removeEventListener('click', onClick);
			if (node.dataset['fullscreen'] === 'true') {
				// Restore immediately if the component is destroyed while fullscreen
				exitFullscreen(node, true);
			}
		},
	};
};

function enterFullscreen(img: HTMLImageElement): void {
	const { height, width, left, top } = img.getBoundingClientRect();
	img.dataset['top'] = top + 'px';
	img.dataset['left'] = left + 'px';
	img.dataset['height'] = height + 'px';
	img.dataset['width'] = width + 'px';

	const placeholder = document.createElement('div');
	placeholder.style.height = height + 'px';
	placeholder.style.width = width + 'px';
	placeholder.style.marginBottom = '4px';
	placeholder.className = 'md-placeholder-div';

	setOverflowHidden();
	img.style.position = 'fixed';
	img.style.zIndex = '9999';
	img.dataset['fullscreen'] = 'true';

	img.parentNode!.insertBefore(placeholder, img);
	const viewportWidth = window.innerWidth;
	const viewportHeight = window.innerHeight;
	const maxWidth = viewportWidth * 0.9;
	const maxHeight = viewportHeight * 0.9;

	const aspectRatio = img.naturalWidth / img.naturalHeight;

	let finalWidth = maxWidth;
	let finalHeight = maxWidth / aspectRatio;

	if (finalHeight > maxHeight) {
		finalHeight = maxHeight;
		finalWidth = maxHeight * aspectRatio;
	}

	const centerX = (viewportWidth - finalWidth) / 2;
	const centerY = (viewportHeight - finalHeight) / 2;

	gsap.fromTo(
		img,
		{
			top: top + 'px',
			left: left + 'px',
			height: height + 'px',
			width: width + 'px',
		},
		{
			top: centerY + 'px',
			left: centerX + 'px',
			width: finalWidth + 'px',
			height: finalHeight + 'px',
			duration: 0.3,
			ease: 'power2.out',
		}
	);
}

function exitFullscreen(img: HTMLImageElement, immediate = false): void {
	img.style.zIndex = '5';

	const restore = () => {
		img.style.top = '';
		img.style.left = '';
		img.style.height = '';
		img.style.width = '';
		img.style.position = '';
		img.style.zIndex = '';
		removeOverflowHidden();

		const placeholder = document.getElementsByClassName('md-placeholder-div');
		Array.from(placeholder).forEach((el) => {
			img.parentElement!.removeChild(el);
		});
	};

	if (immediate) {
		restore();
		img.dataset['fullscreen'] = 'false';
		return;
	}

	gsap.to(img, {
		top: img.dataset['top'],
		left: img.dataset['left'],
		height: img.dataset['height'],
		width: img.dataset['width'],
		duration: 0.3,
		ease: 'power2.out',
		onComplete: restore,
	});
	img.dataset['fullscreen'] = 'false';
}