<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import PageEditor from '#lib/components/PageEditor.svelte';
	import { dateTime, duration } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	$effect(() => {
		if (!data.running) return;
		const t = setInterval(() => invalidateAll(), 3000);
		return () => clearInterval(t);
	});
</script>

<div class="mb-4 flex flex-wrap items-center justify-between gap-2">
	<div>
		<a href="/pages" class="link text-sm link-hover">← Pages</a>
		<h1 class="text-2xl font-semibold">{data.page.name}</h1>
	</div>
	<div class="flex gap-2">
		<form method="POST" action="?/run" use:enhance>
			<button class="btn btn-sm" disabled={data.running}>
				{#if data.running}<span class="loading loading-xs loading-spinner"></span> Running…{:else}Run
					now{/if}
			</button>
		</form>
		<form
			method="POST"
			action="?/delete"
			use:enhance={({ cancel }) => {
				if (!confirm(`Delete "${data.page.name}" and its items?`)) cancel();
			}}
		>
			<button class="btn btn-soft btn-error btn-sm">Delete</button>
		</form>
	</div>
</div>

{#if data.saved && !form}
	<div role="alert" class="mb-4 alert alert-soft alert-success">
		Page added. The first run has started.
	</div>
{/if}

{#key data.page.id}
	<PageEditor page={data.page} form={form as never} />
{/key}

<div class="card mt-6 bg-base-100">
	<div class="card-body">
		<h2 class="card-title">Run history</h2>
		{#if data.runs.length}
			<div class="overflow-x-auto">
				<table class="table table-sm">
					<thead>
						<tr>
							<th>Started</th><th>Trigger</th><th>Status</th><th>Matched</th><th>Kept</th><th>
								Took
							</th><th>Error</th>
						</tr>
					</thead>
					<tbody>
						{#each data.runs as r (r.id)}
							<tr>
								<td class="whitespace-nowrap">{dateTime(r.startedAt)}</td>
								<td>{r.trigger}</td>
								<td>
									<span
										class={[
											'badge badge-sm',
											r.status === 'ok' && 'badge-success',
											r.status === 'error' && 'badge-error',
											r.status === 'running' && 'badge-info'
										]}
									>
										{r.status}
									</span>
								</td>
								<td>{r.matched}</td>
								<td>{r.kept}</td>
								<td>
									{r.finishedAt ? duration(+new Date(r.finishedAt) - +new Date(r.startedAt)) : '—'}
								</td>
								<td class="max-w-xs truncate text-error" title={r.error}>{r.error ?? ''}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="text-sm text-base-content/60">No runs yet.</p>
		{/if}
	</div>
</div>
