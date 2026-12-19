import { eq } from 'drizzle-orm';
import { db, schema } from './db/index.ts';

export const DEFAULT_SCHEDULE = '*/30 * * * *';

export function getSetting(key: string): string | undefined {
	return db().select().from(schema.settings).where(eq(schema.settings.key, key)).get()?.value;
}

export function setSetting(key: string, value: string) {
	db()
		.insert(schema.settings)
		.values({ key, value })
		.onConflictDoUpdate({ target: schema.settings.key, set: { value } })
		.run();
}

export function deleteSetting(key: string) {
	db().delete(schema.settings).where(eq(schema.settings.key, key)).run();
}

export const getSchedule = () => getSetting('schedule') ?? DEFAULT_SCHEDULE;
