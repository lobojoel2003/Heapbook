import { error, json } from '@sveltejs/kit';
import { todayTotals, voidDropoff } from '#lib/server/dropoffs.ts';
import type { RequestHandler } from './$types';

/** Voids a drop-off. The row stays, marked void, so the log keeps a trail. */
export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.site || !locals.user) error(401, 'Sign in first.');
	const ok = await voidDropoff(locals.site.id, params.id, locals.user.id);
	if (!ok) error(404, 'That drop-off was not found or is already void.');
	return json({ totals: await todayTotals(locals.site) });
};
