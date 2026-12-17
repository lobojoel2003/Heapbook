import { redirect } from '@sveltejs/kit';
import { todayIn } from '#lib/dates.ts';
import { stateRule } from '#lib/reports/state-rules.ts';
import { templatesForState } from '#lib/reports/templates/index.ts';
import { requireRole } from '#lib/server/auth.ts';
import { listReportRuns } from '#lib/server/reports.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireRole(locals, 'coordinator');
	const site = locals.site;
	if (!site) redirect(303, '/settings');
	const today = todayIn(site.timezone);
	const year = Number(today.slice(0, 4));
	const rule = stateRule(site.state);
	return {
		title: 'Reports',
		today,
		templates: templatesForState(site.state).map(({ id, kind, name, description }) => ({
			id,
			kind,
			name,
			description
		})),
		periods: [
			{ label: `${year - 1} (full year)`, from: `${year - 1}-01-01`, to: `${year - 1}-12-31` },
			{ label: `${year} to date`, from: `${year}-01-01`, to: today },
			{ label: 'Last 12 months', from: `${year - 1}-${today.slice(5, 7)}-01`, to: today }
		],
		rule: rule ? { state: rule.state, agency: rule.agency, citation: rule.citation } : null,
		runs: await listReportRuns(site)
	};
};
