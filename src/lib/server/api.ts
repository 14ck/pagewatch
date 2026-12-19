import { json, type RequestEvent } from '@sveltejs/kit';
import { checkApiKey, clientIp } from './auth.ts';
import type { Item, Page } from './db/schema.ts';
import { apiKeyPerIp } from './ratelimit.ts';

export class ApiError extends Error {
	status: number;
	constructor(status: number, message: string) {
		super(message);
		this.status = status;
	}
}

/** Wrap an API handler: API-key check with per-IP lockout, JSON errors, no caching. */
export function api(fn: (event: RequestEvent) => unknown) {
	return async (event: RequestEvent) => {
		const ip = clientIp(event);
		const wait = apiKeyPerIp.retryAfter(ip);
		if (wait) {
			return json(
				{ error: 'Too many failed attempts' },
				{ status: 429, headers: { 'Retry-After': String(Math.ceil(wait / 1000)) } }
			);
		}
		if (!checkApiKey(event.request)) {
			apiKeyPerIp.fail(ip);
			return json(
				{ error: 'Missing or invalid API key' },
				{ status: 401, headers: { 'WWW-Authenticate': 'Bearer' } }
			);
		}
		try {
			return json(await fn(event));
		} catch (e) {
			if (e instanceof ApiError) return json({ error: e.message }, { status: e.status });
			throw e;
		}
	};
}

/** Parse `?limit=` (1–1000). */
export function limitParam(url: URL): number | undefined {
	const raw = url.searchParams.get('limit');
	if (raw == null || raw === '') return undefined;
	const n = Number(raw);
	if (!Number.isInteger(n) || n < 1 || n > 1000) throw new ApiError(400, 'limit must be 1–1000');
	return n;
}

export function idParam(raw: string): number {
	const n = Number(raw);
	if (!Number.isInteger(n) || n < 1) throw new ApiError(400, 'Invalid page id');
	return n;
}

export const pageJson = (p: Page & { itemCount: number }) => ({
	id: p.id,
	name: p.name,
	url: p.url,
	enabled: p.enabled,
	lastRunAt: p.lastRunAt?.toISOString() ?? null,
	lastStatus: p.lastStatus,
	lastError: p.lastError,
	itemCount: p.itemCount
});

export const itemJson = (i: Item) => ({
	id: i.id,
	pageId: i.pageId,
	position: i.position,
	scrapedAt: i.scrapedAt.toISOString(),
	data: i.data
});
