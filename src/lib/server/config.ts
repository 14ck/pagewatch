import { createHash } from 'node:crypto';
import * as v from 'valibot';

const Env = v.object({
	ADMIN_PASSWORD: v.pipe(
		v.string('ADMIN_PASSWORD is required'),
		v.minLength(8, 'ADMIN_PASSWORD must be at least 8 characters')
	),
	SESSION_SECRET: v.optional(v.string()),
	DATA_DIR: v.optional(v.string(), './data'),
	SCRAPE_CONCURRENCY: v.optional(
		v.pipe(v.string(), v.toNumber(), v.integer(), v.minValue(1), v.maxValue(8)),
		'2'
	),
	TRUST_PROXY: v.optional(v.picklist(['true', 'false']), 'true')
});

export interface Config {
	adminPassword: string;
	/** Key for signing session cookies. */
	sessionKey: Buffer;
	dataDir: string;
	scrapeConcurrency: number;
	trustProxy: boolean;
}

let cached: Config | undefined;

/** Validated environment. Throws a readable error on the first call if something is missing. */
export function config(): Config {
	if (cached) return cached;
	const result = v.safeParse(Env, process.env);
	if (!result.success) {
		const msg = result.issues.map((i) => i.message).join('; ');
		throw new Error(`Invalid configuration: ${msg}`);
	}
	const env = result.output;
	const secret = env.SESSION_SECRET || `pagewatch-session:${env.ADMIN_PASSWORD}`;
	cached = {
		adminPassword: env.ADMIN_PASSWORD,
		sessionKey: createHash('sha256').update(secret).digest(),
		dataDir: env.DATA_DIR,
		scrapeConcurrency: env.SCRAPE_CONCURRENCY,
		trustProxy: env.TRUST_PROXY === 'true'
	};
	return cached;
}
