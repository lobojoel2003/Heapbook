import { error } from '@sveltejs/kit';
import { reportToCsv } from '#lib/reports/csv.ts';
import { getTemplate } from '#lib/reports/templates/index.ts';
import { hasRole } from '#lib/server/auth.ts';
import { buildDataset, reportPeriod } from '#lib/server/reports.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params, url }) => {
	if (!hasRole(locals.user, 'coordinator')) error(403, 'Coordinators and admins can export reports.');
	const site = locals.site;
	if (!site) error(404, 'No site.');
	const template = getTemplate(params.template);
	if (!template) error(404, 'No such report.');
	const { from, to } = reportPeriod(site, url);
	const doc = template.build(await buildDataset(site, from, to));
	return new Response(reportToCsv(doc), {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="heapbook-${template.id}-${from}-to-${to}.csv"`
		}
	});
};
