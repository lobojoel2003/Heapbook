import { sql } from './db.ts';
import type { Site } from './sites.ts';

export const USES = ['garden', 'giveaway', 'sale', 'on_site', 'landscaping', 'other'] as const;
export type Use = (typeof USES)[number];

export interface Distribution {
	id: number;
	batchId: number;
	distributedOn: string;
	recipient: string;
	use: Use;
	volumeL: number;
	weightKg: number;
	note: string | null;
}

export interface Batch {
	id: number;
	code: string;
	pileId: number | null;
	pileCode: string | null;
	finishedOn: string;
	volumeL: number;
	weightKg: number;
	screened: boolean;
	notes: string | null;
	inputKg: number;
	distributedL: number;
	distributedKg: number;
	distributions: Distribution[];
}

export async function listBatches(site: Site): Promise<Batch[]> {
	const batches = await sql<Omit<Batch, 'distributions'>[]>`
		select b.id, b.code, b.pile_id, p.code as pile_code, b.finished_on, b.volume_l, b.weight_kg,
			b.screened, b.notes,
			coalesce((select sum(weight_kg) from dropoffs where pile_id = b.pile_id and voided_at is null), 0)::float8 as input_kg,
			coalesce(sum(d.volume_l), 0)::float8 as distributed_l,
			coalesce(sum(d.weight_kg), 0)::float8 as distributed_kg
		from batches b
		left join piles p on p.id = b.pile_id
		left join distributions d on d.batch_id = b.id
		where b.site_id = ${site.id}
		group by b.id, p.code
		order by b.finished_on desc, b.id desc`;
	if (batches.length === 0) return [];
	const distributions = await sql<Distribution[]>`
		select * from distributions where batch_id in ${sql(batches.map((b) => b.id))}
		order by distributed_on desc, id desc`;
	return batches.map((b) => ({ ...b, distributions: distributions.filter((d) => d.batchId === b.id) }));
}

export async function addDistribution(
	site: Site,
	batchId: number,
	d: { distributedOn: string; recipient: string; use: Use; volumeL: number; weightKg: number; note: string | null }
): Promise<boolean> {
	const [batch] = await sql`select 1 from batches where id = ${batchId} and site_id = ${site.id}`;
	if (!batch) return false;
	await sql`insert into distributions ${sql({ ...d, batchId })}`;
	return true;
}

export async function deleteDistribution(site: Site, id: number): Promise<void> {
	await sql`delete from distributions d using batches b
		where d.id = ${id} and b.id = d.batch_id and b.site_id = ${site.id}`;
}
