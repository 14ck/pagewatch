import { api, ApiError, idParam, itemJson } from '#lib/server/api.ts';
import { getDataSet } from '#lib/server/dataset.ts';

/** GET /api/v1/pages/:id/top: the first item of one page. */
export const GET = api(({ params }) => {
	const id = idParam(params.id!);
	const [d] = getDataSet({ pageIds: [id], limit: 1 });
	if (!d) throw new ApiError(404, 'Page not found');
	if (!d.items[0]) throw new ApiError(404, 'Page has no items yet');
	return itemJson(d.items[0]);
});
