<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '#lib/components/Icon.svelte';
	import { formatDate } from '#lib/dates.ts';
	import { USE_LABELS } from '#lib/reports/templates/shared.ts';
	import { bulkVolumeUnit, formatBulkVolume, formatWeight, weightUnit } from '#lib/units.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const system = $derived(data.site!.unitSystem);
	const canManage = $derived(data.user?.role !== 'volunteer');
	let openId = $state<number | null>(null);

	const isOnHand = (b: (typeof data.batches)[number]) => b.volumeL - b.distributedL > 1;
	const onHand = $derived(data.batches.filter(isOnHand));
	const done = $derived(data.batches.filter((b) => !isOnHand(b)));

	const totals = $derived({
		volumeL: data.batches.reduce((a, b) => a + b.volumeL, 0),
		weightKg: data.batches.reduce((a, b) => a + b.weightKg, 0),
		distributedL: data.batches.reduce((a, b) => a + b.distributedL, 0)
	});
</script>

<div class="page">
	<div class="page-head">
		<div>
			<h1>Batches</h1>
			<p>Finished compost, and where it went.</p>
		</div>
		<div class="row small muted">
			<span><strong>{formatBulkVolume(totals.volumeL, system)}</strong> made</span>
			<span>·</span>
			<span><strong>{formatBulkVolume(totals.distributedL, system)}</strong> given out</span>
		</div>
	</div>

	{#if data.batches.length === 0}
		<div class="card empty">
			<p>No finished batches yet. When a pile is done curing, finish it from its page to make a batch.</p>
			<a class="btn" href="/piles?status=curing">Curing piles</a>
		</div>
	{:else}
		<div class="stack">
			{#if onHand.length === 0}<div class="card empty">Every batch has been given out.</div>{/if}
			{#each onHand as b (b.id)}
				{@const left = Math.max(0, b.volumeL - b.distributedL)}
				<article class="card batch">
					<header class="spread">
						<div>
							<h2>{b.code}</h2>
							<p class="small muted">
								Finished {formatDate(b.finishedOn)}{b.pileCode ? ' · from ' : ''}{#if b.pileCode && b.pileId}<a
										href="/piles/{b.pileId}"
									>
										{b.pileCode}
									</a>{/if}{b.screened ? ' · screened' : ''}
							</p>
						</div>
						<span class="badge {left > 0 ? 'curing' : 'finished'}">
							{left > 0 ? `${formatBulkVolume(left, system)} on hand` : 'All given out'}
						</span>
					</header>
					<dl class="facts">
						<div>
							<dt>Made</dt>
							<dd>{formatBulkVolume(b.volumeL, system)}</dd>
						</div>
						<div>
							<dt>Weight</dt>
							<dd>{formatWeight(b.weightKg, system)}</dd>
						</div>
						<div>
							<dt>Went in</dt>
							<dd>{formatWeight(b.inputKg, system)}</dd>
						</div>
						<div>
							<dt>Given out</dt>
							<dd>{formatBulkVolume(b.distributedL, system)}</dd>
						</div>
					</dl>
					<div class="bar" aria-hidden="true">
						<span style:width="{b.volumeL > 0 ? Math.min(100, (b.distributedL / b.volumeL) * 100) : 0}%"></span>
					</div>

					{#if b.distributions.length}
						<div class="table-wrap">
							<table>
								<thead>
									<tr>
										<th>Date</th><th>Recipient</th><th>Use</th><th class="r">Volume</th><th class="r">
											Weight
										</th>{#if canManage}<th></th>{/if}
									</tr>
								</thead>
								<tbody>
									{#each b.distributions as d (d.id)}
										<tr>
											<td>{formatDate(d.distributedOn, { year: undefined })}</td>
											<td>
												{d.recipient}{#if d.note}<br /><span class="small muted">{d.note}</span>{/if}
											</td>
											<td>{USE_LABELS[d.use]}</td>
											<td class="r">{formatBulkVolume(d.volumeL, system)}</td>
											<td class="r">{formatWeight(d.weightKg, system)}</td>
											{#if canManage}
												<td class="r">
													<form method="POST" action="?/deleteDistribution" use:enhance>
														<input type="hidden" name="id" value={d.id} />
														<button class="btn ghost small" aria-label="Delete"><Icon name="trash" size={16} /></button>
													</form>
												</td>
											{/if}
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					{/if}

					{#if canManage}
						{#if openId === b.id}
							<form
								class="give"
								method="POST"
								action="?/distribute"
								use:enhance={() =>
									async ({ update, result }) => {
										await update();
										if (result.type === 'success') openId = null;
									}}
							>
								<input type="hidden" name="batchId" value={b.id} />
								{#if form?.message && form.batchId === b.id}<div class="notice bad">{form.message}</div>{/if}
								<div class="form-grid">
									<label class="field">
										<span>Recipient</span><input name="recipient" required placeholder="Elm St community garden" />
									</label>
									<label class="field">
										<span>Use</span>
										<select name="use">
											{#each Object.entries(USE_LABELS) as [value, label] (value)}<option {value}>
													{label}
												</option>{/each}
										</select>
									</label>
									<label class="field"><span>Date</span><input name="on" type="date" value={data.today} /></label>
									<label class="field">
										<span>Volume ({bulkVolumeUnit(system)})</span><input name="volume" inputmode="decimal" required />
									</label>
									<label class="field">
										<span>Weight ({weightUnit(system)})</span><input name="weight" inputmode="decimal" required />
									</label>
								</div>
								<label class="field"><span>Note</span><input name="note" /></label>
								<div class="form-actions">
									<button type="button" class="btn ghost" onclick={() => (openId = null)}>Cancel</button>
									<button class="btn primary">Save</button>
								</div>
							</form>
						{:else}
							<div>
								<button class="btn small" onclick={() => (openId = b.id)}>
									<Icon name="plus" size={16} /> Record a give-out
								</button>
							</div>
						{/if}
					{/if}
				</article>
			{/each}

			{#if done.length}
				<section class="card flush">
					<header class="list-head"><h2>Given out</h2></header>
					<div class="table-wrap">
						<table>
							<thead>
								<tr>
									<th>Batch</th><th>Finished</th><th>Pile</th><th class="r">Made</th><th class="r">Weight</th><th
										class="r"
									>
										Went in
									</th><th class="r">Deliveries</th>
								</tr>
							</thead>
							<tbody>
								{#each done as b (b.id)}
									<tr>
										<td><strong>{b.code}</strong></td>
										<td>{formatDate(b.finishedOn)}</td>
										<td>
											{#if b.pileId}<a href="/piles/{b.pileId}">{b.pileCode}</a>{/if}
										</td>
										<td class="r">{formatBulkVolume(b.volumeL, system)}</td>
										<td class="r">{formatWeight(b.weightKg, system)}</td>
										<td class="r">{formatWeight(b.inputKg, system)}</td>
										<td class="r">{b.distributions.length}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</section>
			{/if}
		</div>
	{/if}
</div>

<style>
	.batch {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
		gap: 12px;
		margin: 0;
	}
	.facts dt {
		font-size: 0.8rem;
		color: var(--ink-2);
		font-weight: 600;
	}
	.facts dd {
		margin: 0;
		font-family: var(--font-display);
		font-size: 1.4rem;
		font-weight: 600;
	}
	.bar {
		height: 6px;
		border-radius: 999px;
		background: var(--surface-2);
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		background: var(--series-2);
	}
	.give {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding-top: 8px;
		border-top: 1px solid var(--line);
	}
	.list-head {
		padding: 16px 18px 8px;
	}
	.empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12px;
	}
</style>
