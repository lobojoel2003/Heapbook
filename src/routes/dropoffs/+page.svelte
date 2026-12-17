<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { formatDateTime } from '#lib/dates.ts';
	import { formatNumber, formatVolume, formatWeight } from '#lib/units.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const site = $derived(data.site!);
	const system = $derived(site.unitSystem);
	const pages = $derived(Math.max(1, Math.ceil(data.summary.count / data.pageSize)));
	const SOURCE: Record<string, string> = {
		resident: 'Resident',
		business: 'Business',
		school: 'School',
		institution: 'Institution',
		hauler: 'Hauler',
		event: 'Event',
		other: 'Other'
	};
</script>

<div class="page">
	<div class="page-head">
		<div>
			<h1>Drop-off log</h1>
			<p>{formatNumber(data.summary.count)} drop-offs · {formatWeight(data.summary.totalKg, system)} in this range</p>
		</div>
		<a class="btn" href="/dropoffs/export.csv?from={data.from}&to={data.to}" download><Icon name="download" /> CSV</a>
	</div>

	<form class="card filters" method="GET">
		<label class="field"><span>From</span><input type="date" name="from" value={data.from} /></label>
		<label class="field"><span>To</span><input type="date" name="to" value={data.to} /></label>
		<button class="btn">Show</button>
	</form>

	<div class="card flush">
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th>When</th>
						<th>Material</th>
						<th>How</th>
						<th class="r">Volume</th>
						<th class="r">Weight</th>
						<th>Source</th>
						<th>Pile</th>
						<th>By</th>
					</tr>
				</thead>
				<tbody>
					{#each data.rows as r (r.id)}
						<tr class:voided={!!r.voidedAt}>
							<td class="num">{formatDateTime(r.receivedAt, site.timezone)}</td>
							<td>
								<span class="mat">
									<span class="swatch" style:background="var(--series-{r.colorSlot})"></span>{r.materialName}
								</span>
							</td>
							<td>
								{r.method === 'container'
									? `${formatNumber(r.containerCount ?? 1, 2)} × ${r.containerName}`
									: r.method === 'scale'
										? 'Scale'
										: 'Typed'}
							</td>
							<td class="r">{r.volumeL ? formatVolume(r.volumeL, system) : ''}</td>
							<td class="r">{r.estimated ? '≈ ' : ''}{formatWeight(r.weightKg, system)}</td>
							<td>
								{SOURCE[r.source]}{r.contamination !== 'none'
									? ` · ${r.contamination === 'low' ? 'some' : 'heavy'} contamination`
									: ''}
							</td>
							<td>{r.pileCode ?? ''}</td>
							<td>{r.recordedBy ?? ''}{r.voidedAt ? ' · void' : ''}</td>
						</tr>
					{:else}
						<tr><td colspan="8" class="empty">No drop-offs in this range.</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>

	{#if pages > 1}
		<nav class="pager row" aria-label="Pages">
			{#if data.page > 1}<a class="btn small" href="?from={data.from}&to={data.to}&page={data.page - 1}">
					← Newer
				</a>{/if}
			<span class="small muted">Page {data.page} of {pages}</span>
			{#if data.page < pages}<a class="btn small" href="?from={data.from}&to={data.to}&page={data.page + 1}">
					Older →
				</a>{/if}
		</nav>
	{/if}
</div>

<style>
	.filters {
		display: flex;
		gap: 12px;
		align-items: end;
		flex-wrap: wrap;
		margin-bottom: 16px;
	}
	.filters .field {
		width: 180px;
	}
	.mat {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		white-space: nowrap;
	}
	.pager {
		justify-content: center;
		margin-top: 16px;
	}
</style>
