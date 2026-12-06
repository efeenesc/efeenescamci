import { writable, type Writable } from 'svelte/store';

export interface KeyValuePair {
	key: string;
	value: string;
}

/**
 * Browser-only localStorage wrapper.
 * Emits key/value changes to subscribers via a Svelte store.
 *
 * NOTE: never call `get`/`set` during SSR — `window` is undefined on the server.
 */
function createLocalStorageService() {
	const valueChanges: Writable<KeyValuePair | null> = writable(null);

	return {
		valueChanges,

		get(variableName: string): string | null {
			if (typeof window === 'undefined') return null;
			return window.localStorage.getItem(variableName);
		},

		set(key: string, value: string) {
			if (typeof window === 'undefined') return;
			window.localStorage.setItem(key, value);
			valueChanges.set({ key, value });
		}
	};
}

export const localStorageService = createLocalStorageService();
