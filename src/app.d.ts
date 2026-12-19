// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		interface Locals {
			/** True when the request carries a valid admin session cookie. */
			admin: boolean;
		}
	}
}

export {};
