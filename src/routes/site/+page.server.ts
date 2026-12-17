import { redirect } from '@sveltejs/kit';
import { SITE_COOKIE } from '#lib/server/auth.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => redirect(303, '/');

export const actions: Actions = {
	default: async ({ request, cookies, locals, url }) => {
		const form = await request.formData();
		const id = Number(form.get('siteId'));
		if (locals.sites.some((s) => s.id === id)) {
			cookies.set(SITE_COOKIE, String(id), {
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				secure: url.protocol === 'https:',
				maxAge: 60 * 60 * 24 * 365
			});
		}
		redirect(
			303,
			request.headers.get('referer')?.startsWith(url.origin) ? new URL(request.headers.get('referer')!).pathname : '/'
		);
	}
};
