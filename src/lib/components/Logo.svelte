<script lang="ts">
	let { size = 32, withWord = true }: { size?: number; withWord?: boolean } = $props();
</script>

<span class="logo">
	<svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
		<rect width="64" height="64" rx="14" fill="#2f5529" />
		<path d="M10 50c3.5-13 12-21 22-21s18.5 8 22 21z" fill="#c8582b" />
		<path d="M15.5 50c3-8.5 9.2-13.5 16.5-13.5S45.5 41.5 48.5 50z" fill="#d4a017" />
		<path d="M21.5 50c2.4-4.6 6-7 10.5-7s8.1 2.4 10.5 7z" fill="#f6f1e7" />
		<path d="M32 29V17" stroke="#f6f1e7" stroke-width="3" stroke-linecap="round" />
		<path d="M32 21c0-5 3.6-8.4 9.5-8.6.2 5.6-3.7 9-9.5 8.6z" fill="#9fd07f" />
		<path d="M32 24.5c0-4-3-6.8-7.8-7-.2 4.6 3 7.3 7.8 7z" fill="#9fd07f" />
	</svg>
	{#if withWord}<span class="word">Heapbook</span>{/if}
</span>

<style>
	.logo {
		display: inline-flex;
		align-items: center;
		gap: 10px;
	}
	.word {
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1.3rem;
		letter-spacing: -0.02em;
		color: var(--ink);
	}
</style>
