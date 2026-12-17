<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '#lib/components/Icon.svelte';
	import { formatDate } from '#lib/dates.ts';
	import { formatNumber, formatWeight, weightUnit } from '#lib/units.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const system = $derived(data.site!.unitSystem);
</script>

<div class="page">
	<div class="page-head">
		<div>
			<h1>Records</h1>
			<p>Volunteer time and contaminants sent to disposal. Funder and state reports use both.</p>
		</div>
	</div>

	<div class="grid cols-2">
		<section class="card">
			<h2>Volunteer hours</h2>
			<form method="POST" action="?/shift" use:enhance class="entry">
				{#if form?.shift}<div class="notice bad">{form.shift}</div>{/if}
				<div class="form-grid">
					<label class="field"><span>Date</span><input name="on" type="date" value={data.today} /></label>
					<label class="field">
						<span>People</span><input name="people" type="number" min="1" value="1" required />
					</label>
					<label class="field">
						<span>Hours each</span><input name="hours" inputmode="decimal" required placeholder="2" />
					</label>
				</div>
				<label class="field"><span>Note</span><input name="note" placeholder="Saturday turning crew" /></label>
				<div class="form-actions"><button class="btn primary">Add shift</button></div>
			</form>
			{#if data.shifts.length}
				<div class="table-wrap">
					<table>
						<thead><tr><th>Date</th><th class="r">People</th><th class="r">Hours</th><th>Note</th><th></th></tr></thead>
						<tbody>
							{#each data.shifts as s (s.id)}
								<tr>
									<td>{formatDate(s.workedOn, { year: undefined })}</td>
									<td class="r">{s.people}</td>
									<td class="r">{formatNumber(s.people * s.hours, 1)}</td>
									<td>{s.note ?? ''}</td>
									<td class="r">
										<form method="POST" action="?/deleteShift" use:enhance>
											<input type="hidden" name="id" value={s.id} />
											<button class="btn ghost small" aria-label="Delete"><Icon name="trash" size={16} /></button>
										</form>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</section>

		<section class="card">
			<h2>Residue disposed</h2>
			<form method="POST" action="?/residue" use:enhance class="entry">
				{#if form?.residue}<div class="notice bad">{form.residue}</div>{/if}
				<div class="form-grid">
					<label class="field"><span>Date</span><input name="on" type="date" value={data.today} /></label>
					<label class="field">
						<span>Weight ({weightUnit(system)})</span><input name="weight" inputmode="decimal" required />
					</label>
					<label class="field">
						<span>Where it went</span><input name="destination" required placeholder="City trash pickup" />
					</label>
				</div>
				<label class="field"><span>Note</span><input name="note" placeholder="Produce stickers, plastic bags" /></label>
				<div class="form-actions"><button class="btn primary">Add residue</button></div>
			</form>
			{#if data.residues.length}
				<div class="table-wrap">
					<table>
						<thead><tr><th>Date</th><th class="r">Weight</th><th>Destination</th><th></th></tr></thead>
						<tbody>
							{#each data.residues as r (r.id)}
								<tr>
									<td>{formatDate(r.recordedOn, { year: undefined })}</td>
									<td class="r">{formatWeight(r.weightKg, system)}</td>
									<td>
										{r.destination}{#if r.note}<br /><span class="small muted">{r.note}</span>{/if}
									</td>
									<td class="r">
										<form method="POST" action="?/deleteResidue" use:enhance>
											<input type="hidden" name="id" value={r.id} />
											<button class="btn ghost small" aria-label="Delete"><Icon name="trash" size={16} /></button>
										</form>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</section>
	</div>
</div>

<style>
	.entry {
		display: flex;
		flex-direction: column;
		gap: 12px;
		margin-bottom: 16px;
	}
	.entry .form-actions {
		margin-top: 0;
	}
</style>
