/** Shapes shared by the server and the UI. */

/** One named value read from each item. `selector` is relative to the item; empty means the item itself. */
export interface FieldDef {
	name: string;
	selector: string;
	/** `text`, `html`, `href`, `src`, or any other attribute name. */
	attr: string;
}

export interface RegexFilter {
	field: string;
	pattern: string;
	flags: string;
	/** Drop matches instead of keeping them. */
	invert: boolean;
}

export interface Filters {
	/** Keep an item only if it contains at least one of these (case-insensitive). Empty = keep all. */
	include: string[];
	/** Drop an item if it contains any of these (case-insensitive). */
	exclude: string[];
	/** Field the keywords are matched against; `*` = all fields. */
	keywordField: string;
	regex: RegexFilter | null;
	/** Drop later items whose value in this field was already seen; `*` = the whole item; empty = off. */
	dedupeField: string;
	/** Keep at most this many items (after the other filters). */
	maxItems: number | null;
}

/** Everything needed to scrape and parse a page. */
export interface ScrapeConfig {
	url: string;
	itemSelector: string;
	fields: FieldDef[];
	waitFor: string;
	timeoutMs: number;
	filters: Filters;
}

export type ItemData = Record<string, string>;

export interface DroppedItem {
	data: ItemData;
	reason: string;
}

export interface FilterResult {
	kept: ItemData[];
	dropped: DroppedItem[];
}

export interface TestResult {
	ok: boolean;
	error?: string;
	matched: number;
	raw: ItemData[];
	kept: ItemData[];
	dropped: DroppedItem[];
	screenshot?: string;
	ms: number;
}

export const DEFAULT_FILTERS: Filters = {
	include: [],
	exclude: [],
	keywordField: '*',
	regex: null,
	dedupeField: '',
	maxItems: null
};
