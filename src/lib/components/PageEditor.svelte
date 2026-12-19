<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import TestPanel from './TestPanel.svelte';
	import { DEFAULT_FILTERS, type FieldDef, type Filters, type TestResult } from '#lib/types.ts';

	interface Initial {
		name: string;
		url: string;
		enabled: boolean;
		itemSelector: string;
		fields: FieldDef[];
		waitFor: string;
		timeoutMs: number;
		filters: Filters;
	}

	let {
		page,
		form
	}: {
		page?: Initial;
		form?: { error?: string; message?: string; test?: TestResult } | null;
	} = $props();

	const init = untrack(() => structuredClone($state.snapshot(page) ?? null));
	const f0 = { ...DEFAULT_FILTERS, ...init?.filters };

	let name = $state(init?.name ?? '');
	let url = $state(init?.url ?? '');
	let enabled = $state(init?.enabled ?? true);
	let itemSelector = $state(init?.itemSelector ?? '');
	let waitFor = $state(init?.waitFor ?? '');
	let timeoutSec = $state((init?.timeoutMs ?? 30000) / 1000);
	let fields = $state<FieldDef[]>(
		init?.fields ?? [
			{ name: 'title', selector: '', attr: 'text' },
			{ name: 'link', selector: 'a', attr: 'href' }
		]
	);
	let include = $state(f0.include.join('\n'));
	let exclude = $state(f0.exclude.join('\n'));
	let keywordField = $state(f0.keywordField || '*');
	let regexOn = $state(!!f0.regex);
	let regex = $state(f0.regex ?? { field: '*', pattern: '', flags: 'i', invert: false });
	let dedupeField = $state(f0.dedupeField);
	let maxItems = $state<number | null>(f0.maxItems);

	let pending = $state<'test' | 'save' | null>(null);

	const lines = (s: string) =>
		s
			.split('\n')
			.map((l) => l.trim())
			.filter(Boolean);

	const config = $derived(
		JSON.stringify({
			name,
			url,
			enabled,
			itemSelector,
			waitFor,
			timeoutMs: Math.round(Number(timeoutSec) * 1000),
			fields,
			filters: {
				include: lines(include),
				exclude: lines(exclude),
				keywordField,
				regex: regexOn && regex.pattern ? regex : null,
				dedupeField,
				maxItems: maxItems ? Number(maxItems) : null
			}
		})
	);
	const fieldNames = $derived(fields.map((f) => f.name).filter(Boolean));

	const addField = () =>
		fields.push({ name: `field${fields.length + 1}`, selector: '', attr: 'text' });
	const removeField = (i: number) => fields.splice(i, 1);
</script>

<form
	method="POST"
	action="?/save"
	class="grid gap-4"
	use:enhance={({ action }) => {
		pending = action.search.includes('test') ? 'test' : 'save';
		return async ({ update }) => {
			await update({ reset: false });
			pending = null;
		};
	}}
>
	<input type="hidden" name="config" value={config} />

	<div class="card bg-base-100">
		<div class="card-body grid gap-4 md:grid-cols-2">
			<h2 class="card-title md:col-span-2">Page</h2>
			<label class="form-control">
				<span class="label mb-1 text-sm">Name</span>
				<input class="input w-full" bind:value={name} placeholder="Hacker News" required />
			</label>
			<label class="form-control">
				<span class="label mb-1 text-sm">URL</span>
				<input class="input w-full" type="url" bind:value={url} placeholder="https://…" required />
			</label>
			<label class="form-control">
				<span class="label mb-1 text-sm">Item selector (the identifier: one match = one item)</span>
				<input
					class="input w-full font-mono"
					bind:value={itemSelector}
					placeholder=".athing"
					required
				/>
			</label>
			<label class="form-control">
				<span class="label mb-1 text-sm">
					Wait for selector (optional, for late-rendered pages)
				</span>
				<input class="input w-full font-mono" bind:value={waitFor} placeholder=".results" />
			</label>
			<label class="form-control">
				<span class="label mb-1 text-sm">Timeout (seconds, max 60)</span>
				<input class="input w-full" type="number" min="1" max="60" bind:value={timeoutSec} />
			</label>
			<label class="label cursor-pointer gap-3 self-end pb-2">
				<input type="checkbox" class="toggle toggle-primary" bind:checked={enabled} />
				Scrape on the schedule
			</label>
		</div>
	</div>

	<div class="card bg-base-100">
		<div class="card-body gap-3">
			<div class="flex items-center justify-between">
				<h2 class="card-title">Fields</h2>
				<button type="button" class="btn btn-sm" onclick={addField}>Add field</button>
			</div>
			<p class="text-sm text-base-content/60">
				Each field is read from inside the item. Leave the selector empty to use the item itself.
				The first <code>text</code> field is the item's title and the first <code>href</code> field its
				link.
			</p>
			<div class="overflow-x-auto">
				<table class="table table-sm">
					<thead>
						<tr><th>Name</th><th>Selector (inside the item)</th><th>Read</th><th></th></tr>
					</thead>
					<tbody>
						{#each fields as field, i (i)}
							<tr>
								<td>
									<input class="input w-36 font-mono input-sm" bind:value={field.name} required />
								</td>
								<td>
									<input
										class="input w-full font-mono input-sm"
										bind:value={field.selector}
										placeholder="(item)"
									/>
								</td>
								<td>
									<input
										class="input w-32 font-mono input-sm"
										list="attrs"
										bind:value={field.attr}
										required
									/>
								</td>
								<td>
									<button
										type="button"
										class="btn btn-ghost btn-sm"
										disabled={fields.length === 1}
										onclick={() => removeField(i)}
										aria-label="Remove field"
									>
										✕
									</button>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
				<datalist id="attrs">
					<option value="text"></option>
					<option value="href"></option>
					<option value="src"></option>
					<option value="html"></option>
					<option value="title"></option>
					<option value="datetime"></option>
					<option value="alt"></option>
				</datalist>
			</div>
		</div>
	</div>

	<div class="card bg-base-100">
		<div class="card-body grid gap-4 md:grid-cols-2">
			<h2 class="card-title md:col-span-2">Filters</h2>
			<label class="form-control">
				<span class="label mb-1 text-sm">Include keywords (one per line; keep items with any)</span>
				<textarea class="textarea w-full" rows="3" bind:value={include}></textarea>
			</label>
			<label class="form-control">
				<span class="label mb-1 text-sm">Exclude keywords (one per line; drop items with any)</span>
				<textarea class="textarea w-full" rows="3" bind:value={exclude}></textarea>
			</label>
			<label class="form-control">
				<span class="label mb-1 text-sm">Match keywords against</span>
				<select class="select w-full" bind:value={keywordField}>
					<option value="*">All fields</option>
					{#each fieldNames as n (n)}<option value={n}>{n}</option>{/each}
				</select>
			</label>
			<div class="grid grid-cols-2 gap-4">
				<label class="form-control">
					<span class="label mb-1 text-sm">Drop duplicates by</span>
					<select class="select w-full" bind:value={dedupeField}>
						<option value="">Off</option>
						<option value="*">Whole item</option>
						{#each fieldNames as n (n)}<option value={n}>{n}</option>{/each}
					</select>
				</label>
				<label class="form-control">
					<span class="label mb-1 text-sm">Max items</span>
					<input
						class="input w-full"
						type="number"
						min="1"
						max="1000"
						placeholder="No limit"
						bind:value={maxItems}
					/>
				</label>
			</div>
			<div class="md:col-span-2">
				<label class="label cursor-pointer gap-3">
					<input type="checkbox" class="checkbox checkbox-sm" bind:checked={regexOn} />
					Regex filter
				</label>
				{#if regexOn}
					<div class="mt-2 flex flex-wrap items-end gap-3">
						<label class="form-control">
							<span class="label mb-1 text-sm">Field</span>
							<select class="select select-sm" bind:value={regex.field}>
								<option value="*">All fields</option>
								{#each fieldNames as n (n)}<option value={n}>{n}</option>{/each}
							</select>
						</label>
						<label class="form-control flex-1">
							<span class="label mb-1 text-sm">Pattern</span>
							<input
								class="input w-full font-mono input-sm"
								bind:value={regex.pattern}
								placeholder="^\d+ points"
							/>
						</label>
						<label class="form-control w-20">
							<span class="label mb-1 text-sm">Flags</span>
							<input
								class="input w-full font-mono input-sm"
								bind:value={regex.flags}
								placeholder="i"
							/>
						</label>
						<label class="form-control">
							<span class="label mb-1 text-sm">Mode</span>
							<select class="select select-sm" bind:value={regex.invert}>
								<option value={false}>Keep matches</option>
								<option value={true}>Drop matches</option>
							</select>
						</label>
					</div>
				{/if}
			</div>
		</div>
	</div>

	{#if form?.error}
		<div role="alert" class="alert alert-soft alert-error">{form.error}</div>
	{:else if form?.message}
		<div role="alert" class="alert alert-soft alert-success">{form.message}</div>
	{/if}

	<div class="flex flex-wrap gap-2">
		<button class="btn" formaction="?/test" disabled={!!pending}>
			{#if pending === 'test'}<span class="loading loading-sm loading-spinner"></span> Testing…{:else}Test
				scrape{/if}
		</button>
		<button class="btn btn-primary" disabled={!!pending}>
			{#if pending === 'save'}<span class="loading loading-sm loading-spinner"></span>{/if}
			Save
		</button>
	</div>

	{#if form?.test}
		<TestPanel result={form.test} {fieldNames} />
	{/if}
</form>
