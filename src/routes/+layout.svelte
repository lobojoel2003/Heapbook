<script lang="ts">
	import '@fontsource-variable/fraunces';
	import '@fontsource-variable/inter';
	import '../app.css';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Icon, { type IconName } from '#lib/components/Icon.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const rank = { volunteer: 1, coordinator: 2, admin: 3 } as const;
	const can = (role: keyof typeof rank) => !!data.user && rank[data.user.role] >= rank[role];

	const nav = $derived(
		(
			[
				{ href: '/dropoff', label: 'Drop-off', icon: 'bucket', show: true, tab: true },
				{ href: '/', label: 'Dashboard', icon: 'home', show: true, tab: true },
				{ href: '/piles', label: 'Piles', icon: 'pile', show: true, tab: true },
				{ href: '/batches', label: 'Batches', icon: 'batch', show: true, tab: false },
				{ href: '/dropoffs', label: 'Log', icon: 'list', show: true, tab: false },
				{ href: '/records', label: 'Records', icon: 'clipboard', show: can('coordinator'), tab: false },
				{ href: '/reports', label: 'Reports', icon: 'report', show: can('coordinator'), tab: true },
				{ href: '/settings', label: 'Settings', icon: 'gear', show: true, tab: true }
			] satisfies { href: string; label: string; icon: IconName; show: boolean; tab: boolean }[]
		).filter((n) => n.show)
	);

	const isActive = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);

	const bare = $derived(!data.user);
</script>

<svelte:head>
	<title>{page.data.title ? `${page.data.title} · Heapbook` : 'Heapbook'}</title>
</svelte:head>

{#if data.user && !bare}
	<header class="topbar no-print">
		<div class="inner">
			<a href="/" class="brand" aria-label="Heapbook home"><Logo size={30} /></a>
			<nav class="desktop" aria-label="Main">
				{#each nav as item (item.href)}
					<a
						href={item.href}
						class:active={isActive(item.href)}
						aria-current={isActive(item.href) ? 'page' : undefined}
					>
						{item.label}
					</a>
				{/each}
			</nav>
			<div class="tools">
				{#if data.sites.length > 1}
					<form method="POST" action="/site" use:enhance class="site-switch">
						<label class="visually-hidden" for="site-switch">Site</label>
						<select id="site-switch" name="siteId" onchange={(e) => e.currentTarget.form?.requestSubmit()}>
							{#each data.sites as s (s.id)}
								<option value={s.id} selected={s.id === data.site?.id}>{s.name}</option>
							{/each}
						</select>
					</form>
				{:else if data.site}
					<span class="site-name">{data.site.name}</span>
				{/if}
				<form
					method="POST"
					action="/logout"
					onsubmit={() => navigator.serviceWorker?.controller?.postMessage('clear-pages')}
				>
					<button class="btn ghost small" title="Sign out {data.user.name}">
						<Icon name="logout" size={18} /><span class="visually-hidden">Sign out</span>
					</button>
				</form>
			</div>
		</div>
	</header>
{/if}

<main class:with-tabs={data.user && !bare}>
	{@render children()}
</main>

{#if data.user && !bare}
	<footer class="foot no-print">
		<span>Heapbook v{data.build.version}</span>
		<span title="Built {data.build.date}">build {data.build.number} · {data.build.sha}</span>
		<a href="https://github.com/lobojoel2003/Heapbook" rel="noopener">AGPL-3.0 source</a>
	</footer>

	<nav class="tabs no-print" aria-label="Main">
		{#each nav.filter((n) => n.tab) as item (item.href)}
			<a href={item.href} class:active={isActive(item.href)} aria-current={isActive(item.href) ? 'page' : undefined}>
				<Icon name={item.icon} size={22} />
				<span>{item.label}</span>
			</a>
		{/each}
	</nav>
{/if}

<style>
	.topbar {
		position: sticky;
		top: 0;
		z-index: 20;
		background: color-mix(in srgb, var(--paper) 88%, transparent);
		backdrop-filter: blur(10px);
		border-bottom: 1px solid var(--line);
	}
	.inner {
		max-width: 1180px;
		margin: 0 auto;
		padding: 10px 20px;
		display: flex;
		align-items: center;
		gap: 20px;
	}
	.brand {
		text-decoration: none;
		flex: none;
	}
	.desktop {
		display: flex;
		gap: 2px;
		flex: 1;
		overflow-x: auto;
	}
	.desktop a {
		padding: 8px 12px;
		border-radius: 999px;
		color: var(--ink-2);
		text-decoration: none;
		font-weight: 600;
		font-size: 0.925rem;
		white-space: nowrap;
	}
	.desktop a:hover {
		background: var(--surface-2);
		color: var(--ink);
	}
	.desktop a.active {
		background: var(--moss-wash);
		color: var(--moss-strong);
	}
	.tools {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-left: auto;
	}
	.site-switch select {
		min-height: 36px;
		padding: 4px 10px;
		border-radius: 999px;
		font-size: 0.875rem;
		font-weight: 600;
		max-width: 220px;
	}
	.site-name {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink-2);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 220px;
	}
	main {
		min-height: calc(100vh - 140px);
	}
	.foot {
		max-width: 1180px;
		margin: 0 auto;
		padding: 16px 20px 28px;
		display: flex;
		gap: 16px;
		flex-wrap: wrap;
		font-size: 0.78rem;
		color: var(--ink-3);
	}
	.foot a {
		color: inherit;
	}
	.tabs {
		display: none;
	}
	@media (max-width: 820px) {
		.desktop {
			display: none;
		}
		.site-name {
			max-width: 140px;
		}
		main.with-tabs {
			padding-bottom: calc(var(--nav-h) + env(safe-area-inset-bottom));
		}
		.foot {
			padding-bottom: calc(var(--nav-h) + 24px + env(safe-area-inset-bottom));
		}
		.tabs {
			display: grid;
			grid-auto-flow: column;
			grid-auto-columns: 1fr;
			position: fixed;
			bottom: 0;
			left: 0;
			right: 0;
			z-index: 30;
			height: calc(var(--nav-h) + env(safe-area-inset-bottom));
			padding-bottom: env(safe-area-inset-bottom);
			background: var(--surface);
			border-top: 1px solid var(--line);
		}
		.tabs a {
			display: flex;
			flex-direction: column;
			align-items: center;
			justify-content: center;
			gap: 2px;
			font-size: 0.7rem;
			font-weight: 600;
			color: var(--ink-3);
			text-decoration: none;
		}
		.tabs a.active {
			color: var(--moss-strong);
		}
	}
</style>
