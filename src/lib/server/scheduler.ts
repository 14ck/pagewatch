import { Cron } from 'croner';
import { getSchedule } from './settings.ts';
import { runAll } from './scraper/run.ts';

let job: Cron | undefined;

/** Throws if the expression isn't a valid cron schedule. Returns the next few run times. */
export function nextRuns(expr: string, n = 3): Date[] {
	const probe = new Cron(expr, { paused: true });
	const runs = probe.nextRuns(n);
	probe.stop();
	return runs;
}

/** (Re)start the job from the stored schedule. */
export function reschedule() {
	job?.stop();
	job = new Cron(getSchedule(), { protect: true, name: 'scrape-all' }, () => runAll('schedule'));
}

export function stopScheduler() {
	job?.stop();
	job = undefined;
}

export const nextRun = () => job?.nextRun() ?? null;
