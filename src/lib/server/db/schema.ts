import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { FieldDef, Filters, ItemData } from '#lib/types.ts';

const now = sql`(unixepoch() * 1000)`;

export const pages = sqliteTable('pages', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	name: text('name').notNull(),
	url: text('url').notNull(),
	enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
	itemSelector: text('item_selector').notNull(),
	fields: text('fields', { mode: 'json' }).$type<FieldDef[]>().notNull(),
	waitFor: text('wait_for').notNull().default(''),
	timeoutMs: integer('timeout_ms').notNull().default(30000),
	filters: text('filters', { mode: 'json' }).$type<Filters>().notNull(),
	sortOrder: integer('sort_order').notNull().default(0),
	lastRunAt: integer('last_run_at', { mode: 'timestamp_ms' }),
	lastStatus: text('last_status', { enum: ['ok', 'error', 'running'] }),
	lastError: text('last_error'),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().default(now)
});

export const items = sqliteTable(
	'items',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		pageId: integer('page_id')
			.notNull()
			.references(() => pages.id, { onDelete: 'cascade' }),
		position: integer('position').notNull(),
		data: text('data', { mode: 'json' }).$type<ItemData>().notNull(),
		scrapedAt: integer('scraped_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [index('items_page_position').on(t.pageId, t.position)]
);

export const runs = sqliteTable(
	'runs',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		pageId: integer('page_id')
			.notNull()
			.references(() => pages.id, { onDelete: 'cascade' }),
		trigger: text('trigger', { enum: ['schedule', 'manual'] }).notNull(),
		status: text('status', { enum: ['ok', 'error', 'running'] }).notNull(),
		startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
		finishedAt: integer('finished_at', { mode: 'timestamp_ms' }),
		matched: integer('matched').notNull().default(0),
		kept: integer('kept').notNull().default(0),
		error: text('error')
	},
	(t) => [index('runs_page_started').on(t.pageId, t.startedAt)]
);

export const settings = sqliteTable('settings', {
	key: text('key').primaryKey(),
	value: text('value').notNull()
});

export type Page = typeof pages.$inferSelect;
export type Item = typeof items.$inferSelect;
export type Run = typeof runs.$inferSelect;
