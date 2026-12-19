import { api, pageJson } from '#lib/server/api.ts';
import { listPages } from '#lib/server/pages.ts';

/** GET /api/v1/pages: every page, without items. */
export const GET = api(() => ({ pages: listPages().map(pageJson) }));
