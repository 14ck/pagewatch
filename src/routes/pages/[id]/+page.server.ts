import { error, redirect } from '@sveltejs/kit';
import { requireAdmin } from '#lib/server/auth.ts';
import { readPageForm, testAction } from '#lib/server/page-form.ts';
import { deletePage, getPage, recentRuns, updatePage } from '#lib/server/pages.ts';
import { isRunning, runPage } from '#lib/server/scraper/run.ts';
import type { Actions, PageServerLoad } from './$types';

function pageId(raw: string) {
	const id = Number(raw);
	if (!Number.isInteger(id) || !getPage(id)) error(404, 'Page not found');
	return id;
}

export const load: PageServerLoad = ({ params, url }) => {
	const id = pageId(params.id);
	return {
		page: getPage(id)!,
		runs: recentRuns(id),
		running: isRunning(id),
		saved: url.searchParams.has('saved')
	};
};

export const actions: Actions = {
	save: async (event) => {
		const id = pageId(event.params.id);
		const r = await readPageForm(event);
		if (r.failure) return r.failure;
		updatePage(id, r.input);
		return { message: 'Saved' };
	},
	test: testAction,
	run: (event) => {
		const id = pageId(event.params.id);
		requireAdmin(event);
		void runPage(id, 'manual');
		return { message: 'Run started' };
	},
	delete: (event) => {
		const id = pageId(event.params.id);
		requireAdmin(event);
		deletePage(id);
		redirect(303, '/pages');
	}
};
