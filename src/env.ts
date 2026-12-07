import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_API_URL: {
		public: true,
		static: true,
		description: 'Base URL of the blog API, without a trailing slash',
		schema: (value) => {
			if (!value) throw new Error('PUBLIC_API_URL must be set');
			new URL(value);
			return value.replace(/\/+$/, '');
		}
	}
});
