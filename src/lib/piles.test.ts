import { describe, expect, it } from 'vitest';
import { addDays } from './dates.ts';
import { nextStatus, pfrpProgress, pfrpRule, pileSchedule, type PileDates } from './piles.ts';

function hotDays(start: string, days: number, tempC = 60) {
	return Array.from({ length: days }, (_, i) => ({ date: addDays(start, i), tempC }));
}

describe('pfrpProgress', () => {
	it('uses 15 days and 5 turns for turned systems, 3 days for aerated ones', () => {
		expect(pfrpRule('windrow')).toMatchObject({ days: 15, turns: 5 });
		expect(pfrpRule('turned_bin')).toMatchObject({ days: 15, turns: 5 });
		expect(pfrpRule('aerated_static')).toMatchObject({ days: 3, turns: 0 });
		expect(pfrpRule('passive')).toBeNull();
	});

	it('is met by 15 hot days with 5 turns inside them', () => {
		const readings = hotDays('2026-06-01', 15);
		const turns = ['2026-06-02', '2026-06-05', '2026-06-08', '2026-06-11', '2026-06-14'];
		const p = pfrpProgress('windrow', readings, turns);
		expect(p.met).toBe(true);
		expect(p.days).toBe(15);
		expect(p.turns).toBe(5);
		expect(p.runStart).toBe('2026-06-01');
		expect(p.runEnd).toBe('2026-06-15');
	});

	it('is not met when turns are missing', () => {
		const p = pfrpProgress('windrow', hotDays('2026-06-01', 20), ['2026-06-02']);
		expect(p.met).toBe(false);
		expect(p.days).toBe(20);
		expect(p.turns).toBe(1);
	});

	it('breaks the run on a cool day or a day with no reading', () => {
		const readings = [...hotDays('2026-06-01', 2), { date: '2026-06-03', tempC: 54.9 }, ...hotDays('2026-06-04', 2)];
		expect(pfrpProgress('in_vessel', readings, []).met).toBe(false);
		const gap = [...hotDays('2026-06-01', 2), ...hotDays('2026-06-04', 2)];
		expect(pfrpProgress('in_vessel', gap, []).days).toBe(2);
	});

	it('counts a day only when every reading that day is hot enough', () => {
		const readings = [
			{ date: '2026-06-01', tempC: 60 },
			{ date: '2026-06-02', tempC: 61 },
			{ date: '2026-06-02', tempC: 50 },
			{ date: '2026-06-03', tempC: 62 }
		];
		expect(pfrpProgress('aerated_static', readings, []).days).toBe(1);
	});

	it('meets the aerated static pile rule after 3 days', () => {
		expect(pfrpProgress('aerated_static', hotDays('2026-01-01', 3), []).met).toBe(true);
	});
});

describe('pileSchedule', () => {
	const base: PileDates = {
		status: 'building',
		builtOn: '2026-01-01',
		closedOn: null,
		curingStartedOn: null,
		finishedOn: null,
		activeDays: 30,
		cureDays: 60
	};

	it('moves a building pile’s finish date forward as it keeps taking material', () => {
		expect(pileSchedule(base, '2026-01-10').finishOn).toBe(addDays('2026-01-10', 90));
		expect(pileSchedule(base, '2026-01-20').finishOn).toBe(addDays('2026-01-20', 90));
	});

	it('counts down from the close date for an active pile', () => {
		const s = pileSchedule({ ...base, status: 'active', closedOn: '2026-01-21' }, '2026-02-01');
		expect(s.finishOn).toBe('2026-04-21');
		expect(s.daysLeft).toBe(79);
		expect(s.overdue).toBe(false);
	});

	it('counts down the cure for a curing pile and flags overdue ones', () => {
		const curing = { ...base, status: 'curing' as const, closedOn: '2026-01-21', curingStartedOn: '2026-02-20' };
		expect(pileSchedule(curing, '2026-03-01').daysLeft).toBe(51);
		const late = pileSchedule(curing, '2026-05-01');
		expect(late.daysLeft).toBe(0);
		expect(late.overdue).toBe(true);
	});

	it('reports finished piles as done', () => {
		const s = pileSchedule({ ...base, status: 'finished', finishedOn: '2026-04-30' }, '2026-06-01');
		expect(s).toMatchObject({ finishOn: '2026-04-30', daysLeft: 0, progress: 1 });
	});

	it('walks the lifecycle in order', () => {
		expect(nextStatus('building')).toBe('active');
		expect(nextStatus('active')).toBe('curing');
		expect(nextStatus('curing')).toBe('finished');
		expect(nextStatus('finished')).toBeNull();
	});
});
