import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTERS, type Filters } from '#lib/types.ts';
import { applyFilters } from './filter.ts';

const items = [
	{ title: 'Svelte 6 released', link: 'https://a.example/1' },
	{ title: 'React news', link: 'https://a.example/2' },
	{ title: 'Svelte tips', link: 'https://a.example/1' },
	{ title: 'Rust and Svelte', link: 'https://b.example/3' }
];
const f = (over: Partial<Filters>): Filters => ({ ...DEFAULT_FILTERS, ...over });

describe('applyFilters', () => {
	it('keeps everything with default filters', () => {
		expect(applyFilters(items, DEFAULT_FILTERS).kept).toHaveLength(4);
	});

	it('include keywords are OR and case-insensitive', () => {
		const r = applyFilters(items, f({ include: ['svelte', 'REACT'] }));
		expect(r.kept).toHaveLength(4);
		const r2 = applyFilters(items, f({ include: ['rust'] }));
		expect(r2.kept.map((i) => i.title)).toEqual(['Rust and Svelte']);
		expect(r2.dropped[0].reason).toBe('no include keyword');
	});

	it('exclude keywords drop matches, and can target one field', () => {
		const r = applyFilters(items, f({ exclude: ['b.example'], keywordField: 'title' }));
		expect(r.kept).toHaveLength(4);
		const r2 = applyFilters(items, f({ exclude: ['b.example'], keywordField: 'link' }));
		expect(r2.kept).toHaveLength(3);
		expect(r2.dropped[0].reason).toContain('b.example');
	});

	it('regex keeps matches, or drops them when inverted', () => {
		const regex = { field: 'title', pattern: '^svelte', flags: 'i', invert: false };
		expect(applyFilters(items, f({ regex })).kept).toHaveLength(2);
		expect(applyFilters(items, f({ regex: { ...regex, invert: true } })).kept).toHaveLength(2);
	});

	it('ignores the g flag so test() has no state between items', () => {
		const regex = { field: 'title', pattern: 'svelte', flags: 'gi', invert: false };
		expect(applyFilters(items, f({ regex })).kept).toHaveLength(3);
	});

	it('throws on an invalid regex', () => {
		const regex = { field: 'title', pattern: '(', flags: '', invert: false };
		expect(() => applyFilters(items, f({ regex }))).toThrow(/Invalid regex/);
	});

	it('dedupes by field and caps the count', () => {
		const r = applyFilters(items, f({ dedupeField: 'link', maxItems: 2 }));
		expect(r.kept.map((i) => i.title)).toEqual(['Svelte 6 released', 'React news']);
		expect(r.dropped.map((d) => d.reason)).toEqual(['duplicate', 'over max (2)']);
	});
});
