<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { dateTime, relative } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const presets = [
		['Every 15 minutes', '*/15 * * * *'],
		['Every 30 minutes', '*/30 * * * *'],
		['Every hour', '0 * * * *'],
		['Every 6 hours', '0 */6 * * *'],
		['Daily at 06:00', '0 6 * * *']
	] as const;

	// Editable copy of the saved schedule; resets when the saved value changes.
	let schedule = $derived(data.schedule);
	let copied = $state(false);

	const origin = $derived(page.url.origin);

	async function copy(text: string) {
		await navigator.clipboard.writeText(text);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}
</script>

<h1 class="mb-4 text-2xl font-semibold">Settings</h1>

<div class="grid gap-6">
	<form
		method="POST"
		action="?/schedule"
		class="card bg-base-100"
		use:enhance={() =>
			async ({ update }) =>
				update({ reset: false })}
	>
		<div class="card-body gap-3">
			<h2 class="card-title">Schedule</h2>
			<p class="text-sm text-base-content/60">
				Every enabled page is scraped on this cron schedule (server time). Five fields: minute,
				hour, day of month, month, day of week.
			</p>
			<div class="flex flex-wrap gap-2">
				{#each presets as [label, expr] (expr)}
					<button
						type="button"
						class={['btn btn-xs', schedule === expr && 'btn-primary']}
						onclick={() => (schedule = expr)}
					>
						{label}
					</button>
				{/each}
			</div>
			<div class="join w-full max-w-md">
				<input
					class="input join-item w-full font-mono"
					name="schedule"
					bind:value={schedule}
					required
				/>
				<button class="btn join-item btn-primary">Save</button>
			</div>
			{#if form?.scheduleError}
				<div role="alert" class="alert alert-soft alert-error">{form.scheduleError}</div>
			{:else if form?.scheduleSaved}
				<div role="alert" class="alert alert-soft alert-success">Schedule saved.</div>
			{/if}
			<div class="text-sm">
				<span class="text-base-content/60">Next runs:</span>
				{#each data.upcoming as d, i (i)}
					<span class="ml-2 badge badge-ghost" title={relative(d)}>{dateTime(d)}</span>
				{/each}
			</div>
		</div>
	</form>

	<div class="card bg-base-100">
		<div class="card-body gap-3">
			<h2 class="card-title">API key</h2>
			<p class="text-sm text-base-content/60">
				Other services send this key as <code>Authorization: Bearer &lt;key&gt;</code> or
				<code>X-API-Key</code>. Only a hash is stored, so the key is shown once. Generating a new
				one replaces the old one.
			</p>

			{#if form?.apiKey}
				<div role="alert" class="alert flex-col items-start alert-soft alert-warning">
					<span>Copy this key now. You won't see it again.</span>
					<div class="join w-full">
						<input class="input join-item w-full font-mono" readonly value={form.apiKey} />
						<button type="button" class="btn join-item" onclick={() => copy(form!.apiKey!)}>
							{copied ? 'Copied' : 'Copy'}
						</button>
					</div>
				</div>
			{:else if data.hasApiKey}
				<p>
					<span class="badge badge-success">Active</span>
					<span class="text-sm text-base-content/60">created {dateTime(data.apiKeyCreatedAt)}</span>
				</p>
			{:else}
				<p>
					<span class="badge">No key</span>
					<span class="text-sm text-base-content/60">
						The API is closed until you generate one.
					</span>
				</p>
			{/if}

			<div class="flex gap-2">
				<form
					method="POST"
					action="?/generateKey"
					use:enhance={({ cancel }) => {
						if (
							data.hasApiKey &&
							!confirm('Replace the current key? Services using it will stop working.')
						)
							cancel();
					}}
				>
					<button class="btn btn-primary btn-sm">
						{data.hasApiKey ? 'Regenerate' : 'Generate'} key
					</button>
				</form>
				{#if data.hasApiKey}
					<form
						method="POST"
						action="?/revokeKey"
						use:enhance={({ cancel }) => {
							if (!confirm('Revoke the key? The API will be closed.')) cancel();
						}}
					>
						<button class="btn btn-soft btn-error btn-sm">Revoke</button>
					</form>
				{/if}
			</div>

			<div class="divider my-1"></div>
			<h3 class="font-semibold">Endpoints</h3>
			<div class="overflow-x-auto">
				<table class="table table-sm">
					<tbody>
						<tr>
							<td class="font-mono">GET /api/v1/data-set</td><td>
								All pages with their items. <code>?pages=1,2</code> picks pages,
								<code>?limit=N</code> gives the top N per page.
							</td>
						</tr>
						<tr><td class="font-mono">GET /api/v1/pages</td><td>Pages without items.</td></tr>
						<tr>
							<td class="font-mono">GET /api/v1/pages/:id/data-set</td><td>
								One page's items. Takes <code>?limit=N</code>.
							</td>
						</tr>
						<tr>
							<td class="font-mono">GET /api/v1/pages/:id/top</td><td>
								The first item of one page.
							</td>
						</tr>
					</tbody>
				</table>
			</div>
			<pre class="overflow-x-auto rounded bg-base-200 p-3 text-xs"><code
					>curl -H "Authorization: Bearer $PAGEWATCH_KEY" "{origin}/api/v1/data-set?limit=5"</code
				></pre>
		</div>
	</div>
</div>
