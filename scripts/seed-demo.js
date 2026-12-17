#!/usr/bin/env node
/**
 * Fills the database with a fictional demo site: about two years of drop-offs, piles with
 * temperature curves and turns, finished batches, give-outs, residue and volunteer hours.
 * The data is generated from a fixed seed, so every run looks the same.
 *
 *   npm run db:seed            # refuses if the database already has people in it
 *   npm run db:seed -- --reset # wipes every table first
 *
 * Sign in as demo@heapbook.org / compost-demo (admin).
 */
import { randomBytes, scryptSync } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import postgres from 'postgres';
import { migrate } from '../src/lib/server/migrate.js';

const url = process.env.DATABASE_URL ?? 'postgres://heapbook:heapbook@localhost:5432/heapbook';
const sql = postgres(url, { max: 4, onnotice: () => {} });
const RESET = process.argv.includes('--reset');
const TZ = 'America/New_York';
const KG_PER_LB = 0.45359237;
const L_PER_GAL = 3.785411784;
const L_PER_YD3 = 764.554857984;
const lbYd3 = (v) => (v * KG_PER_LB) / (L_PER_YD3 / 1000);

// Deterministic PRNG (mulberry32) so screenshots are stable.
let seed = 20241210;
function rand() {
	seed |= 0;
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (a, b) => a + rand() * (b - a);
const uuid = () => {
	const b = randomBytes(16);
	b[6] = (b[6] & 0x0f) | 0x40;
	b[8] = (b[8] & 0x3f) | 0x80;
	const h = b.toString('hex');
	return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

function hashPassword(password) {
	const salt = randomBytes(16);
	const hash = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
	return ['scrypt', 16384, 8, 1, salt.toString('base64'), hash.toString('base64')].join('$');
}

const DAY = 86_400_000;
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (s, n) => iso(new Date(Date.parse(`${s}T00:00:00Z`) + n * DAY));
const dow = (s) => new Date(`${s}T00:00:00Z`).getUTCDay();

/** A local wall-clock time in New York as an instant. */
function at(date, hours) {
	const h = Math.floor(hours);
	const m = Math.floor((hours - h) * 60);
	const guess = Date.parse(`${date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`);
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone: TZ,
		hourCycle: 'h23',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit'
	}).formatToParts(new Date(guess));
	const g = (t) => Number(parts.find((p) => p.type === t).value);
	const asUtc = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'));
	return new Date(guess - (asUtc - guess) + Math.floor(rand() * 60) * 1000);
}

const nowNy = new Date();
const today = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(nowNy);
const nowHour = Number(
	new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', hourCycle: 'h23' }).format(nowNy)
);
const START = '2025-01-04';

async function main() {
	const dir = new URL('../migrations/', import.meta.url).pathname;
	const names = (await readdir(dir)).filter((f) => f.endsWith('.sql'));
	await migrate(
		sql,
		await Promise.all(names.map(async (name) => ({ name, sql: await readFile(join(dir, name), 'utf8') })))
	);

	const [{ n }] = await sql`select count(*)::int as n from users`;
	if (n > 0 && !RESET) {
		console.error('The database already has people in it. Run with --reset to wipe it and load the demo.');
		process.exitCode = 1;
		return;
	}
	if (RESET) {
		await sql`truncate sites, users, sessions, report_runs restart identity cascade`;
	}

	const [site] = await sql`insert into sites ${sql({
		name: 'Maple Street Community Compost',
		address: '214 Maple Street',
		city: 'Brooklyn',
		state: 'NY',
		postal_code: '11225',
		timezone: TZ,
		unit_system: 'imperial',
		registration_number: null,
		default_active_days: 30,
		default_cure_days: 60
	})} returning id, name`;

	const people = [
		{ email: 'demo@heapbook.org', name: 'Rosa Delgado', role: 'admin', password: 'compost-demo' },
		{ email: 'coordinator@heapbook.org', name: 'Marcus Lee', role: 'coordinator', password: 'compost-demo' },
		{ email: 'ana@heapbook.org', name: 'Ana Reyes', role: 'volunteer', password: 'compost-demo' },
		{ email: 'tom@heapbook.org', name: 'Tom Okafor', role: 'volunteer', password: 'compost-demo' },
		{ email: 'priya@heapbook.org', name: 'Priya Shah', role: 'volunteer', password: 'compost-demo' }
	];
	const userIds = [];
	for (const p of people) {
		const [u] =
			await sql`insert into users ${sql({ email: p.email, name: p.name, role: p.role, password_hash: hashPassword(p.password) })} returning id`;
		userIds.push(u.id);
	}
	const volunteers = userIds.slice(1);

	const materials = {};
	for (const m of [
		{
			name: 'Food scraps',
			kind: 'food_scraps',
			d: 463,
			src: 'U.S. EPA Volume-to-Weight Conversion Factors (2016): food waste, 463 lb/yd³',
			slot: 1
		},
		{ name: 'Leaves', kind: 'carbon', d: 250, src: 'Weighed on site, Oct 2025', slot: 2 },
		{
			name: 'Wood chips',
			kind: 'carbon',
			d: 500,
			src: 'Typical value. Weigh a known volume to calibrate it for your site.',
			slot: 3
		},
		{ name: 'Coffee grounds', kind: 'other', d: 900, src: 'Weighed on site', slot: 4 }
	]) {
		const [row] =
			await sql`insert into materials ${sql({ site_id: site.id, name: m.name, kind: m.kind, density_kg_m3: lbYd3(m.d), density_source: m.src, color_slot: m.slot, sort: m.slot })} returning id, density_kg_m3`;
		materials[m.name] = { id: row.id, density: Number(row.density_kg_m3) };
	}
	const containers = {};
	for (const [name, gal] of [
		['1 gal pail', 1],
		['2 gal pail', 2],
		['5 gal bucket', 5],
		['32 gal bin', 32],
		['64 gal toter', 64]
	]) {
		const [row] =
			await sql`insert into containers ${sql({ site_id: site.id, name, volume_l: gal * L_PER_GAL })} returning id, volume_l`;
		containers[name] = { id: row.id, volumeL: Number(row.volume_l) };
	}

	// Piles: a new one every 21 days. 21 building + 30 active + 60 curing.
	const piles = [];
	let k = 0;
	for (let built = START; built <= today; built = addDays(built, 21)) {
		k += 1;
		const closed = addDays(built, 21);
		const curing = addDays(closed, 30);
		const finished = addDays(curing, 60);
		const status =
			finished <= today ? 'finished' : curing <= today ? 'curing' : closed <= today ? 'active' : 'building';
		const year = built.slice(0, 4);
		const seq = piles.filter((p) => p.code.startsWith(`P-${year}`)).length + 1;
		const code = `P-${year}-${String(seq).padStart(2, '0')}`;
		const winter = ['12', '01', '02'].includes(closed.slice(5, 7));
		const [row] = await sql`insert into piles ${sql({
			site_id: site.id,
			code,
			method: 'turned_bin',
			status,
			location: `Bay ${((k - 1) % 4) + 1}`,
			built_on: built,
			closed_on: status === 'building' ? null : closed,
			curing_started_on: status === 'curing' || status === 'finished' ? curing : null,
			finished_on: status === 'finished' ? finished : null,
			active_days: 30,
			cure_days: 60,
			notes: winter ? 'Winter pile: insulated with straw bales on three sides.' : null
		})} returning id`;
		piles.push({ id: row.id, code, built, closed, curing, finished, status, winter });
	}
	const pileFor = (date) => {
		for (let i = piles.length - 1; i >= 0; i--) if (piles[i].built <= date && date < piles[i].closed) return piles[i];
		return null;
	};

	// Drop-offs on Wednesdays, Saturdays and Sundays, growing over time, slower in winter.
	const dropoffs = [];
	const shifts = [];
	for (let date = START; date <= today; date = addDays(date, 1)) {
		const d = dow(date);
		if (![0, 3, 6].includes(d)) continue;
		const month = Number(date.slice(5, 7));
		const elapsed = (Date.parse(date) - Date.parse(START)) / DAY;
		const growth = 1 + elapsed / 520;
		const season = 0.82 + 0.18 * Math.sin(((month - 3) / 12) * 2 * Math.PI);
		const base = d === 3 ? 18 : 30;
		const visits = Math.round(base * growth * season * between(0.85, 1.15));
		const pile = pileFor(date);
		const isToday = date === today;
		const endHour = isToday ? Math.max(8.5, Math.min(13, nowHour - 0.2)) : 13;
		for (let i = 0; i < visits; i++) {
			const hour = between(8, endHour);
			if (isToday && hour > nowHour) continue;
			const r = rand();
			let row;
			if (r < 0.86) {
				const name = rand() < 0.45 ? '1 gal pail' : rand() < 0.7 ? '2 gal pail' : '5 gal bucket';
				const fill = pick([0.5, 0.75, 1, 1, 1]);
				const volumeL = containers[name].volumeL * fill;
				row = {
					material: 'Food scraps',
					method: 'container',
					container: name,
					count: fill,
					volumeL,
					kg: (volumeL / 1000) * materials['Food scraps'].density,
					source: 'resident'
				};
			} else if (r < 0.93) {
				const kg = between(25, 70) * KG_PER_LB;
				row = { material: 'Food scraps', method: 'scale', kg, source: pick(['business', 'business', 'institution']) };
			} else {
				const kg = between(8, 22) * KG_PER_LB;
				row = { material: 'Coffee grounds', method: 'scale', kg, source: 'business' };
			}
			dropoffs.push({
				id: uuid(),
				site_id: site.id,
				material_id: materials[row.material].id,
				pile_id: pile?.id ?? null,
				received_at: at(date, hour),
				method: row.method,
				container_id: row.container ? containers[row.container].id : null,
				container_count: row.count ?? null,
				volume_l: row.volumeL ?? null,
				weight_kg: Math.round(row.kg * 1000) / 1000,
				estimated: row.method === 'container',
				source: row.source,
				contamination: rand() < 0.9 ? 'none' : rand() < 0.85 ? 'low' : 'high',
				recorded_by: pick(volunteers)
			});
		}
		// School pickup on Wednesdays during the school year.
		if (d === 3 && ![7, 8].includes(month) && !isToday) {
			dropoffs.push({
				id: uuid(),
				site_id: site.id,
				material_id: materials['Food scraps'].id,
				pile_id: pile?.id ?? null,
				received_at: at(date, 14.5),
				method: 'scale',
				container_id: null,
				container_count: null,
				volume_l: null,
				weight_kg: Math.round(between(60, 110) * KG_PER_LB * 1000) / 1000,
				estimated: false,
				source: 'school',
				contamination: 'low',
				recorded_by: pick(volunteers)
			});
		}
		// Browns layered in on weekend days.
		if (d !== 3 && pile && (!isToday || nowHour > 12)) {
			const leaves = Math.round(between(1, 3));
			const volumeL = containers['64 gal toter'].volumeL * leaves;
			dropoffs.push({
				id: uuid(),
				site_id: site.id,
				material_id: materials.Leaves.id,
				pile_id: pile.id,
				received_at: at(date, 12.5),
				method: 'container',
				container_id: containers['64 gal toter'].id,
				container_count: leaves,
				volume_l: volumeL,
				weight_kg: Math.round((volumeL / 1000) * materials.Leaves.density * 1000) / 1000,
				estimated: true,
				source: 'other',
				contamination: 'none',
				recorded_by: pick(volunteers)
			});
			if (rand() < 0.35) {
				const volumeL = containers['32 gal bin'].volumeL;
				dropoffs.push({
					id: uuid(),
					site_id: site.id,
					material_id: materials['Wood chips'].id,
					pile_id: pile.id,
					received_at: at(date, 12.7),
					method: 'container',
					container_id: containers['32 gal bin'].id,
					container_count: 1,
					volume_l: volumeL,
					weight_kg: Math.round((volumeL / 1000) * materials['Wood chips'].density * 1000) / 1000,
					estimated: true,
					source: 'other',
					contamination: 'none',
					recorded_by: pick(volunteers)
				});
			}
		}
		if (!isToday) {
			shifts.push({
				site_id: site.id,
				worked_on: date,
				people: Math.round(between(2, d === 3 ? 4 : 7)),
				hours: d === 3 ? 2.5 : 4,
				note: d === 3 ? 'Weekday drop-off' : 'Weekend drop-off and turning crew'
			});
		}
	}
	for (let i = 0; i < dropoffs.length; i += 1000) {
		await sql`insert into dropoffs ${sql(dropoffs.slice(i, i + 1000))}`;
	}
	await sql`insert into volunteer_hours ${sql(shifts)}`;

	// Temperatures and turns.
	const readings = [];
	const turns = [];
	for (const p of piles) {
		const peak = p.winter ? between(124, 134) : between(146, 158);
		for (let date = p.built; date <= today && date < p.finished; date = addDays(date, 1)) {
			const sinceBuilt = (Date.parse(date) - Date.parse(p.built)) / DAY;
			const sinceClose = (Date.parse(date) - Date.parse(p.closed)) / DAY;
			let every;
			let tempF;
			if (sinceClose < 0) {
				every = 3;
				tempF = 95 + Math.min(1, sinceBuilt / 10) * (peak - 125);
			} else if (sinceClose <= 30) {
				every = sinceClose <= 22 ? 1 : 2;
				const rise = Math.min(1, (sinceClose + 2) / 4);
				const fall = sinceClose > 20 ? (sinceClose - 20) / 10 : 0;
				tempF = 100 + (peak - 100) * rise - (peak - 105) * fall;
			} else {
				every = 7;
				const t = (sinceClose - 30) / 60;
				tempF = 104 - 40 * t;
			}
			// The current active pile skipped its last few readings, to show the reminder.
			if (p.status === 'active' && date > addDays(today, -4)) continue;
			if (Math.round(sinceBuilt) % every !== 0) continue;
			const isTurnDay = sinceClose >= 2 && sinceClose <= 26 && Math.round(sinceClose - 2) % 4 === 0;
			if (date === today && nowHour < 10) continue;
			readings.push({
				pile_id: p.id,
				taken_at: at(date, between(9, 10)),
				temp_c: Math.round((((tempF + between(-2.5, 2.5) - (isTurnDay ? 6 : 0) - 32) * 5) / 9) * 10) / 10,
				probe_depth_cm: 90,
				position: pick(['Core', 'Core', 'Core', 'North side', 'South side']),
				recorded_by: pick(volunteers)
			});
			if (isTurnDay) {
				turns.push({
					pile_id: p.id,
					turned_at: at(date, between(10, 11)),
					moisture: pick(['ok', 'ok', 'ok', 'dry', 'wet']),
					note: rand() < 0.2 ? 'Added water' : null,
					recorded_by: pick(volunteers)
				});
			}
		}
	}
	for (let i = 0; i < readings.length; i += 1000)
		await sql`insert into temperature_readings ${sql(readings.slice(i, i + 1000))}`;
	if (turns.length) await sql`insert into turns ${sql(turns)}`;

	// Batches and where they went.
	const recipients = (date) => {
		const month = Number(date.slice(5, 7));
		const giveaway =
			month >= 3 && month <= 6
				? 'Spring compost giveaway'
				: month >= 9 && month <= 11
					? 'Fall compost giveaway'
					: 'Saturday compost pickup';
		return [
			['Elm Street Community Garden', 'garden'],
			['Prospect Heights Youth Farm', 'garden'],
			[giveaway, 'giveaway'],
			[giveaway, 'giveaway'],
			['Parks tree beds on Maple St', 'landscaping'],
			['Our own raised beds', 'on_site']
		];
	};
	for (const p of piles.filter((x) => x.status === 'finished')) {
		const [{ kg }] = await sql`select coalesce(sum(weight_kg), 0)::float8 as kg from dropoffs where pile_id = ${p.id}`;
		const outKg = kg * between(0.32, 0.4);
		const outL = (outKg / KG_PER_LB / between(950, 1100)) * L_PER_YD3;
		const [b] =
			await sql`insert into batches ${sql({ site_id: site.id, pile_id: p.id, code: p.code.replace('P-', 'B-'), finished_on: p.finished, volume_l: outL, weight_kg: outKg, screened: true })} returning id`;
		let left = outL;
		const parts = Math.round(between(2, 4));
		for (let i = 0; i < parts; i++) {
			const on = addDays(p.finished, 3 + i * 9);
			if (on > today) break;
			const share = i === parts - 1 ? left * between(0.5, 1) : left * between(0.3, 0.5);
			left -= share;
			const [recipient, use] = pick(recipients(on));
			await sql`insert into distributions ${sql({ batch_id: b.id, distributed_on: on, recipient, use, volume_l: share, weight_kg: share * (outKg / outL) })}`;
		}
	}

	// Residue: plastic stickers and bags pulled out at screening, monthly.
	for (let m = new Date('2025-01-28T00:00:00Z'); iso(m) <= today; m = new Date(m.getTime() + 30 * DAY)) {
		await sql`insert into residues ${sql({ site_id: site.id, recorded_on: iso(m), weight_kg: between(8, 22) * KG_PER_LB, destination: 'NYC DSNY curbside trash', note: 'Produce stickers, plastic bags, rubber bands' })}`;
	}

	const [{ count, lb }] =
		await sql`select count(*)::int as count, (sum(weight_kg) / ${KG_PER_LB})::int as lb from dropoffs`;
	console.log(
		`Seeded ${site.name ?? 'the demo site'}: ${count} drop-offs (${lb.toLocaleString('en-US')} lb), ${piles.length} piles, ${readings.length} readings, ${turns.length} turns.`
	);
	console.log('Sign in as demo@heapbook.org / compost-demo');
}

try {
	await main();
} catch (err) {
	console.error(err);
	process.exitCode = 1;
} finally {
	await sql.end();
}
