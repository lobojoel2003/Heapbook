import { addDays, daysBetween } from './dates.ts';

export type PileMethod = 'windrow' | 'turned_bin' | 'aerated_static' | 'in_vessel' | 'passive';
export type PileStatus = 'building' | 'active' | 'curing' | 'finished';

export const PILE_METHODS: { value: PileMethod; label: string; description: string }[] = [
	{ value: 'turned_bin', label: 'Turned bins', description: 'Bays or bins turned by hand or loader' },
	{ value: 'windrow', label: 'Windrow', description: 'Long turned rows' },
	{ value: 'aerated_static', label: 'Aerated static pile', description: 'Forced or passive aeration, not turned' },
	{ value: 'in_vessel', label: 'In-vessel', description: 'Rotating drum or enclosed vessel' },
	{ value: 'passive', label: 'Passive pile', description: 'Left to break down slowly' }
];

export const PILE_STATUSES: { value: PileStatus; label: string }[] = [
	{ value: 'building', label: 'Building' },
	{ value: 'active', label: 'Active' },
	{ value: 'curing', label: 'Curing' },
	{ value: 'finished', label: 'Finished' }
];

export const methodLabel = (m: PileMethod) => PILE_METHODS.find((x) => x.value === m)?.label ?? m;
export const statusLabel = (s: PileStatus) => PILE_STATUSES.find((x) => x.value === s)?.label ?? s;

/** 55 °C (131 °F): the PFRP temperature in 40 CFR 503, Appendix B. */
export const PFRP_TEMP_C = 55;

export interface PfrpRule {
	days: number;
	turns: number;
	label: string;
}

/**
 * Process to Further Reduce Pathogens, after 40 CFR Part 503 Appendix B:
 * turned systems hold 55 °C or higher for 15 days with at least five turnings;
 * aerated static piles and in-vessel systems hold 55 °C or higher for 3 days.
 */
export function pfrpRule(method: PileMethod): PfrpRule | null {
	switch (method) {
		case 'windrow':
		case 'turned_bin':
			return { days: 15, turns: 5, label: '15 days at 55 °C or higher, with 5 turns' };
		case 'aerated_static':
		case 'in_vessel':
			return { days: 3, turns: 0, label: '3 days at 55 °C or higher' };
		default:
			return null;
	}
}

export interface DatedReading {
	/** Local calendar date of the reading (YYYY-MM-DD). */
	date: string;
	tempC: number;
}

export interface PfrpProgress {
	rule: PfrpRule | null;
	met: boolean;
	/** Qualifying days in the best run so far. */
	days: number;
	/** Turns recorded during that run. */
	turns: number;
	runStart: string | null;
	runEnd: string | null;
}

/**
 * Finds the longest run of consecutive calendar days on which every reading was at or above
 * 55 °C. A day without a reading breaks the run: Heapbook only counts what was measured.
 */
export function pfrpProgress(method: PileMethod, readings: DatedReading[], turnDates: string[]): PfrpProgress {
	const rule = pfrpRule(method);
	const empty: PfrpProgress = { rule, met: false, days: 0, turns: 0, runStart: null, runEnd: null };
	if (!rule || readings.length === 0) return empty;

	const minByDay = new Map<string, number>();
	for (const r of readings) {
		const prev = minByDay.get(r.date);
		minByDay.set(r.date, prev === undefined ? r.tempC : Math.min(prev, r.tempC));
	}
	const days = [...minByDay.keys()].sort();

	const runs: { start: string; end: string; days: number }[] = [];
	let current: { start: string; end: string; days: number } | null = null;
	for (const day of days) {
		const hot = (minByDay.get(day) ?? 0) >= PFRP_TEMP_C;
		if (!hot) {
			current = null;
			continue;
		}
		if (current && daysBetween(current.end, day) === 1) {
			current.end = day;
			current.days += 1;
		} else {
			current = { start: day, end: day, days: 1 };
			runs.push(current);
		}
	}
	if (runs.length === 0) return empty;

	const scored = runs.map((run) => {
		const turns = turnDates.filter((d) => d >= run.start && d <= run.end).length;
		const met = run.days >= rule.days && turns >= rule.turns;
		return { ...run, turns, met };
	});
	// Prefer a run that meets the rule, then the longest, then the most recent.
	scored.sort((a, b) => Number(b.met) - Number(a.met) || b.days - a.days || (a.end < b.end ? 1 : -1));
	const best = scored[0];
	return {
		rule,
		met: best.met,
		days: best.days,
		turns: best.turns,
		runStart: best.start,
		runEnd: best.end
	};
}

export interface PileDates {
	status: PileStatus;
	builtOn: string;
	closedOn: string | null;
	curingStartedOn: string | null;
	finishedOn: string | null;
	activeDays: number;
	cureDays: number;
}

export interface PileSchedule {
	/** Expected (or actual) date the compost is finished. */
	finishOn: string;
	/** Days until finished; 0 once finished or overdue. */
	daysLeft: number;
	overdue: boolean;
	/** 0–1 share of the expected timeline that has passed. */
	progress: number;
	/** Day of the current phase, starting at 1. */
	phaseDay: number;
}

/**
 * Estimates when a pile will be finished. A pile that is still building is assumed to close
 * today, so its date moves forward until it stops taking material.
 */
export function pileSchedule(p: PileDates, today: string): PileSchedule {
	if (p.status === 'finished' && p.finishedOn) {
		return {
			finishOn: p.finishedOn,
			daysLeft: 0,
			overdue: false,
			progress: 1,
			phaseDay: daysBetween(p.builtOn, p.finishedOn) + 1
		};
	}
	let finishOn: string;
	let phaseStart: string;
	if (p.status === 'curing' && p.curingStartedOn) {
		finishOn = addDays(p.curingStartedOn, p.cureDays);
		phaseStart = p.curingStartedOn;
	} else if (p.status === 'active' && p.closedOn) {
		finishOn = addDays(p.closedOn, p.activeDays + p.cureDays);
		phaseStart = p.closedOn;
	} else {
		const close = p.closedOn ?? (today > p.builtOn ? today : p.builtOn);
		finishOn = addDays(close, p.activeDays + p.cureDays);
		phaseStart = p.builtOn;
	}
	const total = Math.max(1, daysBetween(p.builtOn, finishOn));
	const elapsed = Math.max(0, daysBetween(p.builtOn, today));
	const left = daysBetween(today, finishOn);
	return {
		finishOn,
		daysLeft: Math.max(0, left),
		overdue: left < 0,
		progress: Math.min(1, elapsed / total),
		phaseDay: Math.max(1, daysBetween(phaseStart, today) + 1)
	};
}

/** The next status in the pile lifecycle, or null when finished. */
export function nextStatus(status: PileStatus): PileStatus | null {
	const order: PileStatus[] = ['building', 'active', 'curing', 'finished'];
	const i = order.indexOf(status);
	return i >= 0 && i < order.length - 1 ? order[i + 1] : null;
}
