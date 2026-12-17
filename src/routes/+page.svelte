<script lang="ts">
	import { onMount } from 'svelte';
	import ColumnChart from '#lib/components/ColumnChart.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PileCard from '#lib/components/PileCard.svelte';
	import StatTile from '#lib/components/StatTile.svelte';
	import { formatDate } from '#lib/dates.ts';
	import { formatMass, formatNumber, weightUnit, weightValue } from '#lib/units.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const system = $derived(data.site!.unitSystem);
	let todayKg = $state(0);
	let todayCount = $state(0);
	$effect.pre(() => {
		todayKg = data.todayTotal.totalKg;
		todayCount = data.todayTotal.count;
	});

	onMount(() => {
		const source = new EventSource('/api/stream');
		source.addEventListener('total', (e) => {
			const t = JSON.parse((e as MessageEvent).data) as { totalKg: number; count: number };
			todayKg = t.totalKg;
			todayCount = t.count;
		});
		return () => source.close();
	});

	const unit = $derived(weightUnit(system));
	const weekly = $derived(
		data.weekly.map((w, i) => ({
			label: formatDate(w.weekStart, { year: undefined }),
			value: Math.round(weightValue(w.foodKg, system)),
			detail: i === data.weekly.length - 1 ? 'This week so far' : `Week of ${formatDate(w.weekStart)}`
		}))
	);
</script>

<div class="page">
	<div class="page-head">
		<div>
			<h1>{data.site!.name}</h1>
			<p>{formatDate(data.today, { weekday: 'long' })}</p>
		</div>
		<a class="btn primary" href="/dropoff"><Icon name="bucket" /> Log a drop-off</a>
	</div>

	<div class="grid cols-4">
		<StatTile
			label="Today"
			value={formatNumber(weightValue(todayKg, system), 0)}
			{unit}
			note="{todayCount} drop-off{todayCount === 1 ? '' : 's'}"
			live
		/>
		<StatTile
			label="This week"
			value={formatNumber(weightValue(data.periods.weekKg, system), 0)}
			{unit}
			note="since Monday"
		/>
		<StatTile label="This month" value={formatNumber(weightValue(data.periods.monthKg, system), 0)} {unit} />
		<StatTile
			label="Diverted this year"
			value={formatMass(data.periods.yearFoodKg, system)}
			note="food scraps · {formatNumber(data.periods.yearCount)} drop-offs"
		/>
	</div>

	<div class="grid main-grid">
		<section class="card">
			<header class="spread">
				<h2>Food scraps per week</h2>
				<span class="small muted">last 26 weeks · {unit}</span>
			</header>
			<ColumnChart data={weekly} {unit} title="Food scraps per week, last 26 weeks" />
		</section>

		<section class="card alerts">
			<h2>Needs attention</h2>
			{#if data.alerts.length === 0}
				<div class="notice ok">
					<Icon name="check" />
					<div><strong>All caught up</strong><span class="small">Temperatures and turns are current.</span></div>
				</div>
			{:else}
				<ul>
					{#each data.alerts as alert (alert.title)}
						<li>
							<a class="notice {alert.tone}" href={alert.href}>
								<Icon name={alert.tone === 'warn' ? 'alert' : 'info'} />
								<div><strong>{alert.title}</strong><span class="small">{alert.text}</span></div>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>

	<section class="piles">
		<div class="spread">
			<h2>Piles in progress</h2>
			<a href="/piles" class="small">All piles →</a>
		</div>
		{#if data.piles.length === 0}
			<div class="card empty">
				<p>No piles yet. Start one so drop-offs have somewhere to go.</p>
				<a class="btn" href="/piles#new">Start a pile</a>
			</div>
		{:else}
			<div class="grid cols-3">
				{#each data.piles as pile (pile.id)}
					<PileCard {pile} today={data.today} {system} />
				{/each}
			</div>
		{/if}
	</section>
</div>

<style>
	.main-grid {
		grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr);
		margin-top: 16px;
	}
	@media (max-width: 900px) {
		.main-grid {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.alerts ul {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.alerts a {
		color: inherit;
		text-decoration: none;
	}
	.notice div {
		display: flex;
		flex-direction: column;
	}
	.piles {
		margin-top: 28px;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12px;
	}
</style>
