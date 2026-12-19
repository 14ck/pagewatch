import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const sha256 = (s: string) => createHash('sha256').update(s).digest();

/** Compare two strings in constant time (hashing first so lengths don't leak). */
export function safeEqual(a: string, b: string): boolean {
	return timingSafeEqual(sha256(a), sha256(b));
}

export const hashKey = (key: string) => sha256(key).toString('hex');

export const newApiKey = () => `pw_${randomBytes(32).toString('base64url')}`;

/** `<expiresAtMs>.<hmac>`: a stateless session token. */
export function signSession(key: Buffer, expiresAt: number): string {
	const mac = createHmac('sha256', key).update(`session:${expiresAt}`).digest('base64url');
	return `${expiresAt}.${mac}`;
}

export function verifySession(key: Buffer, token: string | undefined, now = Date.now()): boolean {
	if (!token) return false;
	const [exp, mac] = token.split('.');
	const expiresAt = Number(exp);
	if (!mac || !Number.isFinite(expiresAt) || expiresAt < now) return false;
	return safeEqual(signSession(key, expiresAt), token);
}
