<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
</script>

<div class="mx-auto mt-16 max-w-sm">
	<form
		method="POST"
		action="?/login"
		class="card bg-base-100 shadow"
		use:enhance={() => {
			busy = true;
			return async ({ update }) => {
				await update();
				busy = false;
			};
		}}
	>
		<div class="card-body gap-4">
			<h1 class="card-title">Log in</h1>
			<p class="text-sm text-base-content/70">Pages and Settings need the admin password.</p>
			<input type="hidden" name="next" value={data.next} />
			<label class="floating-label">
				<span>Password</span>
				<input
					class="input w-full"
					type="password"
					name="password"
					placeholder="Password"
					autocomplete="current-password"
					required
				/>
			</label>
			{#if form?.error}
				<div role="alert" class="alert alert-soft alert-error">{form.error}</div>
			{/if}
			<button class="btn btn-primary" disabled={busy}>
				{#if busy}<span class="loading loading-sm loading-spinner"></span>{/if}
				Log in
			</button>
		</div>
	</form>
</div>
