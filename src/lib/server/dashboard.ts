import { addDays, daysBetween, formatDate, todayIn, weekStart } from '../dates.ts';
import { stateRule } from '../reports/state-rules.ts';
import { kgToLb } from '../units.ts';
import { sql } from './db.ts';
import { todayTotals } from './dropoffs.ts';
import { listPiles } from './piles.ts';
import type { Site } from './sites.ts';

export interface Alert {
	tone: 'warn' | 'info';
	title: string;
	text: string;
	href?: string;
}

export interface WeekPoint {
	weekStart: string;
	foodKg: number;
	otherKg: number;
}

export async function dashboard(site: Site) {
	const tz = site.timezone;
	const today = todayIn(tz);
	const week0 = weekStart(today);
	const firstWeek = addDays(week0, -7 * 25);
	const yearStart = `${today.slice(0, 4)}-01-01`;
	const monthStart = `${today.slice(0, 7)}-01`;

	const [todayTotal, weekly, [periods], piles] = await Promise.all([
		todayTotals(site),
		sql<WeekPoint[]>`
			with weeks as (
				select generate_series(${firstWeek}::date, ${week0}::date, interval '7 days')::date as week_start
			)
			select w.week_start,
				coalesce(sum(d.weight_kg) filter (where m.kind = 'food_scraps'), 0)::float8 as food_kg,
				coalesce(sum(d.weight_kg) filter (where m.kind <> 'food_scraps'), 0)::float8 as other_kg
			from weeks w
			left join dropoffs d on d.site_id = ${site.id} and d.voided_at is null
				and date_trunc('week', (d.received_at at time zone ${tz})::date)::date = w.week_start
			left join materials m on m.id = d.material_id
			group by w.week_start order by w.week_start`,
		sql<{ weekKg: number; monthKg: number; yearKg: number; yearFoodKg: number; yearCount: number }[]>`
			select
				coalesce(sum(d.weight_kg) filter (where local_date >= ${week0}), 0)::float8 as week_kg,
				coalesce(sum(d.weight_kg) filter (where local_date >= ${monthStart}), 0)::float8 as month_kg,
				coalesce(sum(d.weight_kg), 0)::float8 as year_kg,
				coalesce(sum(d.weight_kg) filter (where m.kind = 'food_scraps'), 0)::float8 as year_food_kg,
				count(*)::int as year_count
			from (
				select *, (received_at at time zone ${tz})::date as local_date from dropoffs
				where site_id = ${site.id} and voided_at is null
			) d join materials m on m.id = d.material_id
			where d.local_date >= ${yearStart}`,
		listPiles(site, ['building', 'active', 'curing'])
	]);

	const alerts: Alert[] = [];
	for (const p of piles) {
		if (p.status === 'curing') continue;
		const lastReading = p.lastReadingAt ? todayIn(tz, p.lastReadingAt) : null;
		const sinceReading = lastReading ? daysBetween(lastReading, today) : daysBetween(p.builtOn, today);
		if (sinceReading >= 3) {
			alerts.push({
				tone: 'warn',
				title: `${p.code}: take a temperature`,
				text: lastReading ? `Last reading was ${sinceReading} days ago.` : 'No readings yet.',
				href: `/piles/${p.id}`
			});
		}
		if (p.status === 'active' && (p.method === 'windrow' || p.method === 'turned_bin')) {
			const since = p.lastTurnOn ? daysBetween(p.lastTurnOn, today) : daysBetween(p.closedOn ?? p.builtOn, today);
			if (since >= 7) {
				alerts.push({
					tone: 'info',
					title: `${p.code}: due for a turn`,
					text: p.lastTurnOn ? `Last turned ${since} days ago.` : 'Not turned since it closed.',
					href: `/piles/${p.id}`
				});
			}
		}
	}

	const rule = stateRule(site.state);
	if (rule) {
		const recent = weekly.slice(-4);
		const busiest = recent.reduce((m, w) => (w.foodKg > m.foodKg ? w : m), recent[0]);
		const lb = busiest ? kgToLb(busiest.foodKg) : 0;
		if (lb > rule.weeklyLimitLb * 0.8) {
			alerts.push({
				tone: 'warn',
				title: `${rule.state} exemption limit`,
				text: `Food scraps reached ${Math.round(lb).toLocaleString('en-US')} lb in the week of ${formatDate(busiest.weekStart, { year: undefined })}. ${rule.citation} exempts sites up to ${rule.weeklyLimitLb.toLocaleString('en-US')} lb or ${rule.weeklyLimitYd3} yd³ a week on a monthly average.`,
				href: '/reports'
			});
		}
	}

	return { today, todayTotal, weekly, periods, piles, alerts };
}
