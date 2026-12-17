import { error } from '@sveltejs/kit';
import { requireRole } from '#lib/server/auth.ts';
import { getReportRun } from '#lib/server/reports.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	requireRole(locals, 'coordinator');
	const doc = locals.site ? await getReportRun(locals.site, Number(params.id)) : undefined;
	if (!doc) error(404, 'Saved report not found.');
	return { title: doc.title, doc };
};
