<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '#lib/components/Icon.svelte';
	import MaterialBar from '#lib/components/MaterialBar.svelte';
	import TempChart from '#lib/components/TempChart.svelte';
	import { formatDate, formatDateTime, localDate } from '#lib/dates.ts';
	import { PILE_METHODS, methodLabel, nextStatus, pileSchedule, statusLabel } from '#lib/piles.ts';
	import {
		bulkVolumeUnit,
		formatBulkVolume,
		formatTemperature,
		formatWeight,
		temperatureUnit,
		weightUnit
	} from '#lib/units.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const pile = $derived(data.pile);
	const site = $derived(data.site!);
	const system = $derived(site.unitSystem);
	const schedule = $derived(pileSchedule(pile, data.today));
	const next = $derived(nextStatus(pile.status));
	const canManage = $derived(data.user?.role !== 'volunteer');
	const open = $derived(pile.status !== 'finished');

	const nowTime = () =>
		new Date().toLocaleTimeString('en-GB', {
			timeZone: site.timezone,
			hour: '2-digit',
			minute: '2-digit',
			hour12: false
		});
	let time = $derived(nowTime());
	let editing = $state(false);
	let showAllLog = $state(false);

	const timeline = $derived(
		[
			...pile.readings.map((r) => ({ kind: 'reading' as const, at: new Date(r.takenAt), item: r })),
			...pile.turns.map((t) => ({ kind: 'turn' as const, at: new Date(t.turnedAt), item: t }))
		].sort((a, b) => b.at.getTime() - a.at.getTime())
	);

	const keepOpen = () => {
		return async ({ update }: { update: (opts?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: true });
			time = nowTime();
		};
	};
</script>

<div class="page">
	<a class="back small" href="/piles">← All piles</a>
	<div class="page-head">
		<div>
			<div class="row">
				<h1>{pile.code}</h1>
				<span class="badge {pile.status}">{statusLabel(pile.status)}</span>
			</div>
			<p>
				{methodLabel(pile.method)}{pile.location ? ` · ${pile.location}` : ''} · started {formatDate(pile.builtOn)}
			</p>
		</div>
		{#if canManage && open}
			<button class="btn ghost" onclick={() => (editing = !editing)}>Edit</button>
		{/if}
	</div>

	{#if editing}
		<form
			class="card edit"
			method="POST"
			action="?/update"
			use:enhance={() =>
				async ({ update, result }) => {
					await update({ reset: false });
					if (result.type === 'success') editing = false;
				}}
		>
			{#if form?.edit}<div class="notice bad">{form.edit}</div>{/if}
			<div class="form-grid">
				<label class="field"><span>Code</span><input name="code" value={pile.code} required /></label>
				<label class="field">
					<span>Method</span>
					<select name="method">
						{#each PILE_METHODS as m (m.value)}<option value={m.value} selected={m.value === pile.method}>
								{m.label}
							</option>{/each}
					</select>
				</label>
				<label class="field"><span>Location</span><input name="location" value={pile.location ?? ''} /></label>
				<label class="field">
					<span>Active days</span><input name="activeDays" type="number" min="1" value={pile.activeDays} />
				</label>
				<label class="field">
					<span>Curing days</span><input name="cureDays" type="number" min="1" value={pile.cureDays} />
				</label>
			</div>
			<label class="field"><span>Notes</span><textarea name="notes">{pile.notes ?? ''}</textarea></label>
			<div class="form-actions"><button class="btn primary">Save</button></div>
		</form>
	{/if}

	<div class="summary grid cols-4">
		<div class="card stat">
			<span class="label">
				{pile.status === 'finished' ? 'Finished' : schedule.overdue ? 'Expected by' : 'Days to cure'}
			</span>
			{#if pile.status === 'finished'}
				<span class="big">{formatDate(pile.finishedOn ?? schedule.finishOn, { year: undefined })}</span>
			{:else if schedule.overdue}
				<span class="big">{formatDate(schedule.finishOn, { year: undefined })}</span>
			{:else}
				<span class="big num">{schedule.daysLeft}</span>
			{/if}
			<span class="note">
				{pile.status === 'finished'
					? 'batch made'
					: schedule.overdue
						? 'check if it is ready'
						: `ready about ${formatDate(schedule.finishOn, { year: undefined })}`}
			</span>
			<div class="progress" aria-label="Timeline {Math.round(schedule.progress * 100)}% done">
				<span style:width="{schedule.progress * 100}%"></span>
			</div>
		</div>
		<div class="card stat">
			<span class="label">Went in</span>
			<span class="big num">{formatWeight(pile.inputKg, system)}</span>
			<span class="note">{pile.inputCount} drop-offs</span>
		</div>
		<div class="card stat">
			<span class="label">Latest temperature</span>
			<span class="big num">{pile.lastTempC !== null ? formatTemperature(pile.lastTempC, system) : '—'}</span>
			<span class="note">
				{pile.maxTempC !== null ? `peak ${formatTemperature(pile.maxTempC, system)}` : 'no readings yet'}
			</span>
		</div>
		<div class="card stat">
			<span class="label">Pathogen reduction (PFRP)</span>
			{#if pile.pfrp.rule}
				<span class="big">{pile.pfrp.met ? 'Met' : `${pile.pfrp.days}/${pile.pfrp.rule.days}`}</span>
				<span class="note">
					{#if pile.pfrp.met}
						<Icon name="check" size={14} />
						{pile.pfrp.days} days ≥ {formatTemperature(55, system)}{pile.pfrp.rule.turns
							? `, ${pile.pfrp.turns} turns`
							: ''}
					{:else}
						days ≥ {formatTemperature(55, system)}{pile.pfrp.rule.turns
							? ` · ${pile.pfrp.turns}/${pile.pfrp.rule.turns} turns`
							: ''}
					{/if}
				</span>
			{:else}
				<span class="big">n/a</span>
				<span class="note">Passive piles cannot meet PFRP</span>
			{/if}
		</div>
	</div>

	<div class="grid two">
		<section class="card">
			<header class="spread">
				<h2>Temperature</h2>
				{#if pile.pfrp.rule}
					<span class="small muted">
						PFRP: {pile.pfrp.rule.days} days at {formatTemperature(55, system)} or hotter{pile.pfrp.rule.turns
							? `, ${pile.pfrp.rule.turns} turns`
							: ''}
					</span>
				{/if}
			</header>
			<TempChart readings={pile.readings} turns={pile.turns.map((t) => t.turnedAt)} {system} timezone={site.timezone} />
		</section>

		<section class="card">
			<h2>What went in</h2>
			<MaterialBar items={pile.inputs} {system} />
			{#if pile.status === 'building'}
				<p class="small muted hint">New drop-offs land here until the pile is closed.</p>
			{/if}
		</section>
	</div>

	{#if open}
		<div class="grid two">
			<form class="card log" method="POST" action="?/reading" use:enhance={keepOpen}>
				<h2><Icon name="thermometer" /> Log a temperature</h2>
				{#if form?.reading}<div class="notice bad">{form.reading}</div>{/if}
				<div class="form-grid">
					<label class="field">
						<span>Temperature ({temperatureUnit(system)})</span><input
							name="temp"
							inputmode="decimal"
							required
							placeholder={system === 'imperial' ? '140' : '60'}
						/>
					</label>
					<label class="field"><span>Date</span><input name="date" type="date" value={data.today} /></label>
					<label class="field"><span>Time</span><input name="time" type="time" bind:value={time} /></label>
				</div>
				<div class="form-grid">
					<label class="field">
						<span>Where</span><input name="position" placeholder="Core, north side…" maxlength="80" />
					</label>
					<label class="field">
						<span>Probe depth ({system === 'imperial' ? 'in' : 'cm'})</span><input name="depth" inputmode="decimal" />
					</label>
				</div>
				<div class="form-actions"><button class="btn primary">Save reading</button></div>
			</form>

			<form class="card log" method="POST" action="?/turn" use:enhance={keepOpen}>
				<h2><Icon name="turn" /> Log a turn</h2>
				{#if form?.turn}<div class="notice bad">{form.turn}</div>{/if}
				<div class="form-grid">
					<label class="field"><span>Date</span><input name="date" type="date" value={data.today} /></label>
					<label class="field"><span>Time</span><input name="time" type="time" bind:value={time} /></label>
					<label class="field">
						<span>Moisture</span>
						<select name="moisture">
							<option value="">Not checked</option>
							<option value="dry">Too dry</option>
							<option value="ok">Like a wrung sponge</option>
							<option value="wet">Too wet</option>
						</select>
					</label>
				</div>
				<label class="field">
					<span>Note</span><input name="note" maxlength="500" placeholder="Added water, more browns…" />
				</label>
				<div class="form-actions"><button class="btn primary">Save turn</button></div>
			</form>
		</div>
	{/if}

	{#if canManage && open}
		<section class="card lifecycle">
			<h2>Next step</h2>
			{#if form?.status}<div class="notice bad">{form.status}</div>{/if}
			{#if next === 'active'}
				<form method="POST" action="?/advance" use:enhance class="row">
					<input type="hidden" name="to" value="active" />
					<p class="grow">
						Close the pile when it is full. Drop-offs will stop landing here, and the {pile.activeDays}-day hot phase
						starts.
					</p>
					<input name="on" type="date" value={data.today} aria-label="Closed on" />
					<button class="btn primary">Close pile</button>
				</form>
			{:else if next === 'curing'}
				<form method="POST" action="?/advance" use:enhance class="row">
					<input type="hidden" name="to" value="curing" />
					<p class="grow">
						Move to curing when the pile no longer heats after turning. Curing takes {pile.cureDays} days.
					</p>
					<input name="on" type="date" value={data.today} aria-label="Curing started on" />
					<button class="btn primary">Start curing</button>
				</form>
			{/if}
			{#if pile.status === 'curing' || pile.status === 'active'}
				<details class="finish" open={pile.status === 'curing' && schedule.daysLeft === 0}>
					<summary>Finish the pile and record the batch</summary>
					<form method="POST" action="?/finish" use:enhance>
						{#if form?.finish}<div class="notice bad">{form.finish}</div>{/if}
						<div class="form-grid">
							<label class="field">
								<span>Finished on</span><input name="finishedOn" type="date" value={data.today} />
							</label>
							<label class="field">
								<span>Finished volume ({bulkVolumeUnit(system)})</span><input
									name="volume"
									inputmode="decimal"
									required
								/>
							</label>
							<label class="field">
								<span>Finished weight ({weightUnit(system)})</span><input
									name="weight"
									inputmode="decimal"
									required
								/><small>Estimate if you have no scale</small>
							</label>
						</div>
						<label class="checkbox"><input type="checkbox" name="screened" checked /> Screened</label>
						<label class="field"><span>Notes</span><textarea name="notes" rows="2"></textarea></label>
						<div class="form-actions"><button class="btn primary">Finish and make batch</button></div>
					</form>
				</details>
			{/if}
		</section>
	{/if}

	{#if pile.batch}
		<div class="notice ok">
			<Icon name="batch" />
			<div>
				<strong>Batch {pile.batch.code}</strong>
				<span class="small">
					{formatBulkVolume(pile.batch.volumeL, system)} · {formatWeight(pile.batch.weightKg, system)} · finished {formatDate(
						pile.batch.finishedOn
					)} · <a href="/batches">See batches</a>
				</span>
			</div>
		</div>
	{/if}

	<section class="card flush">
		<header class="list-head"><h2>Log</h2></header>
		{#if timeline.length === 0}
			<p class="empty">No readings or turns yet.</p>
		{:else}
			<ul class="timeline">
				{#each showAllLog ? timeline : timeline.slice(0, 12) as entry (entry.kind + entry.item.id)}
					<li>
						<span class="icon {entry.kind}">
							<Icon name={entry.kind === 'turn' ? 'turn' : 'thermometer'} size={16} />
						</span>
						<span class="what">
							{#if entry.kind === 'reading'}
								<strong>{formatTemperature(entry.item.tempC, system)}</strong>
								{#if 'position' in entry.item && entry.item.position}<span class="muted">
										· {entry.item.position}
									</span>{/if}
							{:else}
								<strong>Turned</strong>
								{#if 'moisture' in entry.item && entry.item.moisture}<span class="muted">
										· {entry.item.moisture === 'ok' ? 'moisture good' : `too ${entry.item.moisture}`}
									</span>{/if}
							{/if}
							{#if entry.item.note}<span class="muted"> · {entry.item.note}</span>{/if}
						</span>
						<span class="when small muted">
							{formatDateTime(entry.at, site.timezone)}{entry.item.recordedBy ? ` · ${entry.item.recordedBy}` : ''}
						</span>
						{#if canManage}
							<form method="POST" action={entry.kind === 'turn' ? '?/deleteTurn' : '?/deleteReading'} use:enhance>
								<input type="hidden" name="id" value={entry.item.id} />
								<button class="btn ghost small" aria-label="Delete this entry"><Icon name="trash" size={16} /></button>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
			{#if !showAllLog && timeline.length > 12}
				<button class="btn ghost small more-btn" onclick={() => (showAllLog = true)}>
					Show all {timeline.length} entries
				</button>
			{/if}
		{/if}
	</section>

	{#if pile.notes}
		<section class="card">
			<h2>Notes</h2>
			<p class="pre">{pile.notes}</p>
		</section>
	{/if}
	<p class="small muted">Dates are in {site.timezone}. Today is {formatDate(localDate(new Date(), site.timezone))}.</p>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.page-head {
		margin-bottom: 0;
	}
	.back {
		color: var(--ink-2);
		text-decoration: none;
	}
	.stat {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.stat .label {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink-2);
	}
	.stat .big {
		font-family: var(--font-display);
		font-size: 2rem;
		font-weight: 600;
		line-height: 1.1;
	}
	.stat .note {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 0.85rem;
		color: var(--ink-3);
	}
	.progress {
		height: 6px;
		border-radius: 999px;
		background: var(--surface-2);
		overflow: hidden;
		margin-top: 6px;
	}
	.progress span {
		display: block;
		height: 100%;
		background: var(--moss);
	}
	.two {
		grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
	}
	@media (max-width: 900px) {
		.two {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.more-btn {
		width: 100%;
		border-radius: 0;
		border-top: 1px solid var(--line);
		min-height: 44px;
	}
	.two {
		align-items: start;
	}
	.log,
	.edit {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.log h2 {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.log .form-actions {
		margin-top: 0;
	}
	.hint {
		margin-top: 12px;
	}
	.lifecycle {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.lifecycle .row {
		align-items: center;
	}
	.lifecycle input[type='date'] {
		width: auto;
	}
	.grow {
		flex: 1 1 260px;
		color: var(--ink-2);
	}
	.finish summary {
		cursor: pointer;
		font-weight: 600;
	}
	.finish form {
		display: flex;
		flex-direction: column;
		gap: 12px;
		margin-top: 12px;
	}
	.notice div {
		display: flex;
		flex-direction: column;
	}
	.list-head {
		padding: 16px 18px 8px;
	}
	.timeline {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.timeline li {
		display: grid;
		grid-template-columns: 28px 1fr auto auto;
		align-items: center;
		gap: 10px;
		padding: 8px 12px 8px 18px;
		border-top: 1px solid var(--line);
	}
	.timeline .icon {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: var(--bad-wash);
		color: var(--bad);
	}
	.timeline .icon.turn {
		background: var(--info-wash);
		color: var(--info);
	}
	.pre {
		white-space: pre-wrap;
	}
	@media (max-width: 600px) {
		.timeline li {
			grid-template-columns: 28px 1fr auto;
		}
		.timeline .when {
			grid-column: 2;
		}
	}
</style>
