import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	API_URL: {
		description: 'Base URL the server uses to reach the blog API, without a trailing slash',
		schema: (value) => {
			if (!value) throw new Error('API_URL must be set');
			new URL(value);
			return value.replace(/\/+$/, '');
		}
	}
});
