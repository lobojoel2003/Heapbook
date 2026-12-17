import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, daysOfMonthWithin, localDate, monthsBetween, weekStart } from './dates.ts';

describe('dates', () => {
	it('adds days across month and year ends', () => {
		expect(addDays('2025-12-30', 3)).toBe('2026-01-02');
		expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
		expect(daysBetween('2025-01-01', '2025-12-31')).toBe(364);
	});

	it('finds the Monday of a week', () => {
		expect(weekStart('2026-12-16')).toBe('2026-12-14');
		expect(weekStart('2026-12-14')).toBe('2026-12-14');
		expect(weekStart('2026-12-20')).toBe('2026-12-14');
	});

	it('reads an instant in the site timezone', () => {
		// 02:30 UTC on Dec 17 is still Dec 16 in New York.
		expect(localDate('2026-12-17T02:30:00Z', 'America/New_York')).toBe('2026-12-16');
		expect(localDate('2026-12-17T02:30:00Z', 'Europe/Berlin')).toBe('2026-12-17');
	});

	it('lists months in a range', () => {
		expect(monthsBetween('2025-11-15', '2026-02-01')).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
	});

	it('counts the days of a month inside a period', () => {
		expect(daysOfMonthWithin('2026-12', '2026-01-01', '2026-12-16')).toBe(16);
		expect(daysOfMonthWithin('2026-02', '2026-01-01', '2026-12-31')).toBe(28);
		expect(daysOfMonthWithin('2026-03', '2026-03-10', '2026-03-12')).toBe(3);
		expect(daysOfMonthWithin('2026-04', '2026-05-01', '2026-06-01')).toBe(0);
	});
});
