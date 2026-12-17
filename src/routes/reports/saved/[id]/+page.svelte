<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import ReportView from '#lib/components/ReportView.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<div class="page">
	<div class="toolbar no-print">
		<a href="/reports" class="small back">← Reports</a>
		<div class="row">
			<span class="badge">Saved copy</span>
			<button class="btn primary small" onclick={() => window.print()}>
				<Icon name="print" size={16} /> Print or PDF
			</button>
		</div>
	</div>
	<ReportView doc={data.doc} />
</div>

<style>
	.page {
		max-width: 940px;
	}
	.toolbar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
		margin-bottom: 16px;
	}
	.back {
		color: var(--ink-2);
		text-decoration: none;
	}
</style>
