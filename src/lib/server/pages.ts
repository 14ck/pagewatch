import { asc, count, desc, eq } from 'drizzle-orm';
import * as v from 'valibot';
import type { ScrapeConfig } from '#lib/types.ts';
import { db, schema } from './db/index.ts';
import type { Page } from './db/schema.ts';
import { compileRegex } from './scraper/filter.ts';

const trimmed = (max: number) => v.pipe(v.string(), v.trim(), v.maxLength(max));
const keywords = v.pipe(
	v.array(trimmed(200)),
	v.transform((a) => a.filter(Boolean)),
	v.maxLength(100)
);

const FieldSchema = v.object({
	name: v.pipe(
		v.string(),
		v.trim(),
		v.regex(/^[A-Za-z_][\w-]{0,39}$/, 'Field names use letters, digits, - and _ (max 40)')
	),
	selector: trimmed(500),
	attr: v.pipe(
		v.string(),
		v.trim(),
		v.regex(
			/^[A-Za-z_:][\w:.-]{0,60}$/,
			'Attribute must be text, html, href, src or an attribute name'
		)
	)
});

const FiltersSchema = v.object({
	include: keywords,
	exclude: keywords,
	keywordField: v.optional(trimmed(40), '*'),
	regex: v.nullable(
		v.object({
			field: trimmed(40),
			pattern: trimmed(500),
			flags: v.pipe(v.string(), v.regex(/^[imsu]*$/, 'Regex flags may be i, m, s, u')),
			invert: v.boolean()
		})
	),
	dedupeField: v.optional(trimmed(40), ''),
	maxItems: v.nullable(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(1000)))
});

export const ScrapeConfigSchema = v.object({
	url: v.pipe(
		v.string(),
		v.trim(),
		v.url('Enter a full URL'),
		v.regex(/^https?:\/\//i, 'URL must start with http:// or https://')
	),
	itemSelector: v.pipe(trimmed(500), v.minLength(1, 'Item selector is required')),
	fields: v.pipe(
		v.array(FieldSchema),
		v.minLength(1, 'Add at least one field'),
		v.maxLength(30),
		v.check((fs) => new Set(fs.map((f) => f.name)).size === fs.length, 'Field names must be unique')
	),
	waitFor: v.optional(trimmed(500), ''),
	timeoutMs: v.pipe(v.number(), v.integer(), v.minValue(1000), v.maxValue(60_000)),
	filters: FiltersSchema
});

export const PageInputSchema = v.object({
	...ScrapeConfigSchema.entries,
	name: v.pipe(trimmed(100), v.minLength(1, 'Name is required')),
	enabled: v.boolean()
});

export type PageInput = v.InferOutput<typeof PageInputSchema>;

export class InputError extends Error {}

/** Parse the JSON `config` field the page form posts. Throws InputError with a readable message. */
export function parseInput<S extends typeof PageInputSchema | typeof ScrapeConfigSchema>(
	schemaDef: S,
	raw: unknown
): v.InferOutput<S> {
	let data: unknown;
	try {
		data = JSON.parse(String(raw ?? ''));
	} catch {
		throw new InputError('Invalid form data');
	}
	const result = v.safeParse(schemaDef, data);
	if (!result.success) {
		const issue = result.issues[0];
		const path = issue.path?.map((p) => p.key).join('.');
		throw new InputError(path ? `${path}: ${issue.message}` : issue.message);
	}
	const out = result.output as ScrapeConfig;
	if (out.filters.regex && !out.filters.regex.pattern) out.filters.regex = null;
	if (out.filters.regex) {
		try {
			compileRegex(out.filters.regex.pattern, out.filters.regex.flags);
		} catch (e) {
			throw new InputError((e as Error).message);
		}
	}
	return result.output;
}

export function listPages() {
	const counts = new Map(
		db()
			.select({ pageId: schema.items.pageId, n: count() })
			.from(schema.items)
			.groupBy(schema.items.pageId)
			.all()
			.map((r) => [r.pageId, r.n])
	);
	return db()
		.select()
		.from(schema.pages)
		.orderBy(asc(schema.pages.sortOrder), asc(schema.pages.id))
		.all()
		.map((p) => ({ ...p, itemCount: counts.get(p.id) ?? 0 }));
}

export function getPage(id: number): Page | undefined {
	return db().select().from(schema.pages).where(eq(schema.pages.id, id)).get();
}

export function createPage(input: PageInput): Page {
	const last = db()
		.select({ s: schema.pages.sortOrder })
		.from(schema.pages)
		.orderBy(desc(schema.pages.sortOrder))
		.get();
	return db()
		.insert(schema.pages)
		.values({ ...input, sortOrder: (last?.s ?? 0) + 1 })
		.returning()
		.get();
}

export function updatePage(id: number, input: PageInput) {
	db()
		.update(schema.pages)
		.set({ ...input, updatedAt: new Date() })
		.where(eq(schema.pages.id, id))
		.run();
}

export function setEnabled(id: number, enabled: boolean) {
	db().update(schema.pages).set({ enabled }).where(eq(schema.pages.id, id)).run();
}

export function deletePage(id: number) {
	db().delete(schema.pages).where(eq(schema.pages.id, id)).run();
}

/** Move a page one step up or down in the list. */
export function movePage(id: number, dir: -1 | 1) {
	const all = listPages();
	const i = all.findIndex((p) => p.id === id);
	const j = i + dir;
	if (i < 0 || j < 0 || j >= all.length) return;
	[all[i], all[j]] = [all[j], all[i]];
	db().transaction((tx) => {
		all.forEach((p, n) =>
			tx.update(schema.pages).set({ sortOrder: n }).where(eq(schema.pages.id, p.id)).run()
		);
	});
}

export function recentRuns(pageId: number, limit = 20) {
	return db()
		.select()
		.from(schema.runs)
		.where(eq(schema.runs.pageId, pageId))
		.orderBy(desc(schema.runs.startedAt))
		.limit(limit)
		.all();
}
