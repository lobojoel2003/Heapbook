import { fail, redirect } from '@sveltejs/kit';
import { createSession, setSessionCookie, verifyPassword } from '#lib/server/auth.ts';
import { text } from '#lib/server/forms.ts';
import { findUserByEmail } from '#lib/server/users.ts';
import type { Actions, PageServerLoad } from './$types';

function safeNext(next: string | null): string {
	// Only same-site paths: no "//host" or "/\\host", which browsers treat as another origin.
	return next && /^\/(?![/\\])/.test(next) && !/[\\\s]/.test(next) ? next : '/dropoff';
}

export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.user) redirect(303, safeNext(url.searchParams.get('next')));
	return { title: 'Sign in' };
};

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		const form = await request.formData();
		const email = text(form, 'email', 200);
		const password = text(form, 'password', 200);
		const user = email ? await findUserByEmail(email) : undefined;
		const ok = user && user.active ? await verifyPassword(password, user.passwordHash) : false;
		if (!user || !ok) {
			return fail(400, { email, message: 'That email and password do not match an active account.' });
		}
		const session = await createSession(user.id);
		setSessionCookie(cookies, session.token, session.expiresAt, url.protocol === 'https:');
		redirect(303, safeNext(url.searchParams.get('next')));
	}
};
