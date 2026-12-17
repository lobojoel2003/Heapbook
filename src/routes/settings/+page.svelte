<script lang="ts">
	import { enhance } from '$app/forms';
	import { densityUnit, densityValue, formatNumber, volumeUnit, volumeValue } from '#lib/units.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const site = $derived(data.site);
	const system = $derived(site?.unitSystem ?? 'imperial');
	const zones =
		typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['America/New_York'];
	const KINDS = [
		['food_scraps', 'Food scraps'],
		['carbon', 'Carbon (browns)'],
		['yard_trim', 'Yard trimmings'],
		['other', 'Other']
	];
	const keep =
		() =>
		async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) =>
			update({ reset: false });
	const msg = (section: string) => (form?.section === section ? form : null);
</script>

{#snippet status(section: string)}
	{@const f = msg(section)}
	{#if f && 'message' in f && f.message}<div class="notice bad" role="alert">{f.message}</div>{/if}
	{#if f && 'saved' in f && f.saved}<div class="notice ok" role="status">Saved.</div>{/if}
{/snippet}

{#snippet siteFields(s: typeof site | null)}
	<div class="form-grid">
		<label class="field"><span>Name</span><input name="name" required value={s?.name ?? ''} /></label>
		<label class="field"><span>Street address</span><input name="address" value={s?.address ?? ''} /></label>
		<label class="field"><span>City</span><input name="city" value={s?.city ?? ''} /></label>
		<label class="field">
			<span>State</span>
			<select name="state">
				{#each data.states as [code, name] (code)}<option value={code} selected={(s?.state ?? 'NY') === code}>
						{name}
					</option>{/each}
			</select>
		</label>
		<label class="field"><span>ZIP code</span><input name="postalCode" value={s?.postalCode ?? ''} /></label>
		<label class="field">
			<span>Timezone</span>
			<select name="timezone">
				{#each zones as z (z)}<option value={z} selected={(s?.timezone ?? 'America/New_York') === z}>{z}</option>{/each}
			</select>
		</label>
		<label class="field">
			<span>Units</span>
			<select name="unitSystem">
				<option value="imperial" selected={s?.unitSystem !== 'metric'}>Pounds, gallons, °F</option>
				<option value="metric" selected={s?.unitSystem === 'metric'}>Kilograms, litres, °C</option>
			</select>
		</label>
		<label class="field">
			<span>State registration or permit no.</span><input
				name="registrationNumber"
				value={s?.registrationNumber ?? ''}
			/>
		</label>
		<label class="field">
			<span>Default active days</span><input
				name="defaultActiveDays"
				type="number"
				min="1"
				value={s?.defaultActiveDays ?? 30}
			/>
		</label>
		<label class="field">
			<span>Default curing days</span><input
				name="defaultCureDays"
				type="number"
				min="1"
				value={s?.defaultCureDays ?? 60}
			/>
		</label>
	</div>
{/snippet}

<div class="page">
	<div class="page-head">
		<div>
			<h1>Settings</h1>
			<p>{data.isAdmin ? 'Site details, materials, bucket sizes and people.' : 'Your account.'}</p>
		</div>
	</div>

	{#if data.isAdmin}
		<nav class="toc" aria-label="Sections">
			<a href="#site">Site</a><a href="#materials">Materials</a><a href="#containers">Containers</a><a href="#people">
				People
			</a><a href="#sites">Sites</a><a href="#account">Account</a>
		</nav>
	{/if}

	<div class="stack">
		{#if data.isAdmin && site}
			<section id="site" class="card">
				<h2>Site</h2>
				<form method="POST" action="?/site" use:enhance={keep}>
					{@render status('site')}
					{@render siteFields(site)}
					<div class="form-actions"><button class="btn primary">Save site</button></div>
				</form>
			</section>

			<section id="materials" class="card">
				<h2>Materials</h2>
				<p class="small muted">
					Density turns a bucket volume into a weight. Weigh a full bucket once and enter what you find to make every
					estimate better.
				</p>
				{@render status('materials')}
				<div class="rows">
					{#each data.materials as m (m.id)}
						<form method="POST" action="?/material" use:enhance={keep} class="item">
							<input type="hidden" name="id" value={m.id} />
							<span class="swatch big" style:background="var(--series-{m.colorSlot})"></span>
							<label class="field"><span>Name</span><input name="name" value={m.name} /></label>
							<label class="field">
								<span>Type</span>
								<select name="kind">
									{#each KINDS as [v, l] (v)}<option value={v} selected={m.kind === v}>{l}</option>{/each}
								</select>
							</label>
							<label class="field">
								<span>Density ({densityUnit(system)})</span><input
									name="density"
									inputmode="decimal"
									value={formatNumber(densityValue(m.densityKgM3, system), 0).replace(/,/g, '')}
								/>
							</label>
							<label class="field wide">
								<span>Source</span><input name="densitySource" value={m.densitySource ?? ''} />
							</label>
							<label class="checkbox"><input type="checkbox" name="active" checked={m.active} /> In use</label>
							<button class="btn small">Save</button>
						</form>
					{/each}
					<form method="POST" action="?/material" use:enhance class="item new">
						<span class="swatch big"></span>
						<label class="field"><span>New material</span><input name="name" placeholder="Coffee grounds" /></label>
						<label class="field">
							<span>Type</span>
							<select name="kind">
								{#each KINDS as [v, l] (v)}<option value={v}>{l}</option>{/each}
							</select>
						</label>
						<label class="field">
							<span>Density ({densityUnit(system)})</span><input name="density" inputmode="decimal" />
						</label>
						<label class="field wide">
							<span>Source</span><input name="densitySource" placeholder="Weighed on site" />
						</label>
						<span></span>
						<button class="btn small primary">Add</button>
					</form>
				</div>
			</section>

			<section id="containers" class="card">
				<h2>Containers</h2>
				<p class="small muted">The bucket and bin sizes volunteers tap on the drop-off screen.</p>
				{@render status('containers')}
				<div class="rows">
					{#each data.containers as c (c.id)}
						<form method="POST" action="?/container" use:enhance={keep} class="item container">
							<input type="hidden" name="id" value={c.id} />
							<label class="field"><span>Name</span><input name="name" value={c.name} /></label>
							<label class="field">
								<span>Size ({volumeUnit(system)})</span><input
									name="volume"
									inputmode="decimal"
									value={+volumeValue(c.volumeL, system).toFixed(2)}
								/>
							</label>
							<label class="checkbox"><input type="checkbox" name="active" checked={c.active} /> In use</label>
							<button class="btn small">Save</button>
						</form>
					{/each}
					<form method="POST" action="?/container" use:enhance class="item container new">
						<label class="field"><span>New container</span><input name="name" placeholder="3 gal pail" /></label>
						<label class="field">
							<span>Size ({volumeUnit(system)})</span><input name="volume" inputmode="decimal" />
						</label>
						<span></span>
						<button class="btn small primary">Add</button>
					</form>
				</div>
			</section>

			<section id="people" class="card">
				<h2>People</h2>
				{@render status('people')}
				<div class="users">
					<div class="user-row head" aria-hidden="true">
						<span>Name</span><span>Email</span><span>Role</span><span>Active</span><span>New password</span><span
						></span>
					</div>
					{#each data.users as u (u.id)}
						<form method="POST" action="?/updateUser" use:enhance={keep} class="user-row">
							<input type="hidden" name="id" value={u.id} />
							<input name="name" value={u.name} aria-label="Name" />
							<span class="email">{u.email}</span>
							<select name="role" aria-label="Role">
								{#each data.roles as r (r.value)}<option value={r.value} selected={u.role === r.value}>
										{r.label}
									</option>{/each}
							</select>
							<label class="checkbox">
								<input type="checkbox" name="active" checked={u.active} aria-label="Active" />
							</label>
							<input
								name="password"
								type="password"
								autocomplete="new-password"
								placeholder="Leave blank"
								aria-label="New password"
							/>
							<button class="btn small">Save</button>
						</form>
					{/each}
				</div>
				<form method="POST" action="?/addUser" use:enhance class="add-user">
					<h3>Add a person</h3>
					<div class="form-grid">
						<label class="field"><span>Name</span><input name="name" required /></label>
						<label class="field"><span>Email</span><input name="email" type="email" required /></label>
						<label class="field">
							<span>Role</span>
							<select name="role">
								{#each data.roles as r (r.value)}<option value={r.value}>{r.label}</option>{/each}
							</select>
						</label>
						<label class="field">
							<span>Starting password</span><input
								name="password"
								type="password"
								autocomplete="new-password"
								minlength="10"
								required
							/>
						</label>
					</div>
					<ul class="small muted roles">
						{#each data.roles as r (r.value)}<li><strong>{r.label}:</strong> {r.description}</li>{/each}
					</ul>
					<div class="form-actions"><button class="btn primary">Add person</button></div>
				</form>
			</section>

			<section id="sites" class="card">
				<h2>Add another site</h2>
				<p class="small muted">
					Each site keeps its own drop-offs, piles, materials and reports. Switch sites from the top bar.
				</p>
				<form method="POST" action="?/newSite" use:enhance>
					{@render status('sites')}
					{@render siteFields(null)}
					<div class="form-actions"><button class="btn primary">Add site</button></div>
				</form>
			</section>
		{/if}

		<section id="account" class="card">
			<h2>Your account</h2>
			<p class="small muted">Signed in as {data.user?.name} ({data.user?.email}), {data.user?.role}.</p>
			<form method="POST" action="?/password" use:enhance class="account">
				{@render status('account')}
				<div class="form-grid">
					<label class="field">
						<span>Current password</span><input
							name="current"
							type="password"
							autocomplete="current-password"
							required
						/>
					</label>
					<label class="field">
						<span>New password</span><input
							name="next"
							type="password"
							autocomplete="new-password"
							minlength="10"
							required
						/>
					</label>
				</div>
				<div class="form-actions"><button class="btn primary">Change password</button></div>
			</form>
		</section>
	</div>
</div>

<style>
	.toc {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
		margin-bottom: 16px;
		position: sticky;
		top: 58px;
		z-index: 5;
	}
	.toc a {
		padding: 6px 14px;
		border-radius: 999px;
		background: var(--surface);
		border: 1px solid var(--line);
		color: var(--ink-2);
		font-weight: 600;
		font-size: 0.875rem;
		text-decoration: none;
	}
	section {
		scroll-margin-top: 110px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.rows {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.item {
		display: grid;
		grid-template-columns: 18px 1.2fr 1fr 0.8fr 1.6fr 96px 76px;
		gap: 10px;
		align-items: end;
		padding-bottom: 10px;
		border-bottom: 1px solid var(--line);
	}
	.item.container {
		grid-template-columns: 2fr 1fr 96px 76px;
	}
	.item .checkbox {
		min-height: 44px;
	}
	.item.new {
		border-bottom: 0;
	}
	.swatch.big {
		width: 18px;
		height: 18px;
		margin-bottom: 13px;
	}
	.users {
		display: flex;
		flex-direction: column;
	}
	.user-row {
		display: grid;
		grid-template-columns: 1.2fr 1.4fr 1fr 52px 1.2fr 76px;
		gap: 10px;
		align-items: center;
		padding: 8px 0;
		border-bottom: 1px solid var(--line);
	}
	.user-row.head {
		font-size: 0.78rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--ink-2);
		font-weight: 600;
		padding-top: 0;
	}
	.email {
		overflow: hidden;
		text-overflow: ellipsis;
		color: var(--ink-2);
	}
	.add-user {
		display: flex;
		flex-direction: column;
		gap: 12px;
		margin-top: 12px;
		padding-top: 16px;
		border-top: 1px solid var(--line);
	}
	.roles {
		margin: 0;
		padding-left: 18px;
	}
	@media (max-width: 860px) {
		.item,
		.item.container,
		.user-row {
			grid-template-columns: 1fr 1fr;
		}
		.user-row.head {
			display: none;
		}
		.item .swatch,
		.item > span:empty {
			display: none;
		}
		.wide {
			grid-column: 1 / -1;
		}
	}
</style>
