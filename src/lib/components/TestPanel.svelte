<script lang="ts">
	import { duration } from '#lib/format.ts';
	import type { ItemData, TestResult } from '#lib/types.ts';

	let { result, fieldNames }: { result: TestResult; fieldNames: string[] } = $props();

	type Tab = 'kept' | 'dropped' | 'raw' | 'screenshot';
	let tab = $state<Tab>('kept');

	const rows = $derived.by((): { data: ItemData; reason?: string }[] => {
		if (tab === 'kept') return result.kept.map((data) => ({ data }));
		if (tab === 'dropped') return result.dropped;
		if (tab === 'raw') return result.raw.map((data) => ({ data }));
		return [];
	});
	const columns = $derived(fieldNames.length ? fieldNames : Object.keys(result.raw[0] ?? {}));
</script>

<div class="card bg-base-100">
	<div class="card-body gap-3">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 class="card-title">Test result</h2>
			<span class="text-sm text-base-content/60">took {duration(result.ms)} · not saved</span>
		</div>

		{#if !result.ok}
			<div role="alert" class="alert alert-soft alert-error">{result.error}</div>
		{:else}
			<div class="stats stats-horizontal bg-base-200">
				<div class="stat py-2">
					<div class="stat-title">Matched</div>
					<div class="stat-value text-2xl">{result.matched}</div>
					<div class="stat-desc">elements for the item selector</div>
				</div>
				<div class="stat py-2">
					<div class="stat-title">Parsed</div>
					<div class="stat-value text-2xl">{result.raw.length}</div>
					<div class="stat-desc">with at least one value</div>
				</div>
				<div class="stat py-2">
					<div class="stat-title">Kept</div>
					<div class="stat-value text-2xl text-success">{result.kept.length}</div>
					<div class="stat-desc">{result.dropped.length} dropped by filters</div>
				</div>
			</div>
			{#if result.matched === 0}
				<div role="alert" class="alert alert-soft alert-warning">
					Nothing matched the item selector. Check the screenshot, or add a "wait for" selector if
					the page renders its content late.
				</div>
			{/if}
		{/if}

		<div role="tablist" class="tabs-border tabs">
			<button
				role="tab"
				type="button"
				class={['tab', tab === 'kept' && 'tab-active']}
				onclick={() => (tab = 'kept')}
			>
				Kept ({result.kept.length})
			</button>
			<button
				role="tab"
				type="button"
				class={['tab', tab === 'dropped' && 'tab-active']}
				onclick={() => (tab = 'dropped')}
			>
				Dropped ({result.dropped.length})
			</button>
			<button
				role="tab"
				type="button"
				class={['tab', tab === 'raw' && 'tab-active']}
				onclick={() => (tab = 'raw')}
			>
				Raw ({result.raw.length})
			</button>
			{#if result.screenshot}
				<button
					role="tab"
					type="button"
					class={['tab', tab === 'screenshot' && 'tab-active']}
					onclick={() => (tab = 'screenshot')}
				>
					Screenshot
				</button>
			{/if}
		</div>

		{#if tab === 'screenshot' && result.screenshot}
			<img
				src={result.screenshot}
				alt="What the scraper saw"
				class="rounded border border-base-300"
			/>
		{:else if rows.length}
			<div class="max-h-[32rem] overflow-auto">
				<table class="table-pin-rows table table-xs">
					<thead>
						<tr>
							<th>#</th>
							{#each columns as c (c)}<th>{c}</th>{/each}
							{#if tab === 'dropped'}<th>Reason</th>{/if}
						</tr>
					</thead>
					<tbody>
						{#each rows as row, i (i)}
							<tr>
								<td class="text-base-content/50">{i + 1}</td>
								{#each columns as c (c)}
									<td class="max-w-xs truncate" title={row.data[c]}>{row.data[c]}</td>
								{/each}
								{#if tab === 'dropped'}<td class="text-warning">{row.reason}</td>{/if}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="text-sm text-base-content/60">Nothing here.</p>
		{/if}
	</div>
</div>
