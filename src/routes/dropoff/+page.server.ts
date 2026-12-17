import { redirect } from '@sveltejs/kit';
import { todayIn } from '#lib/dates.ts';
import { sql } from '#lib/server/db.ts';
import { listDropoffs, todayTotals } from '#lib/server/dropoffs.ts';
import { listContainers, listMaterials } from '#lib/server/sites.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const site = locals.site;
	if (!site) redirect(303, '/settings');
	const today = todayIn(site.timezone);
	const [materials, containers, totals, entries, [pile]] = await Promise.all([
		listMaterials(site.id, true),
		listContainers(site.id, true),
		todayTotals(site),
		listDropoffs(site, { from: today, to: today, limit: 50 }),
		sql<{ id: number; code: string }[]>`
			select id, code from piles where site_id = ${site.id} and status = 'building'
			order by built_on desc, id desc limit 1`
	]);
	return {
		title: 'Drop-off',
		materials: materials.map(({ id, name, kind, densityKgM3, colorSlot }) => ({
			id,
			name,
			kind,
			densityKgM3,
			colorSlot
		})),
		containers: containers.map(({ id, name, volumeL }) => ({ id, name, volumeL })),
		totals,
		entries,
		pile: pile ?? null
	};
};
