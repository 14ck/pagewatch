import { redirect } from '@sveltejs/kit';
import { readPageForm, testAction } from '#lib/server/page-form.ts';
import { createPage } from '#lib/server/pages.ts';
import { runPage } from '#lib/server/scraper/run.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	save: async (event) => {
		const r = await readPageForm(event);
		if (r.failure) return r.failure;
		const page = createPage(r.input);
		if (page.enabled) void runPage(page.id, 'manual');
		redirect(303, `/pages/${page.id}?saved=1`);
	},
	test: testAction
};
