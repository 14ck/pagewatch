import type { DroppedItem, FilterResult, Filters, ItemData } from '#lib/types.ts';

/** The value a filter looks at: one field, or every field joined when `field` is `*` or empty. */
function valueOf(item: ItemData, field: string): string {
	if (!field || field === '*') return Object.values(item).join('\n');
	return item[field] ?? '';
}

/** Build the regex from a filter, or throw a readable error. */
export function compileRegex(pattern: string, flags: string): RegExp {
	try {
		return new RegExp(pattern, flags);
	} catch (e) {
		throw new Error(`Invalid regex /${pattern}/${flags}: ${(e as Error).message}`);
	}
}

/**
 * Apply a page's filters in order: include keywords, exclude keywords, regex, dedupe, max items.
 * Every dropped item carries the reason, so the test panel can explain it.
 */
export function applyFilters(items: ItemData[], filters: Filters): FilterResult {
	const kept: ItemData[] = [];
	const dropped: DroppedItem[] = [];
	const include = filters.include.map((k) => k.trim().toLowerCase()).filter(Boolean);
	const exclude = filters.exclude.map((k) => k.trim().toLowerCase()).filter(Boolean);
	const regex = filters.regex?.pattern
		? compileRegex(filters.regex.pattern, filters.regex.flags.replace(/[gy]/g, ''))
		: null;
	const seen = new Set<string>();

	for (const item of items) {
		const haystack = valueOf(item, filters.keywordField).toLowerCase();

		if (include.length && !include.some((k) => haystack.includes(k))) {
			dropped.push({ data: item, reason: 'no include keyword' });
			continue;
		}
		const hit = exclude.find((k) => haystack.includes(k));
		if (hit) {
			dropped.push({ data: item, reason: `exclude keyword "${hit}"` });
			continue;
		}
		if (regex && filters.regex) {
			const matches = regex.test(valueOf(item, filters.regex.field));
			if (matches === filters.regex.invert) {
				dropped.push({
					data: item,
					reason: filters.regex.invert ? 'matched excluded regex' : 'regex did not match'
				});
				continue;
			}
		}
		if (filters.dedupeField) {
			const key =
				filters.dedupeField === '*' ? JSON.stringify(item) : valueOf(item, filters.dedupeField);
			if (seen.has(key)) {
				dropped.push({ data: item, reason: 'duplicate' });
				continue;
			}
			seen.add(key);
		}
		if (filters.maxItems != null && kept.length >= filters.maxItems) {
			dropped.push({ data: item, reason: `over max (${filters.maxItems})` });
			continue;
		}
		kept.push(item);
	}
	return { kept, dropped };
}
