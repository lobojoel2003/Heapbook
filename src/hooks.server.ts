import { redirect } from '@sveltejs/kit';
import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit/hooks';
import { SESSION_COOKIE, SITE_COOKIE, setSessionCookie, validateSession } from '#lib/server/auth.ts';
import { runMigrations } from '#lib/server/migrations.ts';
import { listSites } from '#lib/server/sites.ts';
import { userCount } from '#lib/server/users.ts';

export const init: ServerInit = async () => {
	if (process.env.MIGRATE_ON_START !== 'false') {
		const applied = await runMigrations();
		if (applied.length) console.log(`[heapbook] applied ${applied.length} migration(s)`);
	}
};

const PUBLIC_PATHS = ['/login', '/setup', '/api/health'];

let setupDone = false;

export const handle: Handle = async ({ event, resolve }) => {
	const { cookies, url, locals } = event;
	locals.user = null;
	locals.site = null;
	locals.sites = [];

	const token = cookies.get(SESSION_COOKIE);
	if (token) {
		const session = await validateSession(token);
		if (session) {
			locals.user = session.user;
			setSessionCookie(cookies, token, session.expiresAt, url.protocol === 'https:');
		} else {
			cookies.delete(SESSION_COOKIE, { path: '/' });
		}
	}

	const path = url.pathname;
	const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`));

	if (!setupDone) setupDone = (await userCount()) > 0;
	if (!setupDone && path !== '/setup' && path !== '/api/health') redirect(303, '/setup');

	if (locals.user) {
		locals.sites = await listSites();
		const wanted = Number(cookies.get(SITE_COOKIE));
		locals.site = locals.sites.find((s) => s.id === wanted) ?? locals.sites[0] ?? null;
	} else if (!isPublic) {
		if (path.startsWith('/api/')) {
			return new Response(JSON.stringify({ message: 'Sign in first.' }), {
				status: 401,
				headers: { 'content-type': 'application/json' }
			});
		}
		const next = path === '/' ? '' : `?next=${encodeURIComponent(path + url.search)}`;
		redirect(303, `/login${next}`);
	}

	const response = await resolve(event);
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	response.headers.set('x-frame-options', 'DENY');
	response.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
	return response;
};

export const handleError: HandleServerError = ({ kind, error }) => {
	if (kind === 'unknown') {
		console.error('[heapbook]', error);
		return { message: 'Something went wrong on the server.' };
	}
};
