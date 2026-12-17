import { redirect } from '@sveltejs/kit';
import { addDays, todayIn } from '#lib/dates.ts';
import { countDropoffs, listDropoffs } from '#lib/server/dropoffs.ts';
import type { PageServerLoad } from './$types';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const PAGE = 100;

export const load: PageServerLoad = async ({ locals, url }) => {
	const site = locals.site;
	if (!site) redirect(303, '/settings');
	const today = todayIn(site.timezone);
	const from = ISO.test(url.searchParams.get('from') ?? '') ? url.searchParams.get('from')! : addDays(today, -29);
	const to = ISO.test(url.searchParams.get('to') ?? '') ? url.searchParams.get('to')! : today;
	const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
	const [rows, summary] = await Promise.all([
		listDropoffs(site, { from, to, limit: PAGE, offset: (page - 1) * PAGE, includeVoided: true }),
		countDropoffs(site, from, to)
	]);
	return { title: 'Drop-off log', from, to, page, pageSize: PAGE, rows, summary };
};
