<script lang="ts">
	import { formatWeight, type UnitSystem } from '../units.ts';

	let {
		items,
		system
	}: {
		items: { name: string; colorSlot: number; weightKg: number }[];
		system: UnitSystem;
	} = $props();

	const total = $derived(items.reduce((a, i) => a + i.weightKg, 0));
	const pct = (v: number) => (total > 0 ? (v / total) * 100 : 0);
</script>

{#if total > 0}
	<div class="bar" role="img" aria-label="Inputs by material">
		{#each items as item (item.name)}
			<span
				class="seg"
				style:flex-grow={item.weightKg}
				style:background="var(--series-{item.colorSlot})"
				title="{item.name}: {formatWeight(item.weightKg, system)}"
			></span>
		{/each}
	</div>
	<ul class="legend">
		{#each items as item (item.name)}
			<li>
				<span class="swatch" style:background="var(--series-{item.colorSlot})"></span>
				<span class="name">{item.name}</span>
				<span class="num">{formatWeight(item.weightKg, system)}</span>
				<span class="num muted">{Math.round(pct(item.weightKg))}%</span>
			</li>
		{/each}
	</ul>
{:else}
	<p class="muted small">Nothing has gone into this pile yet.</p>
{/if}

<style>
	.bar {
		display: flex;
		gap: 2px;
		height: 14px;
		border-radius: 4px;
		overflow: hidden;
		background: var(--surface);
	}
	.seg {
		min-width: 3px;
	}
	.legend {
		list-style: none;
		margin: 10px 0 0;
		padding: 0;
		display: grid;
		gap: 6px;
	}
	.legend li {
		display: grid;
		grid-template-columns: 12px 1fr auto 44px;
		align-items: center;
		gap: 8px;
		font-size: 0.9rem;
	}
	.legend .num {
		text-align: right;
	}
</style>
