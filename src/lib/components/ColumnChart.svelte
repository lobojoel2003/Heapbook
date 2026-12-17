<script lang="ts">
	import { columnPath, niceTicks, tickLabel } from '../chart.ts';

	interface Datum {
		label: string;
		value: number;
		detail?: string;
	}

	let {
		data,
		unit,
		title,
		height = 220,
		color = 'var(--series-1)'
	}: {
		data: Datum[];
		unit: string;
		title: string;
		height?: number;
		color?: string;
	} = $props();

	let width = $state(600);
	let hover = $state<number | null>(null);

	const pad = { top: 16, right: 8, bottom: 28, left: 44 };
	const max = $derived(Math.max(0, ...data.map((d) => d.value)));
	const ticks = $derived(niceTicks(max, 4));
	const top = $derived(ticks[ticks.length - 1] || 1);
	const plotW = $derived(Math.max(10, width - pad.left - pad.right));
	const plotH = $derived(height - pad.top - pad.bottom);
	const band = $derived(plotW / Math.max(1, data.length));
	const barW = $derived(Math.max(2, Math.min(24, band - 2)));
	const y = (v: number) => pad.top + plotH - (v / top) * plotH;
	const labelEvery = $derived(Math.max(1, Math.ceil(56 / band)));
	const fmt = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 0 });
</script>

<figure class="chart" bind:clientWidth={width}>
	<svg {width} {height} role="img" aria-label={title}>
		{#each ticks as t (t)}
			<line class="grid" x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} />
			<text class="tick" x={pad.left - 8} y={y(t)} dy="0.32em" text-anchor="end">{tickLabel(t)}</text>
		{/each}
		<line class="axis" x1={pad.left} x2={width - pad.right} y1={y(0)} y2={y(0)} />
		{#each data as d, i (d.label)}
			{@const x = pad.left + i * band + (band - barW) / 2}
			<path
				d={columnPath(x, y(d.value), barW, y(0) - y(d.value))}
				fill={color}
				opacity={hover === null || hover === i ? 1 : 0.45}
			/>
			{#if (i % labelEvery === 0 && data.length - 1 - i >= labelEvery) || i === data.length - 1}
				<text class="tick" x={pad.left + i * band + band / 2} y={height - 8} text-anchor="middle">{d.label}</text>
			{/if}
			<rect
				role="presentation"
				class="hit"
				x={pad.left + i * band}
				y={pad.top}
				width={band}
				height={plotH}
				onpointerenter={() => (hover = i)}
				onpointerleave={() => (hover = null)}
			/>
		{/each}
	</svg>
	{#if hover !== null}
		{@const d = data[hover]}
		{@const left = Math.min(Math.max(pad.left + hover * band + band / 2, 70), width - 70)}
		<div class="tooltip" style:left="{left}px" style:top="{Math.max(0, y(d.value) - 8)}px">
			<strong>{d.label}</strong>
			<span><span class="swatch" style:background={color}></span>{fmt(d.value)} {unit}</span>
			{#if d.detail}<span class="muted">{d.detail}</span>{/if}
		</div>
	{/if}
	<details class="table-view no-print">
		<summary>Show as table</summary>
		<table>
			<thead><tr><th>Period</th><th class="r">{unit}</th></tr></thead>
			<tbody>
				{#each data as d (d.label)}<tr><td>{d.label}</td><td class="r">{fmt(d.value)}</td></tr>{/each}
			</tbody>
		</table>
	</details>
</figure>

<style>
	.chart {
		position: relative;
		margin: 0;
		min-width: 0;
	}
	svg {
		display: block;
		overflow: visible;
	}
	.grid {
		stroke: var(--grid);
		stroke-width: 1;
	}
	.axis {
		stroke: var(--axis);
		stroke-width: 1;
	}
	.tick {
		fill: var(--ink-2);
		font-size: 11px;
		font-variant-numeric: tabular-nums;
	}
	.hit {
		fill: transparent;
		cursor: default;
	}
	path {
		transition: opacity 120ms ease;
	}
	.tooltip {
		position: absolute;
		transform: translate(-50%, -100%);
		pointer-events: none;
		background: var(--surface);
		border: 1px solid var(--line-strong);
		box-shadow: var(--shadow);
		border-radius: 8px;
		padding: 6px 10px;
		font-size: 0.8rem;
		display: flex;
		flex-direction: column;
		gap: 2px;
		white-space: nowrap;
		z-index: 2;
	}
	.tooltip span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.table-view {
		margin-top: 6px;
		font-size: 0.8rem;
		color: var(--ink-2);
	}
	.table-view summary {
		cursor: pointer;
	}
	.table-view table {
		margin-top: 6px;
	}
</style>
