import { error, redirect } from '@sveltejs/kit';
import { getTemplate } from '#lib/reports/templates/index.ts';
import { requireRole } from '#lib/server/auth.ts';
import { buildDataset, reportPeriod, saveReportRun } from '#lib/server/reports.ts';
import type { Actions, PageServerLoad } from './$types';

async function build(locals: App.Locals, templateId: string, url: URL) {
	requireRole(locals, 'coordinator');
	const site = locals.site;
	if (!site) redirect(303, '/settings');
	const template = getTemplate(templateId);
	if (!template) error(404, 'No such report.');
	const { from, to } = reportPeriod(site, url);
	return template.build(await buildDataset(site, from, to));
}

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const doc = await build(locals, params.template, url);
	return { title: doc.title, doc, query: url.search };
};

export const actions: Actions = {
	save: async ({ locals, params, url }) => {
		const doc = await build(locals, params.template, url);
		const id = await saveReportRun(locals.site!, doc, locals.user!.id);
		redirect(303, `/reports/saved/${id}`);
	}
};
