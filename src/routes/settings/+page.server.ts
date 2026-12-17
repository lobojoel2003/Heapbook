import { fail } from '@sveltejs/kit';
import { ROLES, hasRole, requireRole, verifyPassword, type Role } from '#lib/server/auth.ts';
import { sql } from '#lib/server/db.ts';
import { US_STATES } from '#lib/server/defaults.ts';
import { bool, isValidTimezone, number, oneOf, optionalText, text } from '#lib/server/forms.ts';
import {
	createSite,
	listContainers,
	listMaterials,
	saveContainer,
	saveMaterial,
	updateSite
} from '#lib/server/sites.ts';
import { activeAdminCount, createUser, findUserByEmail, listUsers, updateUser } from '#lib/server/users.ts';
import { densityToKgM3, volumeToL } from '#lib/units.ts';
import type { Actions, PageServerLoad } from './$types';

const KINDS = ['food_scraps', 'carbon', 'yard_trim', 'other'] as const;
const ROLE_VALUES = ROLES.map((r) => r.value) as Role[];

export const load: PageServerLoad = async ({ locals }) => {
	const user = requireRole(locals, 'volunteer');
	const isAdmin = hasRole(user, 'admin');
	const site = locals.site;
	return {
		title: 'Settings',
		isAdmin,
		states: US_STATES,
		roles: ROLES,
		materials: site ? await listMaterials(site.id) : [],
		containers: site ? await listContainers(site.id) : [],
		users: isAdmin ? await listUsers() : []
	};
};

function siteInput(form: FormData) {
	return {
		name: text(form, 'name', 120),
		address: optionalText(form, 'address', 200),
		city: optionalText(form, 'city', 120),
		state: text(form, 'state', 2).toUpperCase(),
		postalCode: optionalText(form, 'postalCode', 20),
		timezone: text(form, 'timezone', 64),
		unitSystem: oneOf(form, 'unitSystem', ['imperial', 'metric'] as const, 'imperial'),
		registrationNumber: optionalText(form, 'registrationNumber', 80),
		defaultActiveDays: Math.round(number(form, 'defaultActiveDays')),
		defaultCureDays: Math.round(number(form, 'defaultCureDays'))
	};
}

function siteProblem(s: ReturnType<typeof siteInput>): string | null {
	if (!s.name) return 'The site needs a name.';
	if (!/^[A-Z]{2}$/.test(s.state)) return 'Pick a state.';
	if (!isValidTimezone(s.timezone)) return 'Pick a valid timezone.';
	if (!(s.defaultActiveDays > 0 && s.defaultCureDays > 0)) return 'Active and curing days must be more than zero.';
	return null;
}

export const actions: Actions = {
	site: async ({ request, locals }) => {
		requireRole(locals, 'admin');
		const input = siteInput(await request.formData());
		const problem = siteProblem(input);
		if (problem) return fail(400, { section: 'site', message: problem });
		await updateSite(locals.site!.id, input);
		return { section: 'site', saved: true };
	},
	newSite: async ({ request, locals }) => {
		requireRole(locals, 'admin');
		const input = siteInput(await request.formData());
		const problem = siteProblem(input);
		if (problem) return fail(400, { section: 'sites', message: problem });
		await sql.begin((tx) => createSite(input, tx as unknown as typeof sql));
		return { section: 'sites', saved: true };
	},
	material: async ({ request, locals }) => {
		requireRole(locals, 'admin');
		const site = locals.site!;
		const form = await request.formData();
		const density = number(form, 'density');
		const name = text(form, 'name', 80);
		if (!name || !(density > 0))
			return fail(400, { section: 'materials', message: 'A material needs a name and a density above zero.' });
		await saveMaterial(site.id, {
			id: number(form, 'id') || undefined,
			name,
			kind: oneOf(form, 'kind', KINDS, 'other'),
			densityKgM3: densityToKgM3(density, site.unitSystem),
			densitySource: optionalText(form, 'densitySource', 200),
			active: form.has('id') ? bool(form, 'active') : true
		});
		return { section: 'materials', saved: true };
	},
	container: async ({ request, locals }) => {
		requireRole(locals, 'admin');
		const site = locals.site!;
		const form = await request.formData();
		const volume = number(form, 'volume');
		const name = text(form, 'name', 80);
		if (!name || !(volume > 0))
			return fail(400, { section: 'containers', message: 'A container needs a name and a size above zero.' });
		await saveContainer(site.id, {
			id: number(form, 'id') || undefined,
			name,
			volumeL: volumeToL(volume, site.unitSystem),
			active: form.has('id') ? bool(form, 'active') : true
		});
		return { section: 'containers', saved: true };
	},
	addUser: async ({ request, locals }) => {
		requireRole(locals, 'admin');
		const form = await request.formData();
		const email = text(form, 'email', 200);
		const name = text(form, 'name', 120);
		const password = text(form, 'password', 200);
		if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
			return fail(400, { section: 'people', message: 'Add a name and a valid email.' });
		if (password.length < 10)
			return fail(400, { section: 'people', message: 'Starting passwords need at least 10 characters.' });
		if (await findUserByEmail(email))
			return fail(400, { section: 'people', message: `${email} already has an account.` });
		await createUser({ email, name, password, role: oneOf(form, 'role', ROLE_VALUES, 'volunteer') });
		return { section: 'people', saved: true };
	},
	updateUser: async ({ request, locals }) => {
		const me = requireRole(locals, 'admin');
		const form = await request.formData();
		const id = number(form, 'id');
		const role = oneOf(form, 'role', ROLE_VALUES, 'volunteer');
		const active = bool(form, 'active');
		const password = text(form, 'password', 200);
		if (password && password.length < 10)
			return fail(400, { section: 'people', message: 'New passwords need at least 10 characters.' });
		const [target] = await sql<{ role: Role; active: boolean }[]>`select role, active from users where id = ${id}`;
		if (!target) return fail(404, { section: 'people', message: 'No such person.' });
		const losingAdmin = target.role === 'admin' && target.active && (role !== 'admin' || !active);
		if (losingAdmin && (await activeAdminCount()) <= 1) {
			return fail(400, { section: 'people', message: 'Keep at least one active admin.' });
		}
		if (id === me.id && !active) return fail(400, { section: 'people', message: 'You cannot deactivate yourself.' });
		await updateUser(id, { name: text(form, 'name', 120) || 'Unnamed', role, active, password: password || undefined });
		return { section: 'people', saved: true };
	},
	password: async ({ request, locals }) => {
		const me = requireRole(locals, 'volunteer');
		const form = await request.formData();
		const current = text(form, 'current', 200);
		const next = text(form, 'next', 200);
		const user = await findUserByEmail(me.email);
		if (!user || !(await verifyPassword(current, user.passwordHash))) {
			return fail(400, { section: 'account', message: 'Your current password is not right.' });
		}
		if (next.length < 10) return fail(400, { section: 'account', message: 'Use at least 10 characters.' });
		await updateUser(me.id, { name: user.name, role: user.role, active: true, password: next });
		return { section: 'account', saved: true };
	}
};
