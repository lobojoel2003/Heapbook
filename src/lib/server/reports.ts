import { error } from '@sveltejs/kit';
import { daysOfMonthWithin, monthsBetween, todayIn } from '../dates.ts';
import { pfrpProgress, type PileMethod } from '../piles.ts';
import type { ReportDataset, ReportDocument } from '../reports/types.ts';
import { sql } from './db.ts';
import type { Site } from './sites.ts';

/** Gathers everything a report template needs for one site and period (inclusive dates). */
export async function buildDataset(site: Site, start: string, end: string): Promise<ReportDataset> {
	const tz = site.timezone;
	const inPeriod = sql`d.site_id = ${site.id} and d.voided_at is null
		and (d.received_at at time zone ${tz})::date between ${start} and ${end}`;

	const [
		materials,
		monthRows,
		weeks,
		sources,
		[counts],
		contamination,
		piles,
		batches,
		distributions,
		[residues],
		[volunteers]
	] = await Promise.all([
		sql<ReportDataset['materials']>`
				select m.name, m.kind, m.color_slot,
					sum(d.weight_kg)::float8 as weight_kg,
					sum(coalesce(d.volume_l, d.weight_kg / m.density_kg_m3 * 1000))::float8 as volume_l,
					coalesce(sum(d.weight_kg) filter (where d.estimated), 0)::float8 as estimated_kg,
					count(*)::int as count
				from dropoffs d join materials m on m.id = d.material_id
				where ${inPeriod}
				group by m.id order by m.sort, m.id`,
		sql<Omit<ReportDataset['months'][number], 'days'>[]>`
				select to_char((d.received_at at time zone ${tz})::date, 'YYYY-MM') as month,
					coalesce(sum(d.weight_kg) filter (where m.kind = 'food_scraps'), 0)::float8 as food_scraps_kg,
					coalesce(sum(coalesce(d.volume_l, d.weight_kg / m.density_kg_m3 * 1000))
						filter (where m.kind = 'food_scraps'), 0)::float8 as food_scraps_l,
					coalesce(sum(d.weight_kg) filter (where m.kind <> 'food_scraps'), 0)::float8 as other_kg,
					count(*)::int as count
				from dropoffs d join materials m on m.id = d.material_id
				where ${inPeriod}
				group by 1 order by 1`,
		sql<ReportDataset['weeks']>`
				select date_trunc('week', (d.received_at at time zone ${tz})::date)::date as week_start,
					sum(d.weight_kg)::float8 as food_scraps_kg,
					sum(coalesce(d.volume_l, d.weight_kg / m.density_kg_m3 * 1000))::float8 as food_scraps_l
				from dropoffs d join materials m on m.id = d.material_id
				where ${inPeriod} and m.kind = 'food_scraps'
				group by 1 order by 1`,
		sql<ReportDataset['sources']>`
				select d.source, sum(d.weight_kg)::float8 as weight_kg, count(*)::int as count
				from dropoffs d where ${inPeriod}
				group by 1 order by 2 desc`,
		sql<{ dropoffCount: number; activeDays: number }[]>`
				select count(*)::int as dropoff_count,
					count(distinct (d.received_at at time zone ${tz})::date)::int as active_days
				from dropoffs d where ${inPeriod}`,
		sql<{ contamination: 'none' | 'low' | 'high'; n: number }[]>`
				select d.contamination, count(*)::int as n from dropoffs d where ${inPeriod} group by 1`,
		sql<{ id: number; method: PileMethod; builtOn: string; finishedOn: string | null; inputKg: number }[]>`
				select p.id, p.method, p.built_on, p.finished_on,
					coalesce((select sum(weight_kg) from dropoffs where pile_id = p.id and voided_at is null), 0)::float8 as input_kg
				from piles p
				where p.site_id = ${site.id} and p.built_on <= ${end}
					and (p.finished_on is null or p.finished_on >= ${start})`,
		sql<ReportDataset['batches']>`
				select code, finished_on, volume_l, weight_kg from batches
				where site_id = ${site.id} and finished_on between ${start} and ${end}
				order by finished_on, id`,
		sql<ReportDataset['distributions']>`
				select d.use, sum(d.volume_l)::float8 as volume_l, sum(d.weight_kg)::float8 as weight_kg,
					count(*)::int as count
				from distributions d join batches b on b.id = d.batch_id
				where b.site_id = ${site.id} and d.distributed_on between ${start} and ${end}
				group by 1 order by 2 desc`,
		sql<{ weightKg: number; destinations: string[] }[]>`
				select coalesce(sum(weight_kg), 0)::float8 as weight_kg,
					coalesce(array_agg(distinct destination) filter (where destination is not null), '{}') as destinations
				from residues where site_id = ${site.id} and recorded_on between ${start} and ${end}`,
		sql<{ shifts: number; people: number; hours: number }[]>`
				select count(*)::int as shifts, coalesce(sum(people), 0)::int as people,
					coalesce(sum(people * hours), 0)::float8 as hours
				from volunteer_hours where site_id = ${site.id} and worked_on between ${start} and ${end}`
	]);

	// Fill months with no drop-offs so tables and charts show the whole period.
	const byMonth = new Map(monthRows.map((m) => [m.month, m]));
	const months = monthsBetween(start, end).map((month) => ({
		...(byMonth.get(month) ?? { month, foodScrapsKg: 0, foodScrapsL: 0, otherKg: 0, count: 0 }),
		days: daysOfMonthWithin(month, start, end)
	}));

	const finishedInPeriod = piles.filter((p) => p.finishedOn && p.finishedOn >= start && p.finishedOn <= end);
	let pfrpMet = 0;
	if (finishedInPeriod.length > 0) {
		const ids = finishedInPeriod.map((p) => p.id);
		const [readings, turns] = await Promise.all([
			sql<{ pileId: number; date: string; tempC: number }[]>`
				select pile_id, (taken_at at time zone ${tz})::date as date, temp_c
				from temperature_readings where pile_id in ${sql(ids)}`,
			sql<{ pileId: number; date: string }[]>`
				select pile_id, (turned_at at time zone ${tz})::date as date
				from turns where pile_id in ${sql(ids)}`
		]);
		for (const p of finishedInPeriod) {
			const progress = pfrpProgress(
				p.method,
				readings.filter((r) => r.pileId === p.id),
				turns.filter((t) => t.pileId === p.id).map((t) => t.date)
			);
			if (progress.met) pfrpMet += 1;
		}
	}
	const onHand = piles.filter((p) => !p.finishedOn || p.finishedOn > end);

	const contaminationCounts = { none: 0, low: 0, high: 0 };
	for (const c of contamination) contaminationCounts[c.contamination] = c.n;

	return {
		site: {
			name: site.name,
			address: site.address,
			city: site.city,
			state: site.state,
			postalCode: site.postalCode,
			registrationNumber: site.registrationNumber,
			timezone: site.timezone,
			unitSystem: site.unitSystem
		},
		period: { start, end },
		generatedAt: new Date().toISOString(),
		materials,
		months,
		weeks,
		sources,
		dropoffCount: counts.dropoffCount,
		activeDays: counts.activeDays,
		contamination: contaminationCounts,
		piles: {
			started: piles.filter((p) => p.builtOn >= start).length,
			finished: finishedInPeriod.length,
			pfrpMet,
			onHand: onHand.length,
			onHandInputKg: onHand.reduce((a, p) => a + p.inputKg, 0)
		},
		batches,
		distributions,
		residues: { weightKg: residues.weightKg, destinations: residues.destinations },
		volunteers
	};
}

export interface ReportRun {
	id: number;
	template: string;
	periodStart: string;
	periodEnd: string;
	generatedAt: Date;
	generatedBy: string | null;
	title: string;
}

export async function saveReportRun(site: Site, doc: ReportDocument, userId: number): Promise<number> {
	const [row] = await sql<{ id: number }[]>`
		insert into report_runs (site_id, template, period_start, period_end, generated_by, document)
		values (${site.id}, ${doc.templateId}, ${doc.period.start}, ${doc.period.end}, ${userId}, ${sql.json(JSON.parse(JSON.stringify(doc)))})
		returning id`;
	return row.id;
}

export async function listReportRuns(site: Site, limit = 20): Promise<ReportRun[]> {
	return sql<ReportRun[]>`
		select r.id, r.template, r.period_start, r.period_end, r.generated_at, u.name as generated_by,
			r.document->>'title' as title
		from report_runs r left join users u on u.id = r.generated_by
		where r.site_id = ${site.id}
		order by r.generated_at desc limit ${limit}`;
}

export async function getReportRun(site: Site, id: number): Promise<ReportDocument | undefined> {
	const [row] = await sql<{ document: ReportDocument }[]>`
		select document from report_runs where id = ${id} and site_id = ${site.id}`;
	return row?.document;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The report period from ?from=&to=, defaulting to last calendar year. */
export function reportPeriod(site: Site, url: URL): { from: string; to: string } {
	const today = todayIn(site.timezone);
	const from = url.searchParams.get('from') ?? '';
	const to = url.searchParams.get('to') ?? '';
	const year = Number(today.slice(0, 4)) - 1;
	const p = {
		from: ISO_DATE.test(from) ? from : `${year}-01-01`,
		to: ISO_DATE.test(to) ? to : `${year}-12-31`
	};
	if (p.from > p.to) error(400, 'The start date is after the end date.');
	return p;
}
