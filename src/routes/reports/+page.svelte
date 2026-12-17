<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { formatDate } from '#lib/dates.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let period = $state(0);
	let from = $state('');
	let to = $state('');
	$effect.pre(() => {
		from = data.periods[period].from;
		to = data.periods[period].to;
	});
</script>

<div class="page">
	<div class="page-head">
		<div>
			<h1>Reports</h1>
			<p>Pick a period, then a report. Each one prints, saves as PDF and downloads as CSV.</p>
		</div>
	</div>

	<section class="card period">
		<h2>Period</h2>
		<div class="row">
			{#each data.periods as p, i (p.label)}
				<button class="btn small" class:primary={period === i} onclick={() => (period = i)}>{p.label}</button>
			{/each}
		</div>
		<div class="row">
			<label class="field"><span>From</span><input type="date" bind:value={from} /></label>
			<label class="field"><span>To</span><input type="date" bind:value={to} /></label>
		</div>
	</section>

	{#each [['funder', 'For funders'], ['state', 'For the state']] as [kind, heading] (kind)}
		<section class="group">
			<h2>{heading}</h2>
			{#if kind === 'state' && data.rule}
				<p class="small muted">{data.site?.name} is in {data.rule.state}: {data.rule.agency}, {data.rule.citation}.</p>
			{/if}
			<div class="grid cols-2">
				{#each data.templates.filter((t) => t.kind === kind) as t (t.id)}
					<a class="card template" href="/reports/{t.id}?from={from}&to={to}">
						<Icon name="report" size={26} />
						<div>
							<h3>{t.name}</h3>
							<p class="small muted">{t.description}</p>
						</div>
					</a>
				{/each}
			</div>
		</section>
	{/each}

	{#if data.runs.length}
		<section class="card flush">
			<header class="list-head"><h2>Saved reports</h2></header>
			<div class="table-wrap">
				<table>
					<thead><tr><th>Report</th><th>Period</th><th>Saved</th><th>By</th></tr></thead>
					<tbody>
						{#each data.runs as r (r.id)}
							<tr>
								<td><a href="/reports/saved/{r.id}">{r.title}</a></td>
								<td>{formatDate(r.periodStart)} – {formatDate(r.periodEnd)}</td>
								<td>{new Date(r.generatedAt).toLocaleDateString('en-US', { dateStyle: 'medium' })}</td>
								<td>{r.generatedBy ?? ''}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	{/if}
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.page-head {
		margin-bottom: 0;
	}
	.period {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.period .field {
		width: 180px;
	}
	.group {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.template {
		display: flex;
		gap: 14px;
		align-items: flex-start;
		color: var(--moss-strong);
		text-decoration: none;
		transition: transform 120ms ease;
	}
	.template:hover {
		transform: translateY(-2px);
		border-color: var(--line-strong);
	}
	.template h3 {
		color: var(--ink);
		margin-bottom: 4px;
	}
	.list-head {
		padding: 16px 18px 8px;
	}
</style>
