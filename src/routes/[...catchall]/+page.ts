import { redirect } from '@sveltejs/kit';

// Port of the Angular `**` route: `{ path: '**', redirectTo: '404' }`
export function load() {
	redirect(307, '/404');
}