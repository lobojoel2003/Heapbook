<script lang="ts">
	import { formatDate } from '../dates.ts';
	import { methodLabel, pileSchedule, statusLabel } from '../piles.ts';
	import type { PileSummary } from '../server/piles.ts';
	import { formatTemperature, formatWeight, type UnitSystem } from '../units.ts';
	import Sparkline from './Sparkline.svelte';

	let { pile, today, system }: { pile: PileSummary; today: string; system: UnitSystem } = $props();

	const schedule = $derived(pileSchedule(pile, today));
</script>

<a class="pile card" href="/piles/{pile.id}">
	<header class="spread">
		<div>
			<h3>{pile.code}</h3>
			<p class="small muted">{methodLabel(pile.method)}{pile.location ? ` · ${pile.location}` : ''}</p>
		</div>
		<span class="badge {pile.status}">{statusLabel(pile.status)}</span>
	</header>

	<div class="body">
		<div class="days">
			{#if pile.status === 'finished'}
				<span class="big">Done</span>
				<span class="small muted">{formatDate(pile.finishedOn ?? schedule.finishOn)}</span>
			{:else if schedule.overdue}
				<span class="big">Ready?</span>
				<span class="small muted">past {formatDate(schedule.finishOn, { year: undefined })}</span>
			{:else}
				<span class="big num">{schedule.daysLeft}</span>
				<span class="small muted">days to cure</span>
			{/if}
		</div>
		<div class="temp">
			<Sparkline points={pile.recent} />
			<span class="small">
				{#if pile.lastTempC !== null}
					<strong>{formatTemperature(pile.lastTempC, system)}</strong> last
				{:else}
					<span class="muted">No readings</span>
				{/if}
			</span>
		</div>
	</div>

	<div class="progress" aria-hidden="true"><span style:width="{schedule.progress * 100}%"></span></div>

	<footer class="small muted row">
		<span>{formatWeight(pile.inputKg, system)} in</span>
		<span>·</span>
		<span>{pile.turnCount} turn{pile.turnCount === 1 ? '' : 's'}</span>
		<span>·</span>
		<span>built {formatDate(pile.builtOn, { year: undefined })}</span>
	</footer>
</a>

<style>
	.pile {
		display: flex;
		flex-direction: column;
		gap: 14px;
		color: inherit;
		text-decoration: none;
		transition:
			transform 120ms ease,
			border-color 120ms ease;
	}
	.pile:hover {
		transform: translateY(-2px);
		border-color: var(--line-strong);
	}
	.body {
		display: flex;
		justify-content: space-between;
		align-items: end;
		gap: 12px;
	}
	.days {
		display: flex;
		flex-direction: column;
	}
	.big {
		font-family: var(--font-display);
		font-size: 2.4rem;
		font-weight: 600;
		line-height: 1;
	}
	.temp {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 4px;
	}
	.progress {
		height: 6px;
		border-radius: 999px;
		background: var(--surface-2);
		overflow: hidden;
	}
	.progress span {
		display: block;
		height: 100%;
		background: var(--moss);
		border-radius: 999px;
	}
	footer {
		gap: 6px;
	}
</style>
