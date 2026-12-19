import { requireAdmin } from '#lib/server/auth.ts';
import { deletePage, listPages, movePage, setEnabled } from '#lib/server/pages.ts';
import { isRunning, runPage } from '#lib/server/scraper/run.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	pages: listPages().map((p) => ({
		id: p.id,
		name: p.name,
		url: p.url,
		enabled: p.enabled,
		lastRunAt: p.lastRunAt,
		lastStatus: p.lastStatus,
		lastError: p.lastError,
		itemCount: p.itemCount,
		running: isRunning(p.id)
	}))
});

const idFrom = async (request: Request) => Number((await request.formData()).get('id'));

export const actions: Actions = {
	toggle: async (event) => {
		requireAdmin(event);
		const form = await event.request.formData();
		setEnabled(Number(form.get('id')), form.get('enabled') === 'true');
	},
	run: async (event) => {
		requireAdmin(event);
		void runPage(await idFrom(event.request), 'manual');
	},
	up: async (event) => {
		requireAdmin(event);
		movePage(await idFrom(event.request), -1);
	},
	down: async (event) => {
		requireAdmin(event);
		movePage(await idFrom(event.request), 1);
	},
	delete: async (event) => {
		requireAdmin(event);
		deletePage(await idFrom(event.request));
	}
};
