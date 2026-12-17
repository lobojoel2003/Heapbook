<script lang="ts">
	import { formatDate } from '../dates.ts';
	import type { ReportDocument } from '../reports/types.ts';
	import ColumnChart from './ColumnChart.svelte';
	import Logo from './Logo.svelte';

	let { doc }: { doc: ReportDocument } = $props();
	const generated = $derived(
		new Date(doc.generatedAt).toLocaleString('en-US', {
			timeZone: doc.site.timezone,
			dateStyle: 'medium',
			timeStyle: 'short'
		})
	);
</script>

<article class="report">
	<header class="report-head">
		<div>
			<p class="kicker">{doc.kind === 'state' ? 'State report' : 'Funder report'}</p>
			<h1>{doc.title}</h1>
			<p class="sub">{doc.subtitle}</p>
		</div>
		<div class="brand">
			<Logo size={28} />
		</div>
	</header>

	<div class="meta">
		<div><span>Site</span><strong>{doc.site.name}</strong></div>
		<div><span>Period</span><strong>{formatDate(doc.period.start)} – {formatDate(doc.period.end)}</strong></div>
		<div><span>Generated</span><strong>{generated}</strong></div>
	</div>

	<section class="highlights">
		{#each doc.highlights as h (h.label)}
			<div class="hl">
				<span class="label">{h.label}</span>
				<span class="value">{h.value}</span>
				{#if h.note}<span class="note">{h.note}</span>{/if}
			</div>
		{/each}
	</section>

	{#each doc.sections as section (section.title)}
		<section class="section">
			<h2>{section.title}</h2>
			{#if section.intro}<p class="intro">{section.intro}</p>{/if}
			{#each section.blocks as block, i (i)}
				{#if block.type === 'kv'}
					<dl class="kv">
						{#each block.items as item (item.label)}
							<div>
								<dt>{item.label}</dt>
								<dd>
									{item.value}{#if item.note}<span class="note">{item.note}</span>{/if}
								</dd>
							</div>
						{/each}
					</dl>
				{:else if block.type === 'table'}
					{#if block.rows.length === 0}
						<p class="none">Nothing recorded in this period.</p>
					{:else}
						<div class="table-wrap">
							<table>
								<thead>
									<tr>
										{#each block.columns as c (c.label)}<th class:r={c.align === 'right'}>{c.label}</th>{/each}
									</tr>
								</thead>
								<tbody>
									{#each block.rows as row, ri (ri)}
										<tr>
											{#each row as cell, ci (ci)}<td class:r={block.columns[ci]?.align === 'right'}>{cell}</td>{/each}
										</tr>
									{/each}
								</tbody>
								{#if block.footer}
									<tfoot>
										<tr>
											{#each block.footer as cell, ci (ci)}<td class:r={block.columns[ci]?.align === 'right'}>
													{cell}
												</td>{/each}
										</tr>
									</tfoot>
								{/if}
							</table>
						</div>
					{/if}
				{:else if block.type === 'bars'}
					<div class="chart">
						<ColumnChart data={block.series} unit={block.unit} title={section.title} height={200} />
					</div>
				{:else if block.type === 'callout'}
					<div class="notice {block.tone === 'ok' ? 'ok' : block.tone === 'warn' ? 'warn' : 'info'} callout">
						<div><strong>{block.title}</strong><span>{block.text}</span></div>
					</div>
				{:else if block.type === 'text'}
					<p>{block.text}</p>
				{:else if block.type === 'narrative'}
					<div class="narrative">
						<span class="label">{block.label}</span>
						<div
							class="write"
							contenteditable="plaintext-only"
							role="textbox"
							aria-multiline="true"
							aria-label={block.label}
							data-placeholder={block.placeholder}
						></div>
					</div>
				{/if}
			{/each}
		</section>
	{/each}

	{#if doc.notes.length}
		<footer class="notes">
			<h3>Notes on method</h3>
			<ul>
				{#each doc.notes as note (note)}<li>{note}</li>{/each}
			</ul>
			<p class="made">Made with Heapbook</p>
		</footer>
	{/if}
</article>

<style>
	.report {
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		box-shadow: var(--shadow);
		padding: clamp(20px, 4vw, 44px);
		display: flex;
		flex-direction: column;
		gap: 28px;
	}
	.report-head {
		display: flex;
		justify-content: space-between;
		gap: 16px;
		border-bottom: 3px solid var(--moss);
		padding-bottom: 16px;
	}
	.kicker {
		text-transform: uppercase;
		letter-spacing: 0.08em;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--moss-strong);
	}
	.sub {
		color: var(--ink-2);
		margin-top: 6px;
	}
	.meta {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 12px;
	}
	.meta div,
	.hl {
		display: flex;
		flex-direction: column;
	}
	.meta span,
	.hl .label,
	.narrative .label {
		font-size: 0.78rem;
		color: var(--ink-2);
		font-weight: 600;
	}
	.highlights {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
		gap: 12px;
	}
	.hl {
		padding: 14px 16px;
		border-radius: var(--radius-sm);
		background: var(--surface-2);
	}
	.hl .value {
		font-family: var(--font-display);
		font-size: 1.6rem;
		font-weight: 600;
		line-height: 1.2;
	}
	.hl .note,
	dd .note {
		display: block;
		font-size: 0.8rem;
		color: var(--ink-3);
	}
	.section {
		display: flex;
		flex-direction: column;
		gap: 12px;
		break-inside: avoid-page;
	}
	.section h2 {
		font-size: 1.2rem;
	}
	.intro {
		color: var(--ink-2);
		font-size: 0.925rem;
	}
	.kv {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
		gap: 10px 24px;
		margin: 0;
	}
	.kv div {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		border-bottom: 1px dotted var(--line-strong);
		padding: 6px 0;
	}
	.kv dt {
		color: var(--ink-2);
	}
	.kv dd {
		margin: 0;
		font-weight: 600;
		text-align: right;
	}
	.none {
		color: var(--ink-3);
		font-style: italic;
	}
	.callout div {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.narrative {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.write {
		min-height: 90px;
		border: 1px dashed var(--line-strong);
		border-radius: var(--radius-sm);
		padding: 10px 12px;
		white-space: pre-wrap;
	}
	.write:empty::before {
		content: attr(data-placeholder);
		color: var(--ink-3);
	}
	.notes {
		border-top: 1px solid var(--line);
		padding-top: 16px;
		font-size: 0.85rem;
		color: var(--ink-2);
	}
	.notes ul {
		padding-left: 18px;
		margin: 8px 0;
	}
	.made {
		color: var(--ink-3);
	}
	@media print {
		.report {
			border: 0;
			box-shadow: none;
			padding: 0;
		}
		.write {
			border-color: #ccc;
		}
		.write:empty::before {
			content: '';
		}
		.hl {
			background: #f3f0ea;
		}
	}
</style>
