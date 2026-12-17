<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { connectScale, isBluetoothSupported, type ScaleConnection } from '#lib/ble/scale.ts';
	import { formatTime } from '#lib/dates.ts';
	import { enqueue, flush, pending as pendingQueue, type QueuedDropoff } from '#lib/offline/queue.ts';
	import { estimateWeightKg, formatNumber, formatWeight, weightToKg, weightUnit, weightValue } from '#lib/units.ts';
	import { uuid } from '#lib/uuid.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	type Entry = PageProps['data']['entries'][number];
	type Totals = PageProps['data']['totals'];

	const site = $derived(data.site!);
	const system = $derived(site.unitSystem);
	const unit = $derived(weightUnit(system));

	let serverTotals = $state<Totals>({ date: '', totalKg: 0, count: 0, byMaterial: [] });
	let entries = $state<Entry[]>([]);
	$effect.pre(() => {
		serverTotals = data.totals;
		entries = data.entries;
	});

	let queued = $state<QueuedDropoff[]>([]);
	let online = $state(true);
	let live = $state(false);

	let materialId = $state(0);
	$effect.pre(() => {
		if (!data.materials.some((m) => m.id === materialId)) materialId = data.materials[0]?.id ?? 0;
	});
	const material = $derived(data.materials.find((m) => m.id === materialId));

	let mode = $state<'container' | 'scale' | 'manual'>('container');
	let fill = $state(1);
	let count = $state(1);
	let source = $state('resident');
	let contamination = $state('none');
	let note = $state('');
	let manualWeight = $state('');

	let scale = $state<ScaleConnection | null>(null);
	let reading = $state<{ kg: number; stable: boolean } | null>(null);
	let scaleError = $state('');
	let bluetooth = $state(false);

	let toast = $state<{ text: string; id: string; error?: boolean } | null>(null);
	let toastTimer: ReturnType<typeof setTimeout>;

	const pendingKg = $derived(queued.reduce((a, q) => a + q.estimatedKg, 0));
	const totalKg = $derived(serverTotals.totalKg + pendingKg);
	const totalCount = $derived(serverTotals.count + queued.length);

	const FILLS = [
		{ value: 0.25, label: '¼' },
		{ value: 0.5, label: '½' },
		{ value: 0.75, label: '¾' },
		{ value: 1, label: 'Full' }
	];
	const SOURCES = [
		['resident', 'Resident'],
		['business', 'Business'],
		['school', 'School'],
		['institution', 'Institution'],
		['hauler', 'Hauler'],
		['event', 'Event'],
		['other', 'Other']
	];

	function showToast(text: string, id: string, error = false) {
		toast = { text, id, error };
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => (toast = null), 6000);
	}

	async function refreshQueue() {
		try {
			queued = await pendingQueue();
		} catch {
			queued = [];
		}
	}

	async function refreshEntries() {
		try {
			const res = await fetch('/api/dropoffs', { cache: 'no-store' });
			if (!res.ok) return;
			const body = (await res.json()) as { totals: Totals; entries: Entry[] };
			serverTotals = body.totals;
			entries = body.entries;
		} catch {
			/* offline: keep what we have */
		}
	}

	async function sync() {
		const sent = await flush();
		await refreshQueue();
		if (sent > 0) await refreshEntries();
	}

	async function log(
		input: Omit<QueuedDropoff, 'id' | 'receivedAt' | 'source' | 'contamination' | 'note'>,
		label: string
	) {
		const item: QueuedDropoff = {
			...input,
			id: uuid(),
			receivedAt: new Date().toISOString(),
			source,
			contamination,
			note: note.trim() || null
		};
		await enqueue(item);
		await refreshQueue();
		showToast(
			`${label} · ${input.method === 'container' ? '≈' : ''}${formatWeight(item.estimatedKg, system)}`,
			item.id
		);
		note = '';
		contamination = 'none';
		await sync();
	}

	function logContainer(c: (typeof data.containers)[number]) {
		if (!material) return;
		const n = count * fill;
		const kg = estimateWeightKg(c.volumeL * n, material.densityKgM3);
		const amount = `${n === 1 ? '' : `${howMany(n)} × `}${c.name}`;
		log(
			{
				materialId: material.id,
				method: 'container',
				containerId: c.id,
				containerCount: n,
				weightKg: null,
				estimatedKg: kg
			},
			`${material.name}: ${amount}`
		);
		count = 1;
		fill = 1;
	}

	function logWeight(kg: number, method: 'scale' | 'manual') {
		if (!material || !(kg > 0)) return;
		log(
			{ materialId: material.id, method, containerId: null, containerCount: null, weightKg: kg, estimatedKg: kg },
			`${material.name}: ${method === 'scale' ? 'weighed' : 'typed'}`
		);
	}

	function submitManual(event: SubmitEvent) {
		event.preventDefault();
		const v = Number(manualWeight.replace(',', '.'));
		if (!(v > 0)) return;
		logWeight(weightToKg(v, system), 'manual');
		manualWeight = '';
	}

	async function undo(id: string) {
		toast = null;
		const queuedItem = queued.find((q) => q.id === id);
		if (queuedItem) {
			const { remove } = await import('#lib/offline/queue.ts');
			await remove(id);
			await refreshQueue();
			return;
		}
		const res = await fetch(`/api/dropoffs/${id}`, { method: 'DELETE' });
		if (res.ok) {
			const body = (await res.json()) as { totals: Totals };
			serverTotals = body.totals;
			entries = entries.filter((e) => e.id !== id);
		} else {
			showToast('Could not undo that drop-off. Try again when online.', id, true);
		}
	}

	async function connect() {
		scaleError = '';
		try {
			scale = await connectScale(
				(r) => (reading = { kg: r.kg, stable: r.stable }),
				() => {
					scale = null;
					reading = null;
				}
			);
			mode = 'scale';
		} catch (e) {
			const message = e instanceof Error ? e.message : String(e);
			if (!/cancel/i.test(message)) scaleError = message;
		}
	}

	onMount(() => {
		online = navigator.onLine;
		bluetooth = isBluetoothSupported();
		refreshQueue().then(sync);

		const goOnline = () => {
			online = true;
			sync();
		};
		const goOffline = () => (online = false);
		window.addEventListener('online', goOnline);
		window.addEventListener('offline', goOffline);
		const timer = setInterval(sync, 20_000);

		const events = new EventSource('/api/stream');
		events.addEventListener('open', () => (live = true));
		events.addEventListener('error', () => (live = false));
		events.addEventListener('total', (e) => {
			live = true;
			const t = JSON.parse((e as MessageEvent).data) as Totals;
			const changed = t.count !== serverTotals.count || Math.abs(t.totalKg - serverTotals.totalKg) > 0.001;
			serverTotals = t;
			if (changed) refreshEntries();
		});

		return () => {
			window.removeEventListener('online', goOnline);
			window.removeEventListener('offline', goOffline);
			clearInterval(timer);
			events.close();
			scale?.disconnect();
		};
	});

	const materialName = (id: number) => data.materials.find((m) => m.id === id)?.name ?? 'Material';
	const FRACTIONS: Record<number, string> = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
	const howMany = (n: number | null) => {
		const v = n ?? 1;
		const whole = Math.floor(v);
		const part = FRACTIONS[Math.round((v - whole) * 100) / 100];
		return part ? `${whole || ''}${part}` : formatNumber(v, 2);
	};
	let showAll = $state(false);
	const LIMIT = 8;
	const visibleEntries = $derived(showAll ? entries : entries.slice(0, Math.max(0, LIMIT - queued.length)));
</script>

<div class="page dropoff">
	<section class="hero card" aria-live="polite">
		<div class="hero-top">
			<span class="label">
				Today · {new Date(`${serverTotals.date || new Date().toISOString().slice(0, 10)}T12:00:00Z`).toLocaleDateString(
					'en-US',
					{ timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }
				)}
			</span>
			{#if !online}
				<span class="badge warn-badge"><Icon name="offline" size={14} /> Offline · saved on this device</span>
			{:else if live}
				<span class="badge ok"><span class="pulse"></span> Live</span>
			{/if}
		</div>
		<div class="total">
			<span class="value num" data-testid="today-total">
				{formatNumber(weightValue(totalKg, system), weightValue(totalKg, system) < 100 ? 1 : 0)}
			</span>
			<span class="unit">{unit}</span>
		</div>
		<div class="hero-foot">
			<span>{totalCount} drop-off{totalCount === 1 ? '' : 's'}</span>
			{#if queued.length}<span class="queued">{queued.length} waiting to sync</span>{/if}
			{#if data.pile}<span>going into <a href="/piles/{data.pile.id}">{data.pile.code}</a></span>{/if}
		</div>
		{#if serverTotals.byMaterial.length > 1}
			<div class="by-material">
				{#each serverTotals.byMaterial as m (m.materialId)}
					<span>
						<span class="swatch" style:background="var(--series-{m.colorSlot})"></span>{m.name}
						{formatWeight(m.weightKg, system)}
					</span>
				{/each}
			</div>
		{/if}
	</section>

	{#if data.materials.length === 0}
		<div class="notice warn">Add a material in Settings before logging drop-offs.</div>
	{:else}
		<section class="card controls">
			<div class="chips" role="radiogroup" aria-label="Material">
				{#each data.materials as m (m.id)}
					<button
						type="button"
						role="radio"
						aria-checked={m.id === materialId}
						class="chip"
						class:on={m.id === materialId}
						onclick={() => (materialId = m.id)}
					>
						<span class="swatch" style:background="var(--series-{m.colorSlot})"></span>{m.name}
					</button>
				{/each}
			</div>

			<div class="modes" role="tablist" aria-label="How to measure">
				<button
					role="tab"
					aria-selected={mode === 'container'}
					class:on={mode === 'container'}
					onclick={() => (mode = 'container')}
				>
					<Icon name="bucket" size={18} /> Bucket
				</button>
				<button
					role="tab"
					aria-selected={mode === 'scale'}
					class:on={mode === 'scale'}
					onclick={() => (mode = 'scale')}
				>
					<Icon name="bluetooth" size={18} /> Scale
				</button>
				<button
					role="tab"
					aria-selected={mode === 'manual'}
					class:on={mode === 'manual'}
					onclick={() => (mode = 'manual')}
				>
					<Icon name="scale" size={18} /> Typed
				</button>
			</div>

			{#if mode === 'container'}
				<div class="fill-row">
					<div class="seg" role="radiogroup" aria-label="How full">
						{#each FILLS as f (f.value)}
							<button
								type="button"
								role="radio"
								aria-checked={fill === f.value}
								class:on={fill === f.value}
								onclick={() => (fill = f.value)}
							>
								{f.label}
							</button>
						{/each}
					</div>
					<div class="stepper" aria-label="How many">
						<button
							type="button"
							aria-label="Fewer"
							onclick={() => (count = Math.max(1, count - 1))}
							disabled={count <= 1}
						>
							−
						</button>
						<span class="num">× {count}</span>
						<button type="button" aria-label="More" onclick={() => (count = Math.min(50, count + 1))}>+</button>
					</div>
				</div>
				<div class="containers">
					{#each data.containers as c (c.id)}
						<button type="button" class="container-btn" onclick={() => logContainer(c)}>
							<Icon name="bucket" size={28} />
							<span class="name">{c.name}</span>
							{#if material}
								<span class="est num">
									≈ {formatWeight(estimateWeightKg(c.volumeL * fill * count, material.densityKgM3), system)}
								</span>
							{/if}
						</button>
					{/each}
				</div>
			{:else if mode === 'scale'}
				<div class="scale">
					{#if scale}
						<p class="small muted">Connected to {scale.name}</p>
						<div class="reading" class:unstable={reading && !reading.stable}>
							<span class="value num">{reading ? formatNumber(weightValue(reading.kg, system), 1) : '—'}</span>
							<span class="unit">{unit}</span>
						</div>
						<div class="row">
							<button
								class="btn primary big"
								disabled={!reading || reading.kg <= 0}
								onclick={() => reading && logWeight(reading.kg, 'scale')}
							>
								<Icon name="check" /> Record {reading ? formatWeight(reading.kg, system) : ''}
							</button>
							<button class="btn" onclick={() => scale?.disconnect()}>Disconnect</button>
						</div>
					{:else if bluetooth}
						<p>Connect a Bluetooth scale that uses the standard Weight Scale service, or a UART text scale.</p>
						<button class="btn primary big" onclick={connect}><Icon name="bluetooth" /> Connect scale</button>
						{#if scaleError}<p class="notice bad small">{scaleError}</p>{/if}
					{:else}
						<div class="notice info small">
							<Icon name="info" />
							<span>
								This browser cannot reach Bluetooth scales. Use Chrome or Edge on Android, Windows, macOS or ChromeOS
								over HTTPS, or type the weight instead.
							</span>
						</div>
					{/if}
				</div>
			{:else}
				<form class="manual" onsubmit={submitManual}>
					<label class="field">
						<span>Weight ({unit})</span>
						<input
							inputmode="decimal"
							autocomplete="off"
							placeholder="0.0"
							bind:value={manualWeight}
							aria-label="Weight in {unit}"
						/>
					</label>
					<button class="btn primary big" disabled={!(Number(manualWeight.replace(',', '.')) > 0)}>
						<Icon name="check" /> Record
					</button>
				</form>
			{/if}

			<details class="more">
				<summary>Who dropped off, contamination, note</summary>
				<div class="stack">
					<div class="chips small-chips" role="radiogroup" aria-label="Source">
						{#each SOURCES as [value, label] (value)}
							<button
								type="button"
								role="radio"
								aria-checked={source === value}
								class="chip"
								class:on={source === value}
								onclick={() => (source = value)}
							>
								{label}
							</button>
						{/each}
					</div>
					<div class="chips small-chips" role="radiogroup" aria-label="Contamination">
						{#each [['none', 'Clean'], ['low', 'Some contamination'], ['high', 'Heavy contamination']] as [value, label] (value)}
							<button
								type="button"
								role="radio"
								aria-checked={contamination === value}
								class="chip"
								class:on={contamination === value}
								onclick={() => (contamination = value)}
							>
								{label}
							</button>
						{/each}
					</div>
					<label class="field">
						<span>Note for the next drop-off</span>
						<input bind:value={note} maxlength="500" placeholder="e.g. café on Main St" />
					</label>
				</div>
			</details>
		</section>
	{/if}

	<section class="card flush">
		<header class="list-head spread">
			<h2>Today’s drop-offs</h2>
			<a class="small" href="/dropoffs">Full log →</a>
		</header>
		{#if entries.length === 0 && queued.length === 0}
			<p class="empty">Nothing logged yet today.</p>
		{:else}
			<ul class="entries">
				{#each queued.toReversed() as q (q.id)}
					<li class="pending">
						<span class="time">{formatTime(q.receivedAt, site.timezone)}</span>
						<span class="what">{materialName(q.materialId)}<small>Waiting to sync</small></span>
						<span class="num">{q.method === 'container' ? '≈ ' : ''}{formatWeight(q.estimatedKg, system)}</span>
						<button class="btn ghost small" aria-label="Undo" onclick={() => undo(q.id)}>
							<Icon name="undo" size={16} />
						</button>
					</li>
				{/each}
				{#each visibleEntries as e (e.id)}
					<li>
						<span class="time">{formatTime(e.receivedAt, site.timezone)}</span>
						<span class="what">
							<span><span class="swatch" style:background="var(--series-{e.colorSlot})"></span> {e.materialName}</span>
							<small>
								{e.method === 'container'
									? `${howMany(e.containerCount)} × ${e.containerName}`
									: e.method === 'scale'
										? 'Bluetooth scale'
										: 'Typed weight'}
								{#if e.recordedBy}· {e.recordedBy}{/if}
							</small>
						</span>
						<span class="num">{e.estimated ? '≈ ' : ''}{formatWeight(e.weightKg, system)}</span>
						<button class="btn ghost small" aria-label="Void this drop-off" onclick={() => undo(e.id)}>
							<Icon name="undo" size={16} />
						</button>
					</li>
				{/each}
			</ul>
			{#if !showAll && entries.length > visibleEntries.length}
				<button class="btn ghost small more-btn" onclick={() => (showAll = true)}>
					Show {entries.length - visibleEntries.length} more
				</button>
			{/if}
		{/if}
	</section>
</div>

{#if toast}
	<div class="toast" class:error={toast.error} role="status">
		<span>{toast.text}</span>
		{#if !toast.error}<button class="btn small" onclick={() => toast && undo(toast.id)}>Undo</button>{/if}
	</div>
{/if}

<style>
	.dropoff {
		max-width: 760px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.hero {
		background: linear-gradient(135deg, var(--moss-strong), var(--moss));
		color: var(--on-moss);
		border: 0;
	}
	@media (prefers-color-scheme: dark) {
		.hero {
			background: linear-gradient(135deg, #24391f, #2f4a28);
			color: var(--ink);
		}
	}
	.hero-top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px;
	}
	.hero-top .label {
		font-weight: 600;
		color: inherit;
		opacity: 0.85;
	}
	.total {
		display: flex;
		align-items: baseline;
		gap: 10px;
		margin: 6px 0 2px;
	}
	.total .value {
		font-family: var(--font-display);
		font-size: clamp(3.4rem, 2rem + 8vw, 5.5rem);
		font-weight: 600;
		line-height: 1;
		letter-spacing: -0.03em;
	}
	.total .unit {
		font-size: 1.5rem;
		font-weight: 600;
		opacity: 0.85;
	}
	.hero-foot {
		display: flex;
		gap: 14px;
		flex-wrap: wrap;
		font-weight: 500;
		opacity: 0.92;
	}
	.hero-foot a {
		color: inherit;
		font-weight: 700;
	}
	.queued {
		font-weight: 700;
	}
	.by-material {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 16px;
		margin-top: 10px;
		font-size: 0.85rem;
		opacity: 0.9;
	}
	.by-material > span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.by-material .swatch {
		outline: 1.5px solid rgb(255 255 255 / 70%);
	}
	.hero .badge {
		background: rgb(255 255 255 / 18%);
		color: inherit;
	}
	.pulse {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: #9fd07f;
		animation: pulse 2s ease-in-out infinite;
	}
	@keyframes pulse {
		50% {
			opacity: 0.3;
		}
	}
	.controls {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		padding: 0 16px;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		background: var(--surface);
		color: var(--ink);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}
	.chip.on {
		background: var(--ink);
		border-color: var(--ink);
		color: var(--surface);
	}
	.small-chips .chip {
		min-height: 36px;
		font-size: 0.875rem;
		padding: 0 12px;
	}
	.modes {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		background: var(--surface-2);
		border-radius: 12px;
		padding: 4px;
		gap: 4px;
	}
	.modes button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: 42px;
		border: 0;
		border-radius: 9px;
		background: transparent;
		font: inherit;
		font-weight: 600;
		color: var(--ink-2);
		cursor: pointer;
	}
	.modes button.on {
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow);
	}
	.fill-row {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
	}
	.seg {
		display: inline-flex;
		border: 1px solid var(--line-strong);
		border-radius: 999px;
		overflow: hidden;
	}
	.seg button {
		min-width: 56px;
		min-height: 42px;
		border: 0;
		background: var(--surface);
		font: inherit;
		font-weight: 600;
		color: var(--ink-2);
		cursor: pointer;
	}
	.seg button + button {
		border-left: 1px solid var(--line);
	}
	.seg button.on {
		background: var(--moss-wash);
		color: var(--moss-strong);
	}
	.stepper {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.stepper button {
		width: 42px;
		height: 42px;
		border-radius: 50%;
		border: 1px solid var(--line-strong);
		background: var(--surface);
		font-size: 1.3rem;
		cursor: pointer;
		color: var(--ink);
	}
	.stepper span {
		min-width: 48px;
		text-align: center;
		font-weight: 700;
	}
	.containers {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
		gap: 10px;
	}
	.container-btn {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: 120px;
		padding: 14px 10px;
		border-radius: var(--radius);
		border: 1px solid var(--line-strong);
		background: var(--surface);
		color: var(--moss-strong);
		font: inherit;
		cursor: pointer;
		transition:
			transform 80ms ease,
			background 120ms ease;
	}
	.container-btn:hover {
		background: var(--moss-wash);
	}
	.container-btn:active {
		transform: scale(0.97);
	}
	.container-btn .name {
		color: var(--ink);
		font-weight: 700;
	}
	.container-btn .est {
		color: var(--ink-2);
		font-size: 0.85rem;
	}
	.scale {
		display: flex;
		flex-direction: column;
		gap: 12px;
		align-items: flex-start;
	}
	.reading {
		display: flex;
		align-items: baseline;
		gap: 8px;
	}
	.reading .value {
		font-family: var(--font-display);
		font-size: 4rem;
		font-weight: 600;
		line-height: 1;
	}
	.reading.unstable {
		opacity: 0.5;
	}
	.big {
		min-height: 52px;
		padding: 0 24px;
		font-size: 1.05rem;
	}
	.manual {
		display: flex;
		gap: 12px;
		align-items: end;
	}
	.manual .field {
		flex: 1;
	}
	.manual input {
		font-size: 1.4rem;
		font-weight: 600;
		min-height: 52px;
	}
	.more summary {
		cursor: pointer;
		font-weight: 600;
		color: var(--ink-2);
		font-size: 0.925rem;
	}
	.more .stack {
		margin-top: 12px;
	}
	.list-head {
		padding: 16px 18px 8px;
	}
	.entries {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.entries li {
		display: grid;
		grid-template-columns: 72px 1fr auto auto;
		align-items: center;
		gap: 10px;
		padding: 10px 12px 10px 18px;
		border-top: 1px solid var(--line);
	}
	.entries li.pending {
		background: var(--warn-wash);
	}
	.entries .time {
		color: var(--ink-3);
		font-size: 0.85rem;
		font-variant-numeric: tabular-nums;
	}
	.entries .what {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.entries .what > span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-weight: 600;
	}
	.entries small {
		color: var(--ink-3);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.entries .num {
		font-weight: 700;
	}
	.more-btn {
		width: 100%;
		border-radius: 0;
		border-top: 1px solid var(--line);
		min-height: 44px;
	}
	.warn-badge {
		background: var(--warn-wash) !important;
		color: var(--warn) !important;
	}
	.toast {
		position: fixed;
		left: 50%;
		bottom: calc(var(--nav-h) + 16px + env(safe-area-inset-bottom));
		transform: translateX(-50%);
		z-index: 40;
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 10px 10px 10px 18px;
		border-radius: 999px;
		background: var(--ink);
		color: var(--surface);
		box-shadow: var(--shadow);
		font-weight: 600;
		max-width: calc(100vw - 24px);
	}
	.toast.error {
		background: var(--bad);
	}
	.toast .btn {
		background: transparent;
		color: inherit;
		border-color: color-mix(in srgb, currentColor 40%, transparent);
	}
	@media (min-width: 821px) {
		.toast {
			bottom: 24px;
		}
	}
	@media (max-width: 600px) {
		.dropoff {
			padding: 12px 12px 24px;
			gap: 12px;
		}
		.hero {
			padding: 14px 16px;
		}
		.total .value {
			font-size: 3.4rem;
		}
		.total .unit {
			font-size: 1.2rem;
		}
		.hero-foot {
			font-size: 0.9rem;
			gap: 10px;
		}
		.by-material {
			margin-top: 6px;
			font-size: 0.8rem;
		}
		.controls {
			padding: 14px;
			gap: 12px;
		}
		.controls > .chips {
			flex-wrap: nowrap;
			overflow-x: auto;
			scrollbar-width: none;
			margin: 0 -14px;
			padding: 0 14px;
		}
		.controls > .chips .chip {
			flex: none;
			min-height: 40px;
			padding: 0 14px;
		}
		.modes button {
			font-size: 0.9rem;
			min-height: 40px;
		}
		.fill-row {
			flex-wrap: nowrap;
		}
		.seg button {
			min-width: 44px;
			min-height: 40px;
		}
		.stepper button {
			width: 40px;
			height: 40px;
		}
		.stepper span {
			min-width: 36px;
		}
		.containers {
			grid-template-columns: repeat(3, 1fr);
			gap: 8px;
		}
		.container-btn {
			min-height: 96px;
			padding: 10px 6px;
			font-size: 0.875rem;
		}
	}
</style>
