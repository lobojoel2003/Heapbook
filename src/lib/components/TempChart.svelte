<script lang="ts">
	import { rangeTicks } from '../chart.ts';
	import { formatDateTime } from '../dates.ts';
	import { PFRP_TEMP_C } from '../piles.ts';
	import { temperatureUnit, temperatureValue, type UnitSystem } from '../units.ts';

	interface Point {
		takenAt: string | Date;
		tempC: number;
		position?: string | null;
		probeDepthCm?: number | null;
	}

	let {
		readings,
		turns = [],
		system,
		timezone,
		height = 260
	}: {
		readings: Point[];
		turns?: (string | Date)[];
		system: UnitSystem;
		timezone: string;
		height?: number;
	} = $props();

	let width = $state(640);
	let hover = $state<number | null>(null);

	const pad = { top: 18, right: 64, bottom: 34, left: 40 };
	const unit = $derived(temperatureUnit(system));
	const pts = $derived(
		readings
			.map((r) => ({ ...r, t: new Date(r.takenAt).getTime(), v: temperatureValue(r.tempC, system) }))
			.sort((a, b) => a.t - b.t)
	);
	const turnTimes = $derived(turns.map((t) => new Date(t).getTime()));
	const ref = $derived(temperatureValue(PFRP_TEMP_C, system));
	const t0 = $derived(Math.min(...pts.map((p) => p.t), ...turnTimes));
	const t1 = $derived(Math.max(...pts.map((p) => p.t), ...turnTimes));
	const span = $derived(Math.max(t1 - t0, 86_400_000));
	const vMin = $derived(Math.min(ref, ...pts.map((p) => p.v)) - 5);
	const vMax = $derived(Math.max(ref, ...pts.map((p) => p.v)) + 5);
	const ticks = $derived(rangeTicks(vMin, vMax, 4));
	const lo = $derived(ticks[0]);
	const hi = $derived(ticks[ticks.length - 1]);
	const plotW = $derived(Math.max(10, width - pad.left - pad.right));
	const plotH = $derived(height - pad.top - pad.bottom);
	const x = (t: number) => pad.left + ((t - t0) / span) * plotW;
	const y = (v: number) => pad.top + plotH - ((v - lo) / (hi - lo)) * plotH;
	const line = $derived(pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(''));
	const area = $derived(pts.length ? `${line}L${x(pts[pts.length - 1].t)},${y(lo)}L${x(pts[0].t)},${y(lo)}Z` : '');
	const xTicks = $derived.by(() => {
		const n = Math.max(2, Math.min(6, Math.floor(plotW / 110)));
		return Array.from({ length: n }, (_, i) => t0 + (span * i) / (n - 1));
	});
	const day = (t: number) =>
		new Date(t).toLocaleDateString('en-US', { timeZone: timezone, month: 'short', day: 'numeric' });

	function onMove(event: PointerEvent) {
		if (!pts.length) return;
		const rect = (event.currentTarget as SVGRectElement).getBoundingClientRect();
		const px = event.clientX - rect.left + pad.left;
		let best = 0;
		for (let i = 1; i < pts.length; i++) {
			if (Math.abs(x(pts[i].t) - px) < Math.abs(x(pts[best].t) - px)) best = i;
		}
		hover = best;
	}
	const last = $derived(pts[pts.length - 1]);
</script>

<figure class="chart" bind:clientWidth={width}>
	{#if pts.length === 0}
		<div class="empty">No temperature readings yet. Probe the core of the pile and log the first one.</div>
	{:else}
		<svg {width} {height} role="img" aria-label="Temperature over time, with the {Math.round(ref)}{unit} PFRP line">
			{#each ticks as t (t)}
				<line class="grid" x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} />
				<text class="tick" x={pad.left - 8} y={y(t)} dy="0.32em" text-anchor="end">{t}</text>
			{/each}
			{#each xTicks as t (t)}
				<text class="tick" x={x(t)} y={height - 10} text-anchor="middle">{day(t)}</text>
			{/each}
			<path class="area" d={area} />
			<line class="ref" x1={pad.left} x2={width - pad.right} y1={y(ref)} y2={y(ref)} />
			<text class="ref-label" x={width - pad.right + 6} y={y(ref)} dy="0.32em">PFRP {Math.round(ref)}{unit}</text>
			{#each turnTimes as t (t)}
				<g class="turn" transform="translate({x(t)},{y(lo)})">
					<line y1="0" y2="-8" />
					<path d="M-4,4 L0,-2 L4,4Z" />
				</g>
			{/each}
			<path class="line" d={line} />
			{#each pts as p, i (p.t)}
				{#if pts.length <= 40 || i === pts.length - 1 || hover === i}
					<circle class="dot" cx={x(p.t)} cy={y(p.v)} r={hover === i ? 5 : 4} />
				{/if}
			{/each}
			{#if last}
				<text class="end-label" x={x(last.t) + 10} y={y(last.v)} dy="0.32em">{Math.round(last.v)}{unit}</text>
			{/if}
			{#if hover !== null}
				<line class="crosshair" x1={x(pts[hover].t)} x2={x(pts[hover].t)} y1={pad.top} y2={y(lo)} />
			{/if}
			<rect
				role="presentation"
				class="hit"
				x={pad.left}
				y={pad.top}
				width={plotW}
				height={plotH}
				onpointermove={onMove}
				onpointerleave={() => (hover = null)}
			/>
		</svg>
		{#if hover !== null}
			{@const p = pts[hover]}
			<div class="tooltip" style:left="{Math.min(Math.max(x(p.t), 80), width - 80)}px" style:top="{y(p.v) - 10}px">
				<strong>{Math.round(p.v)}{unit}</strong>
				<span>{formatDateTime(new Date(p.t), timezone)}</span>
				{#if p.position || p.probeDepthCm}
					<span class="muted">
						{[p.position, p.probeDepthCm ? `${p.probeDepthCm} cm deep` : ''].filter(Boolean).join(' · ')}
					</span>
				{/if}
			</div>
		{/if}
		<div class="legend small muted">
			<span>
				<svg width="18" height="6" aria-hidden="true"><line x1="0" x2="18" y1="3" y2="3" class="ref" /></svg> PFRP line
			</span>
			{#if turnTimes.length}<span>
					<svg width="10" height="8" aria-hidden="true"><path d="M1,8 L5,1 L9,8Z" class="turn-key" /></svg> Turn
				</span>{/if}
		</div>
	{/if}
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
		touch-action: pan-y;
	}
	.grid {
		stroke: var(--grid);
	}
	.tick {
		fill: var(--ink-2);
		font-size: 11px;
		font-variant-numeric: tabular-nums;
	}
	.area {
		fill: var(--series-1);
		opacity: 0.1;
	}
	.line {
		fill: none;
		stroke: var(--series-1);
		stroke-width: 2;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.dot {
		fill: var(--series-1);
		stroke: var(--surface);
		stroke-width: 2;
	}
	.ref {
		stroke: var(--ref);
		stroke-width: 1.5;
		stroke-dasharray: 6 4;
	}
	.ref-label,
	.end-label {
		fill: var(--ink-2);
		font-size: 11px;
		font-weight: 600;
	}
	.end-label {
		fill: var(--ink);
	}
	.turn line {
		stroke: var(--ink-3);
	}
	.turn path,
	.turn-key {
		fill: var(--ink-2);
	}
	.crosshair {
		stroke: var(--ink-3);
		stroke-width: 1;
	}
	.hit {
		fill: transparent;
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
		white-space: nowrap;
		z-index: 2;
	}
	.legend {
		display: flex;
		gap: 16px;
		margin-top: 4px;
	}
	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
</style>
