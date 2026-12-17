import { fail, redirect } from '@sveltejs/kit';
import { todayIn } from '#lib/dates.ts';
import { requireRole } from '#lib/server/auth.ts';
import { USES, addDistribution, deleteDistribution, listBatches } from '#lib/server/batches.ts';
import { isoDate, number, oneOf, optionalText, text } from '#lib/server/forms.ts';
import { bulkVolumeToL, weightToKg } from '#lib/units.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const site = locals.site;
	if (!site) redirect(303, '/settings');
	return { title: 'Batches', batches: await listBatches(site), today: todayIn(site.timezone) };
};

export const actions: Actions = {
	distribute: async ({ request, locals }) => {
		requireRole(locals, 'coordinator');
		const site = locals.site!;
		const form = await request.formData();
		const batchId = number(form, 'batchId');
		const recipient = text(form, 'recipient', 160);
		const volume = number(form, 'volume');
		const weight = number(form, 'weight');
		if (!recipient) return fail(400, { batchId, message: 'Who received the compost?' });
		if (!(volume >= 0) || !(weight >= 0))
			return fail(400, { batchId, message: 'Enter volume and weight (0 if unknown).' });
		const ok = await addDistribution(site, batchId, {
			distributedOn: isoDate(form, 'on') ?? todayIn(site.timezone),
			recipient,
			use: oneOf(form, 'use', USES, 'garden'),
			volumeL: bulkVolumeToL(volume, site.unitSystem),
			weightKg: weightToKg(weight, site.unitSystem),
			note: optionalText(form, 'note', 500)
		});
		if (!ok) return fail(404, { batchId, message: 'Batch not found.' });
		return { batchId, saved: true };
	},
	deleteDistribution: async ({ request, locals }) => {
		requireRole(locals, 'coordinator');
		const form = await request.formData();
		await deleteDistribution(locals.site!, number(form, 'id'));
		return { saved: true };
	}
};
