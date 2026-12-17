<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '#lib/components/Icon.svelte';
	import PileCard from '#lib/components/PileCard.svelte';
	import { PILE_METHODS, PILE_STATUSES } from '#lib/piles.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const canManage = $derived(data.user?.role !== 'volunteer');
	let showNew = $state(false);
</script>

<div class="page">
	<div class="page-head">
		<div>
			<h1>Piles</h1>
			<p>Each pile from the day it starts taking scraps to the day it is finished compost.</p>
		</div>
		{#if canManage}
			<button class="btn primary" onclick={() => (showNew = !showNew)} aria-expanded={showNew}>
				<Icon name="plus" /> Start a pile
			</button>
		{/if}
	</div>

	{#if canManage && (showNew || form?.message)}
		<form id="new" class="card new" method="POST" action="?/create" use:enhance>
			<h2>Start a pile</h2>
			<p class="small muted">New drop-offs go into the newest pile that is still building.</p>
			{#if form?.message}<div class="notice bad">{form.message}</div>{/if}
			<div class="form-grid">
				<label class="field">
					<span>Code</span><input name="code" value={data.next.code} required maxlength="40" />
				</label>
				<label class="field">
					<span>Method</span>
					<select name="method">
						{#each PILE_METHODS as m (m.value)}<option value={m.value}>{m.label}</option>{/each}
					</select>
				</label>
				<label class="field"><span>Location</span><input name="location" placeholder="Bay 2" maxlength="120" /></label>
				<label class="field"><span>Started on</span><input name="builtOn" type="date" value={data.today} /></label>
				<label class="field">
					<span>Active days</span><input name="activeDays" type="number" min="1" value={data.next.activeDays} /><small>
						Hot phase after it closes
					</small>
				</label>
				<label class="field">
					<span>Curing days</span><input name="cureDays" type="number" min="1" value={data.next.cureDays} />
				</label>
			</div>
			<label class="field"><span>Notes</span><textarea name="notes" rows="2"></textarea></label>
			<div class="form-actions">
				<button type="button" class="btn ghost" onclick={() => (showNew = false)}>Cancel</button>
				<button class="btn primary">Start pile</button>
			</div>
		</form>
	{/if}

	<nav class="filters" aria-label="Filter by status">
		<a href="/piles" class:on={data.status === 'open'}>In progress</a>
		{#each PILE_STATUSES as s (s.value)}
			<a href="/piles?status={s.value}" class:on={data.status === s.value}>{s.label}</a>
		{/each}
		<a href="/piles?status=all" class:on={data.status === 'all'}>All</a>
	</nav>

	{#if data.piles.length === 0}
		<div class="card empty">No piles here yet.</div>
	{:else}
		<div class="grid cols-3">
			{#each data.piles as pile (pile.id)}
				<PileCard {pile} today={data.today} system={data.site!.unitSystem} />
			{/each}
		</div>
	{/if}
</div>

<style>
	.new {
		display: flex;
		flex-direction: column;
		gap: 14px;
		margin-bottom: 20px;
	}
	.filters {
		display: flex;
		gap: 6px;
		margin-bottom: 16px;
		flex-wrap: wrap;
	}
	.filters a {
		padding: 6px 14px;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		color: var(--ink-2);
		text-decoration: none;
		font-weight: 600;
		font-size: 0.875rem;
	}
	.filters a.on {
		background: var(--ink);
		border-color: var(--ink);
		color: var(--surface);
	}
</style>
