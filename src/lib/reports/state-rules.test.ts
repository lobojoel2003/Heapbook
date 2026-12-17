import { describe, expect, it } from 'vitest';
import { lbToKg, yd3ToL } from '../units.ts';
import { NEW_YORK, stateRule } from './state-rules.ts';
import type { MonthTotal, WeekTotal } from './types.ts';

const month = (m: string, days: number, lbPerWeek: number, yd3PerWeek: number): MonthTotal => ({
	month: m,
	days,
	foodScrapsKg: lbToKg((lbPerWeek * days) / 7),
	foodScrapsL: yd3ToL((yd3PerWeek * days) / 7),
	otherKg: 0,
	count: 0
});
const week = (start: string, lb: number, yd3 = lb / 463): WeekTotal => ({
	weekStart: start,
	foodScrapsKg: lbToKg(lb),
	foodScrapsL: yd3ToL(yd3)
});

describe('New York Part 361-3 tier', () => {
	it('is looked up by state code', () => {
		expect(stateRule('ny')).toBe(NEW_YORK);
		expect(stateRule('VT')).toBeUndefined();
	});

	it('stays exempt at or under 1,000 lb a week on a monthly average', () => {
		const r = NEW_YORK.evaluate(
			[month('2025-06', 30, 1000, 2.16), month('2025-07', 31, 800, 1.7)],
			[week('2025-06-02', 1500)]
		);
		expect(r.tier).toBe('exempt');
		expect(r.monthsOver).toEqual([]);
		expect(r.busiestMonthAvg?.month).toBe('2025-06');
	});

	it('needs registration when a month averages over both 1,000 lb and 1 yd³ a week', () => {
		const r = NEW_YORK.evaluate([month('2025-06', 30, 1100, 2.4)], []);
		expect(r.tier).toBe('registration');
		expect(r.monthsOver).toEqual(['2025-06']);
	});

	it('takes "whichever is greater": over 1,000 lb but under 1 yd³ is still exempt', () => {
		// Very dense material: 1,100 lb that fits in under a cubic yard.
		const r = NEW_YORK.evaluate([month('2025-06', 30, 1100, 0.9)], []);
		expect(r.tier).toBe('exempt');
	});

	it('needs registration when any single week goes over 2,000 lb', () => {
		const r = NEW_YORK.evaluate([month('2025-06', 30, 600, 1.3)], [week('2025-06-09', 2100)]);
		expect(r.tier).toBe('registration');
		expect(r.weeksOverCap).toEqual(['2025-06-09']);
		expect(Math.round(r.busiestWeek!.lb)).toBe(2100);
	});

	it('averages a partial month over the days it covers', () => {
		// 16 days with 2,600 lb is 1,137 lb a week, over the limit; spread over 31 days it would not be.
		const partial: MonthTotal = {
			month: '2026-12',
			days: 16,
			foodScrapsKg: lbToKg(2600),
			foodScrapsL: yd3ToL(5.6),
			otherKg: 0,
			count: 0
		};
		expect(NEW_YORK.evaluate([partial], []).tier).toBe('registration');
		expect(NEW_YORK.evaluate([{ ...partial, days: 31 }], []).tier).toBe('exempt');
	});
});
