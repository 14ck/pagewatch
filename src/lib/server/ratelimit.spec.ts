import { describe, expect, it } from 'vitest';
import { FailureLimiter } from './ratelimit.ts';

describe('FailureLimiter', () => {
	it('blocks after max failures, per key, until the window passes', () => {
		const l = new FailureLimiter(3, 1000);
		for (let i = 0; i < 2; i++) l.fail('a', 0);
		expect(l.retryAfter('a', 10)).toBe(0);
		l.fail('a', 10);
		expect(l.retryAfter('a', 20)).toBe(990);
		expect(l.retryAfter('b', 20)).toBe(0);
		expect(l.retryAfter('a', 1011)).toBe(0);
	});

	it('reset clears a key', () => {
		const l = new FailureLimiter(1, 1000);
		l.fail('a', 0);
		l.reset('a');
		expect(l.retryAfter('a', 1)).toBe(0);
	});
});
