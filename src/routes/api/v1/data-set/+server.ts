import { api, ApiError, itemJson, limitParam, pageJson } from '#lib/server/api.ts';
import { getDataSet } from '#lib/server/dataset.ts';

/** GET /api/v1/data-set?pages=1,2&limit=N: every page with its items. */
export const GET = api(({ url }) => {
	const limit = limitParam(url);
	const raw = url.searchParams.get('pages');
	let pageIds: number[] | undefined;
	if (raw) {
		pageIds = raw.split(',').map((s) => Number(s.trim()));
		if (pageIds.some((n) => !Number.isInteger(n) || n < 1))
			throw new ApiError(400, 'pages must be a comma-separated list of ids');
	}
	return {
		generatedAt: new Date().toISOString(),
		pages: getDataSet({ pageIds, limit }).map((d) => ({
			...pageJson(d.page),
			items: d.items.map(itemJson)
		}))
	};
});
