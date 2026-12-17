import type { UnitSystem } from '../units.ts';
import { sql } from './db.ts';
import { DEFAULT_MATERIALS, defaultContainers } from './defaults.ts';

export interface Site {
	id: number;
	name: string;
	address: string | null;
	city: string | null;
	state: string;
	postalCode: string | null;
	timezone: string;
	unitSystem: UnitSystem;
	registrationNumber: string | null;
	defaultActiveDays: number;
	defaultCureDays: number;
}

export interface Material {
	id: number;
	siteId: number;
	name: string;
	kind: 'food_scraps' | 'carbon' | 'yard_trim' | 'other';
	densityKgM3: number;
	densitySource: string | null;
	colorSlot: number;
	active: boolean;
	sort: number;
}

export interface Container {
	id: number;
	siteId: number;
	name: string;
	volumeL: number;
	active: boolean;
	sort: number;
}

const SITE_COLUMNS = sql`id, name, address, city, state, postal_code, timezone, unit_system,
	registration_number, default_active_days, default_cure_days`;

export async function listSites(): Promise<Site[]> {
	return sql<Site[]>`select ${SITE_COLUMNS} from sites order by name`;
}

export async function getSite(id: number): Promise<Site | undefined> {
	const [site] = await sql<Site[]>`select ${SITE_COLUMNS} from sites where id = ${id}`;
	return site;
}

export type SiteInput = Omit<Site, 'id'>;

type Tx = typeof sql;

/** Creates a site with the default materials and the container sizes for its unit system. */
export async function createSite(input: SiteInput, tx: Tx = sql): Promise<Site> {
	const [site] = await tx<Site[]>`insert into sites ${tx(input)} returning ${SITE_COLUMNS}`;
	await tx`insert into materials ${tx(DEFAULT_MATERIALS.map((m, i) => ({ ...m, siteId: site.id, sort: i })))}`;
	await tx`insert into containers ${tx(
		defaultContainers(input.unitSystem).map((c, i) => ({ ...c, siteId: site.id, sort: i }))
	)}`;
	return site;
}

export async function updateSite(id: number, input: SiteInput): Promise<void> {
	await sql`update sites set ${sql(input)} where id = ${id}`;
}

export async function listMaterials(siteId: number, activeOnly = false): Promise<Material[]> {
	return sql<Material[]>`
		select * from materials
		where site_id = ${siteId} ${activeOnly ? sql`and active` : sql``}
		order by sort, id`;
}

export async function listContainers(siteId: number, activeOnly = false): Promise<Container[]> {
	return sql<Container[]>`
		select * from containers
		where site_id = ${siteId} ${activeOnly ? sql`and active` : sql``}
		order by volume_l, id`;
}

export async function saveMaterial(
	siteId: number,
	m: {
		id?: number;
		name: string;
		kind: Material['kind'];
		densityKgM3: number;
		densitySource: string | null;
		active: boolean;
	}
): Promise<void> {
	if (m.id) {
		await sql`update materials set
			name = ${m.name}, kind = ${m.kind}, density_kg_m3 = ${m.densityKgM3},
			density_source = ${m.densitySource}, active = ${m.active}
			where id = ${m.id} and site_id = ${siteId}`;
		return;
	}
	const [{ n }] = await sql<{ n: number }[]>`
		select count(*)::int as n from materials where site_id = ${siteId}`;
	await sql`insert into materials ${sql({
		siteId,
		name: m.name,
		kind: m.kind,
		densityKgM3: m.densityKgM3,
		densitySource: m.densitySource,
		active: m.active,
		sort: n,
		colorSlot: (n % 6) + 1
	})}`;
}

export async function saveContainer(
	siteId: number,
	c: { id?: number; name: string; volumeL: number; active: boolean }
): Promise<void> {
	if (c.id) {
		await sql`update containers set name = ${c.name}, volume_l = ${c.volumeL}, active = ${c.active}
			where id = ${c.id} and site_id = ${siteId}`;
		return;
	}
	await sql`insert into containers ${sql({ siteId, name: c.name, volumeL: c.volumeL, active: c.active })}`;
}
