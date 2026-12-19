<script lang="ts">
	import type { FieldDef, ItemData } from '#lib/types.ts';

	let {
		data,
		fields,
		pageName,
		when
	}: { data: ItemData; fields: FieldDef[]; pageName?: string; when?: string } = $props();

	const titleField = $derived(fields.find((f) => f.attr === 'text' && data[f.name]) ?? fields[0]);
	const linkField = $derived(fields.find((f) => f.attr === 'href' && data[f.name]));
	const imageField = $derived(fields.find((f) => f.attr === 'src' && data[f.name]));
	const rest = $derived(
		fields.filter((f) => f !== titleField && f !== linkField && f !== imageField && data[f.name])
	);
	const title = $derived((titleField && data[titleField.name]) || '(untitled)');
	const href = $derived(linkField ? data[linkField.name] : undefined);
	const safeHref = $derived(href && /^https?:\/\//i.test(href) ? href : undefined);
</script>

<div class="flex gap-3 px-4 py-3">
	{#if imageField && /^https?:\/\//i.test(data[imageField.name])}
		<img
			src={data[imageField.name]}
			alt=""
			loading="lazy"
			referrerpolicy="no-referrer"
			class="size-12 shrink-0 rounded object-cover"
		/>
	{/if}
	<div class="min-w-0 flex-1">
		<div class="flex flex-wrap items-baseline gap-2">
			{#if pageName}<span class="badge badge-soft badge-sm badge-primary">{pageName}</span>{/if}
			{#if safeHref}
				<a
					href={safeHref}
					target="_blank"
					rel="noopener noreferrer nofollow"
					class="link font-medium link-hover"
				>
					{title}
				</a>
			{:else}
				<span class="font-medium">{title}</span>
			{/if}
		</div>
		{#if rest.length}
			<div class="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-base-content/70">
				{#each rest as f (f.name)}
					<span class="max-w-full truncate">
						<span class="text-base-content/50">{f.name}:</span>
						{data[f.name]}
					</span>
				{/each}
			</div>
		{/if}
	</div>
	{#if when}<div class="shrink-0 text-xs text-base-content/50">{when}</div>{/if}
</div>
