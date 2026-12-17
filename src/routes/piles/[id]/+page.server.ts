import { error, fail, redirect } from '@sveltejs/kit';
import { todayIn } from '#lib/dates.ts';
import { PILE_METHODS, type PileMethod } from '#lib/piles.ts';
import { requireRole } from '#lib/server/auth.ts';
import { bool, isoDate, localDateTime, number, oneOf, optionalNumber, optionalText, text } from '#lib/server/forms.ts';
import {
	addReading,
	addTurn,
	advancePile,
	deleteReading,
	deleteTurn,
	finishPile,
	getPile,
	updatePile
} from '#lib/server/piles.ts';
import { bulkVolumeToL, temperatureToC, weightToKg } from '#lib/units.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const site = locals.site;
	if (!site) redirect(303, '/settings');
	const pile = await getPile(site, Number(params.id));
	if (!pile) error(404, 'Pile not found.');
	return { title: pile.code, pile, today: todayIn(site.timezone) };
};

function pileId(params: { id: string }) {
	const id = Number(params.id);
	if (!Number.isInteger(id)) error(404, 'Pile not found.');
	return id;
}

export const actions: Actions = {
	reading: async ({ request, locals, params }) => {
		const user = requireRole(locals, 'volunteer');
		const site = locals.site!;
		const form = await request.formData();
		const temp = number(form, 'temp');
		const takenAt = localDateTime(text(form, 'date'), text(form, 'time'), site.timezone) ?? new Date();
		if (!Number.isFinite(temp)) return fail(400, { reading: 'Enter the temperature.' });
		const tempC = temperatureToC(temp, site.unitSystem);
		if (tempC < -40 || tempC > 100) return fail(400, { reading: 'That temperature looks wrong.' });
		if (takenAt.getTime() > Date.now() + 10 * 60_000) return fail(400, { reading: 'That time is in the future.' });
		const depth = optionalNumber(form, 'depth');
		await addReading(
			site,
			pileId(params),
			{
				takenAt,
				tempC: Math.round(tempC * 100) / 100,
				probeDepthCm:
					depth === null ? null : site.unitSystem === 'imperial' ? Math.round(depth * 2.54 * 10) / 10 : depth,
				position: optionalText(form, 'position', 80),
				note: optionalText(form, 'note', 500)
			},
			user.id
		);
		return { saved: 'reading' };
	},
	deleteReading: async ({ request, locals, params }) => {
		requireRole(locals, 'coordinator');
		const form = await request.formData();
		await deleteReading(locals.site!, pileId(params), number(form, 'id'));
		return { saved: 'deleted' };
	},
	turn: async ({ request, locals, params }) => {
		const user = requireRole(locals, 'volunteer');
		const site = locals.site!;
		const form = await request.formData();
		const turnedAt = localDateTime(text(form, 'date'), text(form, 'time'), site.timezone) ?? new Date();
		if (turnedAt.getTime() > Date.now() + 10 * 60_000) return fail(400, { turn: 'That time is in the future.' });
		await addTurn(
			site,
			pileId(params),
			{
				turnedAt,
				moisture: oneOf(form, 'moisture', ['dry', 'ok', 'wet', ''] as const, '') || null,
				note: optionalText(form, 'note', 500)
			},
			user.id
		);
		return { saved: 'turn' };
	},
	deleteTurn: async ({ request, locals, params }) => {
		requireRole(locals, 'coordinator');
		const form = await request.formData();
		await deleteTurn(locals.site!, pileId(params), number(form, 'id'));
		return { saved: 'deleted' };
	},
	advance: async ({ request, locals, params }) => {
		requireRole(locals, 'coordinator');
		const site = locals.site!;
		const form = await request.formData();
		const to = oneOf(form, 'to', ['active', 'curing'] as const, 'active');
		const on = isoDate(form, 'on') ?? todayIn(site.timezone);
		const ok = await advancePile(site, pileId(params), to, on);
		if (!ok) return fail(400, { status: 'The pile is not at that step any more. Reload the page.' });
		return { saved: 'status' };
	},
	finish: async ({ request, locals, params }) => {
		requireRole(locals, 'coordinator');
		const site = locals.site!;
		const form = await request.formData();
		const volume = number(form, 'volume');
		const weight = number(form, 'weight');
		if (!(volume >= 0) || !(weight >= 0))
			return fail(400, { finish: 'Enter the finished volume and weight (0 if unknown).' });
		const batchId = await finishPile(site, pileId(params), {
			finishedOn: isoDate(form, 'finishedOn') ?? todayIn(site.timezone),
			volumeL: bulkVolumeToL(volume, site.unitSystem),
			weightKg: weightToKg(weight, site.unitSystem),
			screened: bool(form, 'screened'),
			notes: optionalText(form, 'notes', 2000)
		});
		if (!batchId) return fail(400, { finish: 'This pile is already finished.' });
		redirect(303, '/batches');
	},
	update: async ({ request, locals, params }) => {
		requireRole(locals, 'coordinator');
		const form = await request.formData();
		const input = {
			code: text(form, 'code', 40),
			method: oneOf(form, 'method', PILE_METHODS.map((m) => m.value) as PileMethod[], 'turned_bin'),
			location: optionalText(form, 'location', 120),
			activeDays: Math.round(number(form, 'activeDays')),
			cureDays: Math.round(number(form, 'cureDays')),
			notes: optionalText(form, 'notes', 2000)
		};
		if (!input.code || !(input.activeDays > 0) || !(input.cureDays > 0)) {
			return fail(400, { edit: 'Code, active days and curing days are required.' });
		}
		try {
			await updatePile(locals.site!, pileId(params), input);
		} catch (e) {
			if ((e as { code?: string }).code === '23505') return fail(400, { edit: `${input.code} is taken.` });
			throw e;
		}
		return { saved: 'pile' };
	}
};
