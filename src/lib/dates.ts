/** Date helpers. Calendar dates travel as ISO strings (YYYY-MM-DD) to avoid timezone drift. */

const DAY_MS = 86_400_000;

export function parseIsoDate(iso: string): Date {
	const [y, m, d] = iso.split('-').map(Number);
	return new Date(Date.UTC(y, m - 1, d));
}

export function toIsoDate(date: Date): string {
	return date.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
	return toIsoDate(new Date(parseIsoDate(iso).getTime() + days * DAY_MS));
}

/** Whole days from a to b (b − a). */
export function daysBetween(a: string, b: string): number {
	return Math.round((parseIsoDate(b).getTime() - parseIsoDate(a).getTime()) / DAY_MS);
}

/** Today's calendar date in an IANA timezone. */
export function todayIn(timeZone: string, now = new Date()): string {
	return localDate(now, timeZone);
}

/** The calendar date of an instant in an IANA timezone. */
export function localDate(instant: Date | string, timeZone: string): string {
	const d = typeof instant === 'string' ? new Date(instant) : instant;
	const parts = new Intl.DateTimeFormat('en-CA', {
		timeZone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).formatToParts(d);
	const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
	return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Monday of the ISO week that contains the date. */
export function weekStart(iso: string): string {
	const dow = parseIsoDate(iso).getUTCDay();
	return addDays(iso, -((dow + 6) % 7));
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = {}): string {
	return parseIsoDate(iso).toLocaleDateString('en-US', {
		timeZone: 'UTC',
		month: 'short',
		day: 'numeric',
		year: 'numeric',
		...opts
	});
}

export function formatTime(instant: Date | string, timeZone: string): string {
	return new Date(instant).toLocaleTimeString('en-US', {
		timeZone,
		hour: 'numeric',
		minute: '2-digit'
	});
}

export function formatDateTime(instant: Date | string, timeZone: string): string {
	return new Date(instant).toLocaleString('en-US', {
		timeZone,
		month: 'short',
		day: 'numeric',
		hour: 'numeric',
		minute: '2-digit'
	});
}

export function monthKey(iso: string): string {
	return iso.slice(0, 7);
}

export function monthLabel(key: string): string {
	return parseIsoDate(`${key}-01`).toLocaleDateString('en-US', {
		timeZone: 'UTC',
		month: 'short',
		year: 'numeric'
	});
}

/** Every month key (YYYY-MM) from the month of `from` through the month of `to`. */
export function monthsBetween(from: string, to: string): string[] {
	const out: string[] = [];
	let [y, m] = from.split('-').map(Number);
	const [ty, tm] = to.split('-').map(Number);
	while (y < ty || (y === ty && m <= tm)) {
		out.push(`${y}-${String(m).padStart(2, '0')}`);
		m += 1;
		if (m > 12) {
			m = 1;
			y += 1;
		}
	}
	return out;
}

/** Days of a month (YYYY-MM) that fall inside [from, to]. */
export function daysOfMonthWithin(month: string, from: string, to: string): number {
	const [y, m] = month.split('-').map(Number);
	const first = `${month}-01`;
	const last = `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`;
	const start = from > first ? from : first;
	const end = to < last ? to : last;
	return end < start ? 0 : daysBetween(start, end) + 1;
}
