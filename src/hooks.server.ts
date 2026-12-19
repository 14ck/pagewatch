import { redirect } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { isAdmin } from '#lib/server/auth.ts';
import { start, stop } from '#lib/server/runtime.ts';

export const init: ServerInit = () => {
	start();
	process.once('sveltekit:shutdown', () => void stop());
};

/** Paths that need an admin session. The data-set view (/) and the API (API key) are separate. */
const LOCKED = [/^\/pages(\/|$)/, /^\/settings(\/|$)/];
const NO_STORE = [/^\/api\//, /^\/pages(\/|$)/, /^\/settings(\/|$)/, /^\/login(\/|$)/];

export const handle: Handle = async ({ event, resolve }) => {
	const path = event.url.pathname;
	event.locals.admin = isAdmin(event.cookies);

	if (!event.locals.admin && LOCKED.some((re) => re.test(path))) {
		redirect(303, `/login?next=${encodeURIComponent(path + event.url.search)}`);
	}

	const response = await resolve(event);
	const h = response.headers;
	h.set('X-Content-Type-Options', 'nosniff');
	h.set('X-Frame-Options', 'DENY');
	h.set('Referrer-Policy', 'same-origin');
	if (!path.startsWith('/_app/')) {
		h.set('Cache-Control', NO_STORE.some((re) => re.test(path)) ? 'no-store' : 'private, no-cache');
	}
	return response;
};
