import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { config } from '../config.ts';
import * as schema from './schema.ts';

let instance: BetterSQLite3Database<typeof schema> | undefined;

/** The database, opened on first use. */
export function db() {
	if (instance) return instance;
	const dir = config().dataDir;
	mkdirSync(dir, { recursive: true });
	const sqlite = new Database(join(dir, 'pagewatch.db'));
	sqlite.pragma('journal_mode = WAL');
	sqlite.pragma('foreign_keys = ON');
	sqlite.pragma('busy_timeout = 5000');
	instance = drizzle(sqlite, { schema });
	return instance;
}

/** Apply pending migrations from ./drizzle, so a fresh container brings its own schema. */
export function runMigrations() {
	migrate(db(), { migrationsFolder: process.env.MIGRATIONS_DIR ?? 'drizzle' });
}

export { schema };
