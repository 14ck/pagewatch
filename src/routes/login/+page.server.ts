import { fail, redirect } from '@sveltejs/kit';
import { checkPassword, clientIp, endSession, startSession } from '#lib/server/auth.ts';
import { loginGlobal, loginPerIp } from '#lib/server/ratelimit.ts';
import type { Actions, PageServerLoad } from './$types';

/** Only same-site paths, never `//host` or `/\host`. */
function safeNext(raw: string | null): string {
	if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/';
	return raw;
}

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.admin) redirect(303, safeNext(url.searchParams.get('next')));
	return { next: safeNext(url.searchParams.get('next')) };
};

export const actions: Actions = {
	login: async (event) => {
		const ip = clientIp(event);
		const wait = Math.max(loginPerIp.retryAfter(ip), loginGlobal.retryAfter('*'));
		if (wait) {
			const mins = Math.ceil(wait / 60_000);
			return fail(429, {
				error: `Too many attempts. Try again in ${mins} minute${mins > 1 ? 's' : ''}.`
			});
		}
		const form = await event.request.formData();
		const password = String(form.get('password') ?? '');
		if (!checkPassword(password)) {
			loginPerIp.fail(ip);
			loginGlobal.fail('*');
			await new Promise((r) => setTimeout(r, 500));
			return fail(401, { error: 'Wrong password' });
		}
		loginPerIp.reset(ip);
		startSession(event);
		redirect(303, safeNext(String(form.get('next') ?? '')));
	},
	logout: (event) => {
		endSession(event);
		redirect(303, '/');
	}
};
