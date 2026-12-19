import { and, eq, inArray, lt, notInArray } from 'drizzle-orm';
import { config } from '../config.ts';
import { db, schema } from '../db/index.ts';
import { getPage } from '../pages.ts';
import { scrape } from './extract.ts';
import { applyFilters } from './filter.ts';

const RUNS_KEPT = 50;
const running = new Set<number>();
const waiting: Array<() => void> = [];
let active = 0;

/** Simple semaphore so only SCRAPE_CONCURRENCY pages load at once. */
async function slot<T>(fn: () => Promise<T>): Promise<T> {
	if (active >= config().scrapeConcurrency) await new Promise<void>((r) => waiting.push(r));
	active++;
	try {
		return await fn();
	} finally {
		active--;
		waiting.shift()?.();
	}
}

export const isRunning = (pageId: number) => running.has(pageId);
export const runningIds = () => [...running];

/** Scrape one page, filter, and replace its items. Never throws; failures are recorded on the run. */
export async function runPage(pageId: number, trigger: 'schedule' | 'manual' = 'manual') {
	if (running.has(pageId)) return;
	const page = getPage(pageId);
	if (!page) return;
	running.add(pageId);
	const startedAt = new Date();
	const run = db()
		.insert(schema.runs)
		.values({ pageId, trigger, status: 'running', startedAt })
		.returning()
		.get();
	db().update(schema.pages).set({ lastStatus: 'running' }).where(eq(schema.pages.id, pageId)).run();

	try {
		const out = await slot(() => scrape(page));
		const { kept } = applyFilters(out.items, page.filters);
		const finishedAt = new Date();
		db().transaction((tx) => {
			tx.delete(schema.items).where(eq(schema.items.pageId, pageId)).run();
			if (kept.length) {
				tx.insert(schema.items)
					.values(kept.map((data, position) => ({ pageId, position, data, scrapedAt: finishedAt })))
					.run();
			}
			tx.update(schema.runs)
				.set({ status: 'ok', finishedAt, matched: out.matched, kept: kept.length })
				.where(eq(schema.runs.id, run.id))
				.run();
			tx.update(schema.pages)
				.set({ lastRunAt: finishedAt, lastStatus: 'ok', lastError: null })
				.where(eq(schema.pages.id, pageId))
				.run();
		});
	} catch (e) {
		const error = (e as Error).message?.split('\n')[0] ?? String(e);
		const finishedAt = new Date();
		db()
			.update(schema.runs)
			.set({ status: 'error', finishedAt, error })
			.where(eq(schema.runs.id, run.id))
			.run();
		// A failed run keeps the previous items, so the data-set doesn't empty on a blip.
		db()
			.update(schema.pages)
			.set({ lastRunAt: finishedAt, lastStatus: 'error', lastError: error })
			.where(eq(schema.pages.id, pageId))
			.run();
	} finally {
		running.delete(pageId);
		pruneRuns(pageId);
	}
}

function pruneRuns(pageId: number) {
	const keep = db()
		.select({ id: schema.runs.id })
		.from(schema.runs)
		.where(eq(schema.runs.pageId, pageId))
		.orderBy(schema.runs.startedAt)
		.all()
		.map((r) => r.id)
		.slice(-RUNS_KEPT);
	if (!keep.length) return;
	db()
		.delete(schema.runs)
		.where(and(eq(schema.runs.pageId, pageId), notInArray(schema.runs.id, keep)))
		.run();
}

let allRunning = false;

/** Run every enabled page. A second call while one is in progress is ignored. */
export async function runAll(trigger: 'schedule' | 'manual' = 'schedule') {
	if (allRunning) return;
	allRunning = true;
	try {
		const ids = db()
			.select({ id: schema.pages.id })
			.from(schema.pages)
			.where(eq(schema.pages.enabled, true))
			.all()
			.map((p) => p.id);
		await Promise.all(ids.map((id) => runPage(id, trigger)));
	} finally {
		allRunning = false;
	}
}

export const isRunningAll = () => allRunning;

/** Runs left as "running" by a crash or restart can never finish; mark them failed. */
export function markInterrupted() {
	const stale = db()
		.select({ id: schema.runs.id })
		.from(schema.runs)
		.where(and(eq(schema.runs.status, 'running'), lt(schema.runs.startedAt, new Date())))
		.all()
		.map((r) => r.id);
	if (stale.length) {
		db()
			.update(schema.runs)
			.set({ status: 'error', error: 'Interrupted by restart', finishedAt: new Date() })
			.where(inArray(schema.runs.id, stale))
			.run();
	}
	db()
		.update(schema.pages)
		.set({ lastStatus: 'error', lastError: 'Interrupted by restart' })
		.where(eq(schema.pages.lastStatus, 'running'))
		.run();
}
