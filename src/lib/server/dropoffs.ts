import { estimateWeightKg } from '../units.ts';
import { sql } from './db.ts';
import type { Site } from './sites.ts';

export const SOURCES = ['resident', 'business', 'school', 'institution', 'hauler', 'event', 'other'] as const;
export type Source = (typeof SOURCES)[number];

export const CONTAMINATION = ['none', 'low', 'high'] as const;
export type Contamination = (typeof CONTAMINATION)[number];

export interface DropoffInput {
	id: string;
	materialId: number;
	method: 'container' | 'scale' | 'manual';
	containerId?: number | null;
	containerCount?: number | null;
	weightKg?: number | null;
	source?: string;
	contamination?: string;
	note?: string | null;
	receivedAt?: string | null;
}

export interface DropoffRow {
	id: string;
	receivedAt: Date;
	materialId: number;
	materialName: string;
	colorSlot: number;
	method: 'container' | 'scale' | 'manual';
	containerName: string | null;
	containerCount: number | null;
	volumeL: number | null;
	weightKg: number;
	estimated: boolean;
	source: Source;
	contamination: Contamination;
	note: string | null;
	pileCode: string | null;
	recordedBy: string | null;
	voidedAt: Date | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_KG = 20_000;

export class DropoffError extends Error {}

/**
 * Validates and stores drop-offs. Container drop-offs are converted to weight with the material's
 * density. The id is made by the client, so a retried offline batch never double counts.
 * Returns the ids now stored (including any that were already stored).
 */
export async function recordDropoffs(site: Site, userId: number | null, inputs: DropoffInput[]): Promise<string[]> {
	if (inputs.length === 0) return [];
	if (inputs.length > 500) throw new DropoffError('Send at most 500 drop-offs at a time.');

	const [materials, containers, [pile]] = await Promise.all([
		sql<{ id: number; densityKgM3: number }[]>`
			select id, density_kg_m3 from materials where site_id = ${site.id}`,
		sql<{ id: number; volumeL: number }[]>`
			select id, volume_l from containers where site_id = ${site.id}`,
		sql<{ id: number }[]>`
			select id from piles where site_id = ${site.id} and status = 'building'
			order by built_on desc, id desc limit 1`
	]);
	const materialById = new Map(materials.map((m) => [m.id, m]));
	const containerById = new Map(containers.map((c) => [c.id, c]));
	const now = Date.now();

	const rows = inputs.map((d) => {
		if (typeof d.id !== 'string' || !UUID.test(d.id)) throw new DropoffError('Each drop-off needs a UUID.');
		const material = materialById.get(Number(d.materialId));
		if (!material) throw new DropoffError('Unknown material.');
		const source = SOURCES.includes(d.source as Source) ? (d.source as Source) : 'resident';
		const contamination = CONTAMINATION.includes(d.contamination as Contamination)
			? (d.contamination as Contamination)
			: 'none';

		let receivedAt = d.receivedAt ? new Date(d.receivedAt) : new Date(now);
		if (Number.isNaN(receivedAt.getTime()) || receivedAt.getTime() > now + 5 * 60_000) {
			receivedAt = new Date(now);
		}

		let containerId: number | null = null;
		let containerCount: number | null = null;
		let volumeL: number | null = null;
		let weightKg: number;
		let estimated = false;
		if (d.method === 'container') {
			const container = containerById.get(Number(d.containerId));
			if (!container) throw new DropoffError('Unknown container.');
			containerCount = Number(d.containerCount ?? 1);
			if (!(containerCount > 0 && containerCount <= 100)) {
				throw new DropoffError('Container count must be between 0 and 100.');
			}
			containerId = container.id;
			volumeL = container.volumeL * containerCount;
			weightKg = estimateWeightKg(volumeL, material.densityKgM3);
			estimated = true;
		} else if (d.method === 'scale' || d.method === 'manual') {
			weightKg = Number(d.weightKg);
			if (!(weightKg > 0 && weightKg <= MAX_KG)) throw new DropoffError('Weight must be more than zero.');
		} else {
			throw new DropoffError('Unknown drop-off method.');
		}

		return {
			id: d.id,
			siteId: site.id,
			materialId: material.id,
			pileId: pile?.id ?? null,
			receivedAt,
			method: d.method,
			containerId,
			containerCount,
			volumeL,
			weightKg: Math.round(weightKg * 1000) / 1000,
			estimated,
			source,
			contamination,
			note: d.note ? String(d.note).slice(0, 500) : null,
			recordedBy: userId
		};
	});

	await sql`insert into dropoffs ${sql(rows)} on conflict (id) do nothing`;
	const ids = rows.map((r) => r.id);
	const stored = await sql<{ id: string }[]>`
		select id from dropoffs where site_id = ${site.id} and id in ${sql(ids)}`;
	return stored.map((r) => r.id);
}

export async function voidDropoff(siteId: number, id: string, userId: number): Promise<boolean> {
	if (!UUID.test(id)) return false;
	const result = await sql`
		update dropoffs set voided_at = now(), voided_by = ${userId}
		where id = ${id} and site_id = ${siteId} and voided_at is null`;
	return result.count > 0;
}

export interface DayTotals {
	date: string;
	totalKg: number;
	count: number;
	byMaterial: { materialId: number; name: string; colorSlot: number; weightKg: number; count: number }[];
}

/** Today's running total, in the site's own timezone. */
export async function todayTotals(site: Site): Promise<DayTotals> {
	const rows = await sql<
		{ date: string; materialId: number; name: string; colorSlot: number; weightKg: number; count: number }[]
	>`
		select (now() at time zone ${site.timezone})::date as date,
			m.id as material_id, m.name, m.color_slot,
			coalesce(sum(d.weight_kg), 0)::float8 as weight_kg, count(d.id)::int as count
		from materials m
		left join dropoffs d on d.material_id = m.id and d.voided_at is null
			and (d.received_at at time zone ${site.timezone})::date = (now() at time zone ${site.timezone})::date
		where m.site_id = ${site.id}
		group by m.id
		order by m.sort, m.id`;
	const byMaterial = rows
		.filter((r) => r.count > 0)
		.map(({ materialId, name, colorSlot, weightKg, count }) => ({ materialId, name, colorSlot, weightKg, count }));
	return {
		date: rows[0]?.date ?? '',
		totalKg: byMaterial.reduce((a, r) => a + r.weightKg, 0),
		count: byMaterial.reduce((a, r) => a + r.count, 0),
		byMaterial
	};
}

export async function listDropoffs(
	site: Site,
	opts: { from?: string; to?: string; limit?: number; offset?: number; includeVoided?: boolean } = {}
): Promise<DropoffRow[]> {
	const tz = site.timezone;
	return sql<DropoffRow[]>`
		select d.id, d.received_at, d.material_id, m.name as material_name, m.color_slot, d.method,
			c.name as container_name, d.container_count, d.volume_l, d.weight_kg, d.estimated,
			d.source, d.contamination, d.note, p.code as pile_code, u.name as recorded_by, d.voided_at
		from dropoffs d
		join materials m on m.id = d.material_id
		left join containers c on c.id = d.container_id
		left join piles p on p.id = d.pile_id
		left join users u on u.id = d.recorded_by
		where d.site_id = ${site.id}
			${opts.includeVoided ? sql`` : sql`and d.voided_at is null`}
			${opts.from ? sql`and (d.received_at at time zone ${tz})::date >= ${opts.from}` : sql``}
			${opts.to ? sql`and (d.received_at at time zone ${tz})::date <= ${opts.to}` : sql``}
		order by d.received_at desc
		limit ${opts.limit ?? 200} offset ${opts.offset ?? 0}`;
}

export async function countDropoffs(
	site: Site,
	from?: string,
	to?: string
): Promise<{ count: number; totalKg: number }> {
	const tz = site.timezone;
	const [row] = await sql<{ count: number; totalKg: number }[]>`
		select count(*)::int as count, coalesce(sum(weight_kg), 0)::float8 as total_kg
		from dropoffs d
		where site_id = ${site.id} and voided_at is null
			${from ? sql`and (d.received_at at time zone ${tz})::date >= ${from}` : sql``}
			${to ? sql`and (d.received_at at time zone ${tz})::date <= ${to}` : sql``}`;
	return row;
}
