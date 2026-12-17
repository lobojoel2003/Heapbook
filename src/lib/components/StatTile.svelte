<script lang="ts">
	let {
		label,
		value,
		unit = '',
		note = '',
		live = false
	}: { label: string; value: string; unit?: string; note?: string; live?: boolean } = $props();
</script>

<div class="tile card">
	<div class="label">
		{label}
		{#if live}<span class="live" title="Updates live"><span class="dot"></span>Live</span>{/if}
	</div>
	<div class="value">
		{value}{#if unit}<span class="unit">{unit}</span>{/if}
	</div>
	{#if note}<div class="note">{note}</div>{/if}
</div>

<style>
	.tile {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.label {
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-size: 0.875rem;
		color: var(--ink-2);
		font-weight: 600;
	}
	.value {
		font-family: var(--font-display);
		font-size: 2.1rem;
		font-weight: 600;
		line-height: 1.1;
		letter-spacing: -0.02em;
	}
	.unit {
		font-family: var(--font-sans);
		font-size: 1rem;
		font-weight: 600;
		color: var(--ink-2);
		margin-left: 6px;
	}
	.note {
		font-size: 0.85rem;
		color: var(--ink-3);
	}
	.live {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 0.75rem;
		color: var(--ok);
	}
	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--ok);
		animation: pulse 2s ease-in-out infinite;
	}
	@keyframes pulse {
		50% {
			opacity: 0.35;
		}
	}
</style>
