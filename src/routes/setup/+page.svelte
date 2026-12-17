<script lang="ts">
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import Logo from '#lib/components/Logo.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
	let timezone = $state('America/New_York');
	const zones =
		typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['America/New_York'];

	onMount(() => {
		timezone = form?.values?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? timezone;
	});
</script>

<div class="auth">
	<div class="panel card">
		<Logo size={40} />
		<h1>Set up your compost site</h1>
		<p class="muted">You will be the first admin. You can add more sites, materials and volunteers after.</p>

		<form
			method="POST"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					await update({ reset: false });
					busy = false;
				};
			}}
		>
			<fieldset>
				<legend>Your site</legend>
				<label class="field">
					<span>Site name</span>
					<input
						name="siteName"
						required
						placeholder="Maple Street Community Compost"
						value={form?.values?.siteName ?? ''}
					/>
					{#if form?.errors?.siteName}<small class="error">{form.errors.siteName}</small>{/if}
				</label>
				<div class="form-grid">
					<label class="field">
						<span>City</span>
						<input name="city" value={form?.values?.city ?? ''} />
					</label>
					<label class="field">
						<span>State</span>
						<select name="state" required>
							{#each data.states as [code, name] (code)}
								<option value={code} selected={(form?.values?.state ?? 'NY') === code}>{name}</option>
							{/each}
						</select>
					</label>
				</div>
				<div class="form-grid">
					<label class="field">
						<span>Timezone</span>
						<select name="timezone" bind:value={timezone}>
							{#each zones as z (z)}<option value={z}>{z}</option>{/each}
						</select>
					</label>
					<label class="field">
						<span>Units</span>
						<select name="unitSystem">
							<option value="imperial">Pounds, gallons, °F</option>
							<option value="metric" selected={form?.values?.unitSystem === 'metric'}>Kilograms, litres, °C</option>
						</select>
					</label>
				</div>
			</fieldset>

			<fieldset>
				<legend>Your account</legend>
				<label class="field">
					<span>Name</span>
					<input name="name" autocomplete="name" required value={form?.values?.name ?? ''} />
					{#if form?.errors?.name}<small class="error">{form.errors.name}</small>{/if}
				</label>
				<label class="field">
					<span>Email</span>
					<input name="email" type="email" autocomplete="email" required value={form?.values?.email ?? ''} />
					{#if form?.errors?.email}<small class="error">{form.errors.email}</small>{/if}
				</label>
				<label class="field">
					<span>Password</span>
					<input name="password" type="password" autocomplete="new-password" minlength="10" required />
					{#if form?.errors?.password}<small class="error">{form.errors.password}</small>{:else}<small>
							At least 10 characters.
						</small>{/if}
				</label>
			</fieldset>

			<button class="btn primary wide" disabled={busy}>{busy ? 'Setting up…' : 'Create site'}</button>
		</form>
	</div>
</div>

<style>
	.auth {
		min-height: 100vh;
		display: grid;
		place-items: center;
		padding: 32px 16px;
	}
	.panel {
		width: min(560px, 100%);
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 28px;
	}
	form {
		display: flex;
		flex-direction: column;
		gap: 18px;
		margin-top: 8px;
	}
	fieldset {
		border: 0;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	legend {
		font-family: var(--font-display);
		font-weight: 600;
		font-size: 1.05rem;
		margin-bottom: 8px;
	}
	.wide {
		width: 100%;
	}
	.error {
		color: var(--bad) !important;
	}
</style>
