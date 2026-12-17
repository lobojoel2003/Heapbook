import { redirect } from '@sveltejs/kit';
import { dashboard } from '#lib/server/dashboard.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.site) redirect(303, '/settings');
	return { title: 'Dashboard', ...(await dashboard(locals.site)) };
};
