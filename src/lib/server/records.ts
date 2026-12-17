import { sql } from './db.ts';
import type { Site } from './sites.ts';

export interface Residue {
	id: number;
	recordedOn: string;
	weightKg: number;
	destination: string;
	note: string | null;
}

export interface VolunteerShift {
	id: number;
	workedOn: string;
	people: number;
	hours: number;
	note: string | null;
}

export async function listResidues(site: Site, limit = 100): Promise<Residue[]> {
	return sql<Residue[]>`select id, recorded_on, weight_kg, destination, note from residues
		where site_id = ${site.id} order by recorded_on desc, id desc limit ${limit}`;
}

export async function addResidue(site: Site, r: Omit<Residue, 'id'>): Promise<void> {
	await sql`insert into residues ${sql({ ...r, siteId: site.id })}`;
}

export async function deleteResidue(site: Site, id: number): Promise<void> {
	await sql`delete from residues where id = ${id} and site_id = ${site.id}`;
}

export async function listShifts(site: Site, limit = 100): Promise<VolunteerShift[]> {
	return sql<VolunteerShift[]>`select id, worked_on, people, hours, note from volunteer_hours
		where site_id = ${site.id} order by worked_on desc, id desc limit ${limit}`;
}

export async function addShift(site: Site, s: Omit<VolunteerShift, 'id'>): Promise<void> {
	await sql`insert into volunteer_hours ${sql({ ...s, siteId: site.id })}`;
}

export async function deleteShift(site: Site, id: number): Promise<void> {
	await sql`delete from volunteer_hours where id = ${id} and site_id = ${site.id}`;
}
