import { asc, inArray } from 'drizzle-orm';
import { db, schema } from './db/index.ts';
import { listPages } from './pages.ts';
import { isRunning } from './scraper/run.ts';

export interface DataSetOptions {
	/** Only these pages. */
	pageIds?: number[];
	/** Top N items per page. */
	limit?: number;
}

/** Every page (in list order) with its current items. */
export function getDataSet(opts: DataSetOptions = {}) {
	let pages = listPages();
	if (opts.pageIds) {
		const wanted = new Set(opts.pageIds);
		pages = pages.filter((p) => wanted.has(p.id));
	}
	const ids = pages.map((p) => p.id);
	const rows = ids.length
		? db()
				.select()
				.from(schema.items)
				.where(inArray(schema.items.pageId, ids))
				.orderBy(asc(schema.items.pageId), asc(schema.items.position))
				.all()
		: [];
	const byPage = new Map<number, typeof rows>();
	for (const r of rows) {
		const list = byPage.get(r.pageId) ?? [];
		if (opts.limit == null || list.length < opts.limit) list.push(r);
		byPage.set(r.pageId, list);
	}
	return pages.map((p) => ({
		page: p,
		running: isRunning(p.id),
		items: byPage.get(p.id) ?? []
	}));
}
