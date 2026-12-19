<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { relative } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	$effect(() => {
		if (!data.pages.some((p) => p.running)) return;
		const t = setInterval(() => invalidateAll(), 3000);
		return () => clearInterval(t);
	});
</script>

<div class="mb-4 flex items-center justify-between">
	<h1 class="text-2xl font-semibold">Pages</h1>
	<a href="/pages/new" class="btn btn-primary btn-sm">Add page</a>
</div>

<div class="card overflow-x-auto bg-base-100">
	{#if data.pages.length}
		<table class="table">
			<thead>
				<tr>
					<th class="w-0"></th>
					<th>Page</th>
					<th>Last run</th>
					<th class="text-right">Items</th>
					<th class="w-0">On</th>
					<th class="w-0"></th>
				</tr>
			</thead>
			<tbody>
				{#each data.pages as p, i (p.id)}
					<tr>
						<td>
							<div class="flex flex-col">
								<form method="POST" action="?/up" use:enhance>
									<input type="hidden" name="id" value={p.id} />
									<button class="btn btn-ghost btn-xs" disabled={i === 0} aria-label="Move up">
										▲
									</button>
								</form>
								<form method="POST" action="?/down" use:enhance>
									<input type="hidden" name="id" value={p.id} />
									<button
										class="btn btn-ghost btn-xs"
										disabled={i === data.pages.length - 1}
										aria-label="Move down"
									>
										▼
									</button>
								</form>
							</div>
						</td>
						<td class="max-w-sm">
							<a href="/pages/{p.id}" class="link font-medium link-hover">{p.name}</a>
							<div class="truncate text-xs text-base-content/60">{p.url}</div>
						</td>
						<td>
							{#if p.running}
								<span class="badge badge-sm badge-info">
									<span class="loading loading-xs loading-spinner"></span> running
								</span>
							{:else if p.lastStatus === 'error'}
								<span class="badge badge-sm badge-error" title={p.lastError}>error</span>
							{:else if p.lastStatus === 'ok'}
								<span class="badge badge-sm badge-success">ok</span>
							{/if}
							<span class="text-sm text-base-content/70">{relative(p.lastRunAt)}</span>
						</td>
						<td class="text-right">{p.itemCount}</td>
						<td>
							<form method="POST" action="?/toggle" use:enhance>
								<input type="hidden" name="id" value={p.id} />
								<input type="hidden" name="enabled" value={String(!p.enabled)} />
								<input
									type="checkbox"
									class="toggle toggle-primary toggle-sm"
									checked={p.enabled}
									onchange={(e) => e.currentTarget.form?.requestSubmit()}
									aria-label="Enabled"
								/>
							</form>
						</td>
						<td>
							<div class="flex gap-1">
								<form method="POST" action="?/run" use:enhance>
									<input type="hidden" name="id" value={p.id} />
									<button class="btn btn-xs" disabled={p.running}>Run now</button>
								</form>
								<a href="/pages/{p.id}" class="btn btn-xs">Edit</a>
								<form
									method="POST"
									action="?/delete"
									use:enhance={({ cancel }) => {
										if (!confirm(`Delete "${p.name}" and its items?`)) cancel();
									}}
								>
									<input type="hidden" name="id" value={p.id} />
									<button class="btn btn-soft btn-error btn-xs">Delete</button>
								</form>
							</div>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{:else}
		<div class="card-body items-center text-center">
			<p>No pages yet. A page is a URL plus the selector that picks out its items.</p>
			<a href="/pages/new" class="btn btn-primary btn-sm">Add your first page</a>
		</div>
	{/if}
</div>
