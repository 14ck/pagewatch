const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** "3 minutes ago", "in 2 hours". */
export function relative(d: Date | string | null | undefined, now = Date.now()): string {
	if (!d) return 'never';
	const ms = new Date(d).getTime() - now;
	const abs = Math.abs(ms);
	if (abs < 45_000) return ms < 0 ? 'just now' : 'in a moment';
	const units: [Intl.RelativeTimeFormatUnit, number][] = [
		['day', 86_400_000],
		['hour', 3_600_000],
		['minute', 60_000]
	];
	for (const [unit, size] of units) {
		if (abs >= size || unit === 'minute') return rtf.format(Math.round(ms / size), unit);
	}
	return '';
}

export const dateTime = (d: Date | string | null | undefined) =>
	d ? new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export const duration = (ms: number) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);
