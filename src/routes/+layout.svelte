<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	const links = [
		{ href: '/', label: 'Data-set' },
		{ href: '/pages', label: 'Pages' },
		{ href: '/settings', label: 'Settings' }
	];
	const active = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Pagewatch</title>
</svelte:head>

<div class="min-h-screen bg-base-200">
	<header class="navbar border-b border-base-300 bg-base-100 px-4">
		<div class="flex-1">
			<a href="/" class="flex items-center gap-2 text-lg font-semibold">
				<img src={favicon} alt="" class="size-6" />
				Pagewatch
			</a>
		</div>
		<nav class="flex items-center gap-1">
			{#each links as l (l.href)}
				<a href={l.href} class={['btn btn-ghost btn-sm', active(l.href) && 'btn-active']}>
					{l.label}
				</a>
			{/each}
			{#if data.admin}
				<form method="POST" action="/login?/logout">
					<button class="btn btn-ghost btn-sm">Log out</button>
				</form>
			{:else}
				<a href="/login" class="btn btn-primary btn-sm">Log in</a>
			{/if}
		</nav>
	</header>
	<main class="mx-auto max-w-6xl p-4 md:p-6">
		{@render children()}
	</main>
</div>
