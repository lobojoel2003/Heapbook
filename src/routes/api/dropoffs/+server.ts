import { error, json } from '@sveltejs/kit';
import { DropoffError, listDropoffs, recordDropoffs, todayTotals, type DropoffInput } from '#lib/server/dropoffs.ts';
import { todayIn } from '#lib/dates.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.site) error(404, 'No site.');
	const today = todayIn(locals.site.timezone);
	const [totals, entries] = await Promise.all([
		todayTotals(locals.site),
		listDropoffs(locals.site, { from: today, to: today, limit: 50 })
	]);
	return json({ totals, entries }, { headers: { 'cache-control': 'no-store' } });
};

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.site || !locals.user) error(401, 'Sign in first.');
	let body: { dropoffs?: DropoffInput[] } & Partial<DropoffInput>;
	try {
		body = await request.json();
	} catch {
		error(400, 'Send JSON.');
	}
	const inputs = Array.isArray(body.dropoffs) ? body.dropoffs : [body as DropoffInput];
	try {
		const accepted = await recordDropoffs(locals.site, locals.user.id, inputs);
		const totals = await todayTotals(locals.site);
		return json({ accepted, totals }, { status: 201 });
	} catch (e) {
		if (e instanceof DropoffError) return json({ message: e.message, accepted: [] }, { status: 422 });
		throw e;
	}
};
