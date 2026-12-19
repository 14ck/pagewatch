import { fail, type RequestEvent } from '@sveltejs/kit';
import type { TestResult } from '#lib/types.ts';
import { requireAdmin } from './auth.ts';
import {
	InputError,
	PageInputSchema,
	ScrapeConfigSchema,
	parseInput,
	type PageInput
} from './pages.ts';
import { scrape } from './scraper/extract.ts';
import { applyFilters } from './scraper/filter.ts';

/** Cloudflare drops requests after 100 s, so a test never runs longer than this. */
const TEST_DEADLINE_MS = 80_000;

/** Parse the posted page form, or a `fail()` to return as-is. */
export async function readPageForm(event: RequestEvent) {
	requireAdmin(event);
	const form = await event.request.formData();
	try {
		return { input: parseInput(PageInputSchema, form.get('config')) as PageInput };
	} catch (e) {
		if (e instanceof InputError) return { failure: fail(400, { error: e.message }) };
		throw e;
	}
}

/** Scrape and filter the posted (unsaved) config, with a screenshot. Saves nothing. */
export async function testAction(event: RequestEvent) {
	requireAdmin(event);
	const form = await event.request.formData();
	let cfg;
	try {
		cfg = parseInput(ScrapeConfigSchema, form.get('config'));
	} catch (e) {
		if (e instanceof InputError) return fail(400, { error: e.message });
		throw e;
	}
	const started = Date.now();
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		const out = await Promise.race([
			scrape(cfg, { screenshot: true }),
			new Promise<never>((_, reject) => {
				timer = setTimeout(() => reject(new Error('Test took too long')), TEST_DEADLINE_MS);
			})
		]);
		const { kept, dropped } = applyFilters(out.items, cfg.filters);
		const test: TestResult = {
			ok: true,
			matched: out.matched,
			raw: out.items,
			kept,
			dropped,
			screenshot: out.screenshot,
			ms: Date.now() - started
		};
		return { test };
	} catch (e) {
		const test: TestResult = {
			ok: false,
			error: (e as Error).message?.split('\n')[0] ?? String(e),
			matched: 0,
			raw: [],
			kept: [],
			dropped: [],
			ms: Date.now() - started
		};
		return { test };
	} finally {
		clearTimeout(timer);
	}
}
