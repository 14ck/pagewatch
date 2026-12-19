import { fail } from '@sveltejs/kit';
import { requireAdmin } from '#lib/server/auth.ts';
import { nextRuns, reschedule } from '#lib/server/scheduler.ts';
import { deleteSetting, getSchedule, getSetting, setSetting } from '#lib/server/settings.ts';
import { hashKey, newApiKey } from '#lib/server/tokens.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const schedule = getSchedule();
	return {
		schedule,
		upcoming: nextRuns(schedule, 3),
		hasApiKey: !!getSetting('apiKeyHash'),
		apiKeyCreatedAt: getSetting('apiKeyCreatedAt') ?? null
	};
};

export const actions: Actions = {
	schedule: async (event) => {
		requireAdmin(event);
		const schedule = String((await event.request.formData()).get('schedule') ?? '').trim();
		try {
			if (schedule.split(/\s+/).length < 5) throw new Error('Use 5 or 6 cron fields');
			nextRuns(schedule, 1);
		} catch (e) {
			return fail(400, { scheduleError: `Invalid schedule: ${(e as Error).message}` });
		}
		setSetting('schedule', schedule);
		reschedule();
		return { scheduleSaved: true };
	},
	generateKey: (event) => {
		requireAdmin(event);
		const key = newApiKey();
		setSetting('apiKeyHash', hashKey(key));
		setSetting('apiKeyCreatedAt', new Date().toISOString());
		return { apiKey: key };
	},
	revokeKey: (event) => {
		requireAdmin(event);
		deleteSetting('apiKeyHash');
		deleteSetting('apiKeyCreatedAt');
		return { revoked: true };
	}
};
