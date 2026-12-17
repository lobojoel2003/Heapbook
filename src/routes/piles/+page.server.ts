import { fail, redirect } from '@sveltejs/kit';
import { todayIn } from '#lib/dates.ts';
import { PILE_METHODS, type PileMethod, type PileStatus } from '#lib/piles.ts';
import { requireRole } from '#lib/server/auth.ts';
import { isoDate, number, oneOf, optionalText, text } from '#lib/server/forms.ts';
import { createPile, listPiles, nextPileCode } from '#lib/server/piles.ts';
import type { Actions, PageServerLoad } from './$types';

const STATUSES = ['building', 'active', 'curing', 'finished'] as const;

export const load: PageServerLoad = async ({ locals, url }) => {
	const site = locals.site;
	if (!site) redirect(303, '/settings');
	const today = todayIn(site.timezone);
	const param = url.searchParams.get('status') ?? 'open';
	const status = (STATUSES as readonly string[]).includes(param) || param === 'all' ? param : 'open';
	const filter: PileStatus[] | undefined =
		status === 'all' ? undefined : status === 'open' ? ['building', 'active', 'curing'] : [status as PileStatus];
	return {
		title: 'Piles',
		today,
		status,
		piles: await listPiles(site, filter),
		next: {
			code: await nextPileCode(site.id, today.slice(0, 4)),
			activeDays: site.defaultActiveDays,
			cureDays: site.defaultCureDays
		}
	};
};

export const actions: Actions = {
	create: async ({ request, locals }) => {
		requireRole(locals, 'coordinator');
		const site = locals.site!;
		const form = await request.formData();
		const input = {
			code: text(form, 'code', 40),
			method: oneOf(form, 'method', PILE_METHODS.map((m) => m.value) as PileMethod[], 'turned_bin'),
			location: optionalText(form, 'location', 120),
			builtOn: isoDate(form, 'builtOn') ?? todayIn(site.timezone),
			activeDays: Math.round(number(form, 'activeDays')),
			cureDays: Math.round(number(form, 'cureDays')),
			notes: optionalText(form, 'notes', 2000)
		};
		if (!input.code) return fail(400, { message: 'Give the pile a code or name.' });
		if (!(input.activeDays > 0 && input.cureDays > 0)) {
			return fail(400, { message: 'Active and curing days must be more than zero.' });
		}
		try {
			const id = await createPile(site, input);
			redirect(303, `/piles/${id}`);
		} catch (e) {
			if ((e as { code?: string }).code === '23505') {
				return fail(400, { message: `A pile called ${input.code} already exists.` });
			}
			throw e;
		}
	}
};
