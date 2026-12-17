import { pfrpProgress, type PfrpProgress, type PileMethod, type PileStatus } from '../piles.ts';
import { sql } from './db.ts';
import type { Site } from './sites.ts';

export interface PileSummary {
	id: number;
	code: string;
	method: PileMethod;
	status: PileStatus;
	location: string | null;
	builtOn: string;
	closedOn: string | null;
	curingStartedOn: string | null;
	finishedOn: string | null;
	activeDays: number;
	cureDays: number;
	notes: string | null;
	inputKg: number;
	inputCount: number;
	turnCount: number;
	lastTurnOn: string | null;
	lastReadingAt: Date | null;
	lastTempC: number | null;
	maxTempC: number | null;
	/** Recent readings for a sparkline: [local date, °C]. */
	recent: { date: string; tempC: number }[];
}

export interface Reading {
	id: number;
	takenAt: Date;
	date: string;
	tempC: number;
	probeDepthCm: number | null;
	position: string | null;
	note: string | null;
	recordedBy: string | null;
}

export interface Turn {
	id: number;
	turnedAt: Date;
	date: string;
	moisture: 'dry' | 'ok' | 'wet' | null;
	note: string | null;
	recordedBy: string | null;
}

export interface PileDetail extends PileSummary {
	readings: Reading[];
	turns: Turn[];
	inputs: { materialId: number; name: string; kind: string; colorSlot: number; weightKg: number; count: number }[];
	pfrp: PfrpProgress;
	batch: { id: number; code: string; finishedOn: string; volumeL: number; weightKg: number } | null;
}

function summaryQuery(site: Site) {
	const tz = site.timezone;
	return sql`
		select p.id, p.code, p.method, p.status, p.location, p.built_on, p.closed_on,
			p.curing_started_on, p.finished_on, p.active_days, p.cure_days, p.notes,
			coalesce(i.kg, 0)::float8 as input_kg, coalesce(i.n, 0)::int as input_count,
			coalesce(t.n, 0)::int as turn_count, t.last_on as last_turn_on,
			r.last_at as last_reading_at, r.last_c::float8 as last_temp_c, r.max_c::float8 as max_temp_c,
			coalesce(r.recent, '[]'::json) as recent
		from piles p
		left join lateral (
			select sum(weight_kg) as kg, count(*) as n from dropoffs
			where pile_id = p.id and voided_at is null
		) i on true
		left join lateral (
			select count(*) as n, max((turned_at at time zone ${tz})::date) as last_on
			from turns where pile_id = p.id
		) t on true
		left join lateral (
			select max(taken_at) as last_at,
				(array_agg(temp_c order by taken_at desc))[1] as last_c,
				max(temp_c) as max_c,
				(select json_agg(json_build_object('date', x.d, 'tempC', x.c) order by x.d)
					from (
						select (taken_at at time zone ${tz})::date as d, max(temp_c)::float8 as c
						from temperature_readings where pile_id = p.id
						group by 1 order by 1 desc limit 30
					) x) as recent
			from temperature_readings where pile_id = p.id
		) r on true
		where p.site_id = ${site.id}`;
}

export async function listPiles(site: Site, statuses?: PileStatus[]): Promise<PileSummary[]> {
	return sql<PileSummary[]>`
		${summaryQuery(site)}
		${statuses?.length ? sql`and p.status in ${sql(statuses)}` : sql``}
		order by case p.status when 'building' then 0 when 'active' then 1 when 'curing' then 2 else 3 end,
			p.built_on desc, p.id desc`;
}

export async function getPile(site: Site, id: number): Promise<PileDetail | undefined> {
	const tz = site.timezone;
	const [summary] = await sql<PileSummary[]>`${summaryQuery(site)} and p.id = ${id}`;
	if (!summary) return undefined;
	const [readings, turns, inputs, [batch]] = await Promise.all([
		sql<Reading[]>`
			select r.id, r.taken_at, (r.taken_at at time zone ${tz})::date as date, r.temp_c,
				r.probe_depth_cm, r.position, r.note, u.name as recorded_by
			from temperature_readings r left join users u on u.id = r.recorded_by
			where r.pile_id = ${id} order by r.taken_at`,
		sql<Turn[]>`
			select t.id, t.turned_at, (t.turned_at at time zone ${tz})::date as date, t.moisture, t.note,
				u.name as recorded_by
			from turns t left join users u on u.id = t.recorded_by
			where t.pile_id = ${id} order by t.turned_at`,
		sql<PileDetail['inputs']>`
			select m.id as material_id, m.name, m.kind, m.color_slot,
				sum(d.weight_kg)::float8 as weight_kg, count(*)::int as count
			from dropoffs d join materials m on m.id = d.material_id
			where d.pile_id = ${id} and d.voided_at is null
			group by m.id order by m.sort, m.id`,
		sql<NonNullable<PileDetail['batch']>[]>`
			select id, code, finished_on, volume_l, weight_kg from batches where pile_id = ${id}`
	]);
	const pfrp = pfrpProgress(
		summary.method,
		readings.map((r) => ({ date: r.date, tempC: r.tempC })),
		turns.map((t) => t.date)
	);
	return { ...summary, readings, turns, inputs, pfrp, batch: batch ?? null };
}

export async function nextPileCode(siteId: number, year: string): Promise<string> {
	const rows = await sql<{ code: string }[]>`
		select code from piles where site_id = ${siteId} and code like ${`P-${year}-%`}`;
	const max = rows.reduce((m, r) => Math.max(m, Number(r.code.split('-')[2]) || 0), 0);
	return `P-${year}-${String(max + 1).padStart(2, '0')}`;
}

export async function createPile(
	site: Site,
	input: {
		code: string;
		method: PileMethod;
		location: string | null;
		builtOn: string;
		activeDays: number;
		cureDays: number;
		notes: string | null;
	}
): Promise<number> {
	const [row] = await sql<{ id: number }[]>`
		insert into piles ${sql({ ...input, siteId: site.id, status: 'building' })} returning id`;
	return row.id;
}

/** Moves a pile one step through building → active → curing, stamping the date. */
export async function advancePile(site: Site, id: number, to: 'active' | 'curing', on: string): Promise<boolean> {
	const result =
		to === 'active'
			? await sql`update piles set status = 'active', closed_on = ${on}
				where id = ${id} and site_id = ${site.id} and status = 'building'`
			: await sql`update piles set status = 'curing', curing_started_on = ${on},
				closed_on = coalesce(closed_on, ${on})
				where id = ${id} and site_id = ${site.id} and status in ('building', 'active')`;
	return result.count > 0;
}

export async function finishPile(
	site: Site,
	id: number,
	out: { finishedOn: string; volumeL: number; weightKg: number; screened: boolean; notes: string | null }
): Promise<number | null> {
	return sql.begin(async (tx) => {
		const [pile] = await tx<{ code: string }[]>`
			update piles set status = 'finished', finished_on = ${out.finishedOn},
				closed_on = coalesce(closed_on, ${out.finishedOn}),
				curing_started_on = coalesce(curing_started_on, ${out.finishedOn})
			where id = ${id} and site_id = ${site.id} and status <> 'finished'
			returning code`;
		if (!pile) return null;
		const [batch] = await tx<{ id: number }[]>`
			insert into batches ${tx({
				siteId: site.id,
				pileId: id,
				code: pile.code.replace(/^P-/, 'B-'),
				finishedOn: out.finishedOn,
				volumeL: out.volumeL,
				weightKg: out.weightKg,
				screened: out.screened,
				notes: out.notes
			})} returning id`;
		return batch.id;
	});
}

export async function updatePile(
	site: Site,
	id: number,
	input: {
		code: string;
		method: PileMethod;
		location: string | null;
		activeDays: number;
		cureDays: number;
		notes: string | null;
	}
): Promise<void> {
	await sql`update piles set ${sql(input)} where id = ${id} and site_id = ${site.id}`;
}

async function ownsPile(site: Site, pileId: number): Promise<boolean> {
	const [row] = await sql`select 1 from piles where id = ${pileId} and site_id = ${site.id}`;
	return !!row;
}

export async function addReading(
	site: Site,
	pileId: number,
	r: { takenAt: Date; tempC: number; probeDepthCm: number | null; position: string | null; note: string | null },
	userId: number
): Promise<boolean> {
	if (!(await ownsPile(site, pileId))) return false;
	await sql`insert into temperature_readings ${sql({ ...r, pileId, recordedBy: userId })}`;
	return true;
}

export async function deleteReading(site: Site, pileId: number, readingId: number): Promise<void> {
	await sql`delete from temperature_readings r using piles p
		where r.id = ${readingId} and r.pile_id = ${pileId} and p.id = r.pile_id and p.site_id = ${site.id}`;
}

export async function addTurn(
	site: Site,
	pileId: number,
	t: { turnedAt: Date; moisture: Turn['moisture']; note: string | null },
	userId: number
): Promise<boolean> {
	if (!(await ownsPile(site, pileId))) return false;
	await sql`insert into turns ${sql({ ...t, pileId, recordedBy: userId })}`;
	return true;
}

export async function deleteTurn(site: Site, pileId: number, turnId: number): Promise<void> {
	await sql`delete from turns t using piles p
		where t.id = ${turnId} and t.pile_id = ${pileId} and p.id = t.pile_id and p.site_id = ${site.id}`;
}
