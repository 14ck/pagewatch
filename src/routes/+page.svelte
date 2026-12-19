<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import ItemRow from '#lib/components/ItemRow.svelte';
	import { relative } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let search = $state('');
	let selected = $state<number[]>([]);

	const byId = $derived(new Map(data.pages.map((p) => [p.id, p])));
	const busy = $derived(data.runningAll || data.pages.some((p) => p.running));
	const items = $derived.by(() => {
		const q = search.trim().toLowerCase();
		return data.items.filter(
			(i) =>
				(!selected.length || selected.includes(i.pageId)) &&
				(!q || Object.values(i.data).some((v) => v.toLowerCase().includes(q)))
		);
	});

	const toggle = (id: number) =>
		(selected = selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);

	// While anything is scraping, refresh every few seconds.
	$effect(() => {
		if (!busy) return;
		const t = setInterval(() => invalidateAll(), 3000);
		return () => clearInterval(t);
	});
</script>

<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
	<div>
		<h1 class="text-2xl font-semibold">Data-set</h1>
		<p class="text-sm text-base-content/60">
			{data.items.length} items from {data.pages.length} pages
			{#if data.nextRun}· next scheduled run {relative(data.nextRun)}{/if}
		</p>
	</div>
	{#if data.admin}
		<form method="POST" action="?/runAll" use:enhance>
			<button class="btn btn-primary btn-sm" disabled={busy}>
				{#if busy}<span class="loading loading-xs loading-spinner"></span> Running…{:else}Run all
					now{/if}
			</button>
		</form>
	{/if}
</div>

{#if !data.pages.length}
	<div class="card bg-base-100">
		<div class="card-body items-center text-center">
			<p>No pages yet.</p>
			{#if data.admin}
				<a href="/pages/new" class="btn btn-primary btn-sm">Add a page</a>
			{:else}
				<a href="/login?next=/pages/new" class="btn btn-sm">Log in to add pages</a>
			{/if}
		</div>
	</div>
{:else}
	<div class="mb-4 flex flex-wrap gap-2">
		{#each data.pages as p (p.id)}
			<button
				type="button"
				class={[
					'btn gap-2 btn-sm',
					selected.includes(p.id) ? 'btn-primary' : 'border-base-300 btn-outline'
				]}
				onclick={() => toggle(p.id)}
				title={p.lastError ?? `Last run ${relative(p.lastRunAt)}`}
			>
				{#if p.running}
					<span class="loading loading-xs loading-spinner"></span>
				{:else}
					<span
						class={[
							'status',
							p.lastStatus === 'ok' && 'status-success',
							p.lastStatus === 'error' && 'status-error',
							!p.enabled && 'status-neutral'
						]}
					></span>
				{/if}
				{p.name}
				<span class="badge badge-sm">{p.itemCount}</span>
			</button>
		{/each}
		{#if selected.length}
			<button type="button" class="btn btn-ghost btn-sm" onclick={() => (selected = [])}>
				Clear
			</button>
		{/if}
	</div>

	{#each data.pages.filter((p) => p.lastStatus === 'error' && (!selected.length || selected.includes(p.id))) as p (p.id)}
		<div role="alert" class="alert-sm mb-2 alert alert-soft alert-error">
			<span><b>{p.name}</b>: {p.lastError}</span>
		</div>
	{/each}

	<input class="input mb-4 w-full" type="search" placeholder="Search items…" bind:value={search} />

	<div class="card bg-base-100">
		{#if items.length}
			<ul class="divide-y divide-base-300">
				{#each items as item (item.id)}
					{@const p = byId.get(item.pageId)}
					<li>
						<ItemRow
							data={item.data}
							fields={p?.fields ?? []}
							pageName={p?.name}
							when={relative(item.scrapedAt)}
						/>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="p-6 text-center text-base-content/60">No items match.</p>
		{/if}
	</div>
{/if}
