import { redirect, type Cookies, type RequestEvent } from '@sveltejs/kit';
import { config } from './config.ts';
import { getSetting } from './settings.ts';
import { hashKey, safeEqual, signSession, verifySession } from './tokens.ts';

export const SESSION_COOKIE = 'pw_session';
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

export const isAdmin = (cookies: Cookies) =>
	verifySession(config().sessionKey, cookies.get(SESSION_COOKIE));

export const checkPassword = (password: string) => safeEqual(password, config().adminPassword);

export function startSession(event: RequestEvent) {
	const expiresAt = Date.now() + SESSION_MS;
	event.cookies.set(SESSION_COOKIE, signSession(config().sessionKey, expiresAt), {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: event.url.protocol === 'https:',
		expires: new Date(expiresAt)
	});
}

export function endSession(event: RequestEvent) {
	event.cookies.delete(SESSION_COOKIE, { path: '/', secure: event.url.protocol === 'https:' });
}

/** Guard for locked pages and actions: sends the visitor to /login and back. */
export function requireAdmin(event: RequestEvent) {
	if (!event.locals.admin) {
		redirect(303, `/login?next=${encodeURIComponent(event.url.pathname + event.url.search)}`);
	}
}

/**
 * The client's IP. Behind Cloudflare it's CF-Connecting-IP, which Cloudflare always overwrites,
 * so it can't be spoofed from the internet. Without a proxy it's the socket address.
 */
export function clientIp(event: RequestEvent): string {
	if (config().trustProxy) {
		const cf = event.request.headers.get('cf-connecting-ip');
		if (cf) return cf.trim();
	}
	try {
		return event.getClientAddress();
	} catch {
		return 'unknown';
	}
}

/** The API key from `Authorization: Bearer …` or `X-API-Key`, checked against the stored hash. */
export function checkApiKey(request: Request): boolean {
	const stored = getSetting('apiKeyHash');
	if (!stored) return false;
	const header = request.headers.get('authorization');
	const provided = header?.match(/^Bearer\s+(.+)$/i)?.[1] ?? request.headers.get('x-api-key');
	if (!provided) return false;
	return safeEqual(hashKey(provided.trim()), stored);
}
