// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		// interface Error {}
		interface PageData {
			blogPost?: FullBlog | null;
			ssrThemeMeta?: import('#lib/services/theme-cookie.js').ThemeMeta | null;
			ssrThemeVariant?: string | null;
		}
		// interface Platform {}
	}
}

export {};