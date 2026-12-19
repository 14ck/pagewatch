import type { FieldDef, ItemData, ScrapeConfig } from '#lib/types.ts';
import { getBrowser } from './browser.ts';

const USER_AGENT =
	'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const MAX_ITEMS = 1000;

/**
 * Runs in the page. Kept as a plain string (not a function) so the bundler can never inject
 * helpers into it that don't exist in the browser.
 */
const EXTRACT = `(args) => {
	const clean = (s) => (s ?? '').replace(/\\s+/g, ' ').trim();
	const out = [];
	let els;
	try { els = document.querySelectorAll(args.itemSelector); }
	catch (e) { return { error: 'Invalid item selector: ' + e.message }; }
	for (const el of Array.from(els).slice(0, args.max)) {
		const item = {};
		for (const f of args.fields) {
			let target = el;
			if (f.selector) {
				try { target = el.querySelector(f.selector); }
				catch (e) { return { error: 'Invalid selector for field "' + f.name + '": ' + e.message }; }
			}
			let value = '';
			if (target) {
				if (f.attr === 'text') value = clean(target.innerText || target.textContent);
				else if (f.attr === 'html') value = target.innerHTML.trim();
				else if (f.attr === 'href' || f.attr === 'src') {
					const raw = target.getAttribute(f.attr);
					try { value = raw ? new URL(raw, document.baseURI).href : ''; } catch { value = raw || ''; }
				} else value = clean(target.getAttribute(f.attr));
			}
			item[f.name] = value;
		}
		if (Object.values(item).some((v) => v)) out.push(item);
	}
	return { matched: els.length, items: out };
}`;

export interface ScrapeOutput {
	matched: number;
	items: ItemData[];
	screenshot?: string;
}

/** Load the page in a fresh browser context and read every item. Throws with a readable message. */
export async function scrape(
	cfg: Pick<ScrapeConfig, 'url' | 'itemSelector' | 'fields' | 'waitFor' | 'timeoutMs'>,
	opts: { screenshot?: boolean } = {}
): Promise<ScrapeOutput> {
	const browser = await getBrowser();
	const context = await browser.newContext({
		userAgent: USER_AGENT,
		viewport: { width: 1280, height: 900 },
		locale: 'en-US'
	});
	try {
		const page = await context.newPage();
		page.setDefaultTimeout(cfg.timeoutMs);
		await page.goto(cfg.url, { waitUntil: 'domcontentloaded', timeout: cfg.timeoutMs });
		// Give client-rendered pages a moment to settle, without failing on sites that never go idle.
		await page
			.waitForLoadState('networkidle', { timeout: Math.min(10_000, cfg.timeoutMs) })
			.catch(() => {});
		if (cfg.waitFor) {
			await page.waitForSelector(cfg.waitFor, { timeout: cfg.timeoutMs }).catch(() => {
				throw new Error(`Timed out waiting for "${cfg.waitFor}"`);
			});
		}
		const fields: FieldDef[] = cfg.fields.length
			? cfg.fields
			: [{ name: 'text', selector: '', attr: 'text' }];
		const result = (await page.evaluate(
			`(${EXTRACT})(${JSON.stringify({ itemSelector: cfg.itemSelector, fields, max: MAX_ITEMS })})`
		)) as { error: string } | { matched: number; items: ItemData[] };
		if ('error' in result) throw new Error(result.error);

		let screenshot: string | undefined;
		if (opts.screenshot) {
			const buf = await page.screenshot({ type: 'jpeg', quality: 60 });
			screenshot = `data:image/jpeg;base64,${buf.toString('base64')}`;
		}
		return { matched: result.matched, items: result.items, screenshot };
	} finally {
		await context.close().catch(() => {});
	}
}
