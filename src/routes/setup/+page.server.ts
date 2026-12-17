import { fail, redirect } from '@sveltejs/kit';
import { createSession, setSessionCookie } from '#lib/server/auth.ts';
import { sql } from '#lib/server/db.ts';
import { US_STATES } from '#lib/server/defaults.ts';
import { isValidTimezone, number, oneOf, optionalText, text } from '#lib/server/forms.ts';
import { createSite } from '#lib/server/sites.ts';
import { createUser, userCount } from '#lib/server/users.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	if ((await userCount()) > 0) redirect(303, '/login');
	return { title: 'Set up Heapbook', states: US_STATES };
};

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		if ((await userCount()) > 0) redirect(303, '/login');
		const form = await request.formData();
		const values = {
			siteName: text(form, 'siteName', 120),
			city: optionalText(form, 'city', 120),
			state: text(form, 'state', 2).toUpperCase(),
			timezone: text(form, 'timezone', 64),
			unitSystem: oneOf(form, 'unitSystem', ['imperial', 'metric'] as const, 'imperial'),
			name: text(form, 'name', 120),
			email: text(form, 'email', 200)
		};
		const password = text(form, 'password', 200);
		const errors: Record<string, string> = {};
		if (!values.siteName) errors.siteName = 'Name your site.';
		if (!/^[A-Z]{2}$/.test(values.state)) errors.state = 'Pick a state.';
		if (!isValidTimezone(values.timezone)) errors.timezone = 'Pick a timezone.';
		if (!values.name) errors.name = 'Add your name.';
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = 'Enter an email address.';
		if (password.length < 10) errors.password = 'Use at least 10 characters.';
		if (Object.keys(errors).length) return fail(400, { values, errors });

		const activeDays = number(form, 'activeDays');
		const userId = await sql.begin(async (tx) => {
			// Serialize first-run setup so two browsers cannot both create the first admin.
			await tx`lock table users in share row exclusive mode`;
			const [{ n }] = await tx<{ n: number }[]>`select count(*)::int as n from users`;
			if (n > 0) return null;
			await createSite(
				{
					name: values.siteName,
					address: null,
					city: values.city,
					state: values.state,
					postalCode: null,
					timezone: values.timezone,
					unitSystem: values.unitSystem,
					registrationNumber: null,
					defaultActiveDays: Number.isFinite(activeDays) && activeDays > 0 ? activeDays : 30,
					defaultCureDays: 60
				},
				tx as unknown as typeof sql
			);
			return createUser(
				{ email: values.email, name: values.name, role: 'admin', password },
				tx as unknown as typeof sql
			);
		});
		if (userId === null) redirect(303, '/login');
		const session = await createSession(userId);
		setSessionCookie(cookies, session.token, session.expiresAt, url.protocol === 'https:');
		redirect(303, '/dropoff');
	}
};
