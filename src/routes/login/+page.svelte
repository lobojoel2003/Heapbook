<script lang="ts">
	import { enhance } from '$app/forms';
	import Logo from '#lib/components/Logo.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
	let busy = $state(false);
</script>

<div class="auth">
	<div class="panel card">
		<Logo size={40} />
		<div>
			<h1>Sign in</h1>
			<p class="muted">Drop-offs, piles and reports for your compost site.</p>
		</div>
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
			{#if form?.message}<div class="notice bad" role="alert">{form.message}</div>{/if}
			<label class="field">
				<span>Email</span>
				<input name="email" type="email" autocomplete="username" required value={form?.email ?? ''} />
			</label>
			<label class="field">
				<span>Password</span>
				<input name="password" type="password" autocomplete="current-password" required />
			</label>
			<button class="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
		</form>
		<p class="small muted">Forgot your password? Ask a site admin to set a new one in Settings → People.</p>
	</div>
</div>

<style>
	.auth {
		min-height: 100vh;
		display: grid;
		place-items: center;
		padding: 32px 16px;
		background:
			radial-gradient(1200px 500px at 10% -10%, var(--moss-wash), transparent 60%),
			radial-gradient(900px 400px at 110% 110%, var(--warn-wash), transparent 60%);
	}
	.panel {
		width: min(420px, 100%);
		display: flex;
		flex-direction: column;
		gap: 18px;
		padding: 28px;
	}
	form {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
</style>
