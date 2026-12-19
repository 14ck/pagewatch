/** In-memory failure counter: after `max` failures in `windowMs`, a key is blocked for `windowMs`. */
export class FailureLimiter {
	#hits = new Map<string, { count: number; first: number; blockedUntil: number }>();
	readonly max: number;
	readonly windowMs: number;

	constructor(max: number, windowMs: number) {
		this.max = max;
		this.windowMs = windowMs;
	}

	/** Milliseconds until the key may try again, or 0 if it isn't blocked. */
	retryAfter(key: string, now = Date.now()): number {
		const h = this.#hits.get(key);
		if (!h) return 0;
		if (h.blockedUntil > now) return h.blockedUntil - now;
		if (now - h.first > this.windowMs) this.#hits.delete(key);
		return 0;
	}

	fail(key: string, now = Date.now()) {
		let h = this.#hits.get(key);
		if (!h || now - h.first > this.windowMs) {
			h = { count: 0, first: now, blockedUntil: 0 };
			this.#hits.set(key, h);
		}
		h.count++;
		if (h.count >= this.max) h.blockedUntil = now + this.windowMs;
		if (this.#hits.size > 10_000) this.#prune(now);
	}

	reset(key: string) {
		this.#hits.delete(key);
	}

	#prune(now: number) {
		for (const [k, h] of this.#hits)
			if (h.blockedUntil <= now && now - h.first > this.windowMs) this.#hits.delete(k);
	}
}

const FIFTEEN_MIN = 15 * 60_000;

/** Wrong passwords: 5 per IP, and 30 across everyone, per 15 minutes. */
export const loginPerIp = new FailureLimiter(5, FIFTEEN_MIN);
export const loginGlobal = new FailureLimiter(30, FIFTEEN_MIN);
/** Wrong API keys: 20 per IP per 15 minutes. */
export const apiKeyPerIp = new FailureLimiter(20, FIFTEEN_MIN);
