import { runMigrations } from './db/index.ts';
import { reschedule, stopScheduler } from './scheduler.ts';
import { closeBrowser } from './scraper/browser.ts';
import { markInterrupted } from './scraper/run.ts';
import { config } from './config.ts';

export function start() {
	config();
	runMigrations();
	markInterrupted();
	reschedule();
}

export async function stop() {
	stopScheduler();
	await closeBrowser();
}
