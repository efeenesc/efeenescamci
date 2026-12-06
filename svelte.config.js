import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		// SSR is enabled by default; adapter-node serves the app from a Node server
		adapter: adapter(),
		alias: {
			'@components': 'src/lib/components',
			'@classes': 'src/lib/classes',
			'@directives': 'src/lib/directives',
			'@icons': 'src/lib/icons',
			'@routes': 'src/lib/routes',
			'@services': 'src/lib/services',
			'@stores': 'src/lib/stores',
			'@apptypes': 'src/lib/types',
			'@workers': 'src/lib/workers'
		}
	}
};

export default config;
