import { requireAdmin } from '#lib/server/auth.ts';
import { getDataSet } from '#lib/server/dataset.ts';
import { nextRun } from '#lib/server/scheduler.ts';
import { isRunningAll, runAll } from '#lib/server/scraper/run.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const set = getDataSet();
	return {
		pages: set.map(({ page, running, items }) => ({
			id: page.id,
			name: page.name,
			url: page.url,
			enabled: page.enabled,
			fields: page.fields,
			lastRunAt: page.lastRunAt,
			lastStatus: page.lastStatus,
			lastError: page.lastError,
			running,
			itemCount: items.length
		})),
		items: set.flatMap(({ items }) =>
			items.map((i) => ({ id: i.id, pageId: i.pageId, data: i.data, scrapedAt: i.scrapedAt }))
		),
		runningAll: isRunningAll(),
		nextRun: nextRun()
	};
};

export const actions: Actions = {
	runAll: (event) => {
		requireAdmin(event);
		// Runs in the background; the page polls while anything is running.
		void runAll('manual');
		return { started: true };
	}
};
