<script lang="ts">
	import { page } from '$app/state';
</script>

<div class="page">
	<div class="card box">
		<p class="code">{page.status}</p>
		<h1>{page.status === 404 ? 'Not here' : page.status === 403 ? 'Not allowed' : 'Something went wrong'}</h1>
		<p class="muted">{page.error?.message}</p>
		<a class="btn" href="/">Back to the dashboard</a>
	</div>
</div>

<style>
	.box {
		max-width: 480px;
		margin: 48px auto;
		display: flex;
		flex-direction: column;
		gap: 12px;
		align-items: flex-start;
	}
	.code {
		font-family: var(--font-display);
		font-size: 3rem;
		color: var(--series-1);
		line-height: 1;
	}
</style>
