import { api, ApiError, idParam, itemJson, limitParam, pageJson } from '#lib/server/api.ts';
import { getDataSet } from '#lib/server/dataset.ts';

/** GET /api/v1/pages/:id/data-set?limit=N: one page with its items. */
export const GET = api(({ params, url }) => {
	const id = idParam(params.id!);
	const [d] = getDataSet({ pageIds: [id], limit: limitParam(url) });
	if (!d) throw new ApiError(404, 'Page not found');
	return { ...pageJson(d.page), items: d.items.map(itemJson) };
});
