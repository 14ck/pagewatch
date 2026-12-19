import { describe, expect, it } from 'vitest';
import { hashKey, newApiKey, safeEqual, signSession, verifySession } from './tokens.ts';

const key = Buffer.alloc(32, 7);

describe('session tokens', () => {
	it('verifies a fresh token and rejects expired or tampered ones', () => {
		const t = signSession(key, 2000);
		expect(verifySession(key, t, 1000)).toBe(true);
		expect(verifySession(key, t, 3000)).toBe(false);
		expect(
			verifySession(
				key,
				t.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')),
				1000
			)
		).toBe(false);
		expect(verifySession(key, '9999999999999.x', 1000)).toBe(false);
		expect(verifySession(Buffer.alloc(32, 8), t, 1000)).toBe(false);
		expect(verifySession(key, undefined)).toBe(false);
	});
});

describe('api keys', () => {
	it('makes distinct pw_ keys whose hashes compare', () => {
		const a = newApiKey();
		expect(a).toMatch(/^pw_[\w-]{43}$/);
		expect(a).not.toBe(newApiKey());
		expect(safeEqual(hashKey(a), hashKey(a))).toBe(true);
		expect(safeEqual(hashKey(a), hashKey(a + 'x'))).toBe(false);
	});
});
