<script lang="ts">
	import PageEditor from '#lib/components/PageEditor.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<h1 class="mb-4 text-2xl font-semibold">Add page</h1>
<PageEditor {form} />
