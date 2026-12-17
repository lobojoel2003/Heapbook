import { fail } from '@sveltejs/kit';
import { todayIn } from '#lib/dates.ts';
import { requireRole } from '#lib/server/auth.ts';
import { isoDate, number, optionalText, text } from '#lib/server/forms.ts';
import { addResidue, addShift, deleteResidue, deleteShift, listResidues, listShifts } from '#lib/server/records.ts';
import { weightToKg } from '#lib/units.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireRole(locals, 'coordinator');
	const site = locals.site!;
	const [residues, shifts] = await Promise.all([listResidues(site), listShifts(site)]);
	return { title: 'Records', residues, shifts, today: todayIn(site.timezone) };
};

export const actions: Actions = {
	residue: async ({ request, locals }) => {
		requireRole(locals, 'coordinator');
		const site = locals.site!;
		const form = await request.formData();
		const weight = number(form, 'weight');
		const destination = text(form, 'destination', 160);
		if (!(weight > 0) || !destination) return fail(400, { residue: 'Enter a weight and where it went.' });
		await addResidue(site, {
			recordedOn: isoDate(form, 'on') ?? todayIn(site.timezone),
			weightKg: weightToKg(weight, site.unitSystem),
			destination,
			note: optionalText(form, 'note', 500)
		});
		return { saved: 'residue' };
	},
	shift: async ({ request, locals }) => {
		requireRole(locals, 'coordinator');
		const site = locals.site!;
		const form = await request.formData();
		const people = Math.round(number(form, 'people'));
		const hours = number(form, 'hours');
		if (!(people > 0) || !(hours > 0) || hours > 24)
			return fail(400, { shift: 'Enter how many people and hours each.' });
		await addShift(site, {
			workedOn: isoDate(form, 'on') ?? todayIn(site.timezone),
			people,
			hours,
			note: optionalText(form, 'note', 500)
		});
		return { saved: 'shift' };
	},
	deleteResidue: async ({ request, locals }) => {
		requireRole(locals, 'coordinator');
		await deleteResidue(locals.site!, number(await request.formData(), 'id'));
	},
	deleteShift: async ({ request, locals }) => {
		requireRole(locals, 'coordinator');
		await deleteShift(locals.site!, number(await request.formData(), 'id'));
	}
};
