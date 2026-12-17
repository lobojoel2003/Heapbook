<script lang="ts">
	import { PFRP_TEMP_C } from '../piles.ts';

	let {
		points,
		width = 120,
		height = 36
	}: { points: { date: string; tempC: number }[]; width?: number; height?: number } = $props();

	const lo = $derived(Math.min(20, ...points.map((p) => p.tempC)));
	const hi = $derived(Math.max(70, ...points.map((p) => p.tempC)));
	const x = (i: number) => (points.length < 2 ? width / 2 : 3 + (i / (points.length - 1)) * (width - 6));
	const y = (v: number) => height - 3 - ((v - lo) / (hi - lo)) * (height - 6);
	const d = $derived(points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.tempC).toFixed(1)}`).join(''));
</script>

<svg {width} {height} aria-hidden="true">
	<line class="ref" x1="0" x2={width} y1={y(PFRP_TEMP_C)} y2={y(PFRP_TEMP_C)} />
	{#if points.length > 1}<path {d} />{/if}
	{#if points.length}
		<circle cx={x(points.length - 1)} cy={y(points[points.length - 1].tempC)} r="3" />
	{/if}
</svg>

<style>
	svg {
		display: block;
		overflow: visible;
	}
	.ref {
		stroke: var(--ref);
		stroke-width: 1;
		stroke-dasharray: 4 3;
		opacity: 0.7;
	}
	path {
		fill: none;
		stroke: var(--series-1);
		stroke-width: 2;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	circle {
		fill: var(--series-1);
		stroke: var(--surface);
		stroke-width: 2;
	}
</style>
