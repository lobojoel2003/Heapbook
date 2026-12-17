/** Helpers for reading FormData safely. */

export function text(form: FormData, key: string, max = 500): string {
	const v = form.get(key);
	return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

export function optionalText(form: FormData, key: string, max = 500): string | null {
	return text(form, key, max) || null;
}

export function number(form: FormData, key: string): number {
	const raw = text(form, key, 50).replace(/,/g, '');
	return raw === '' ? Number.NaN : Number(raw);
}

export function optionalNumber(form: FormData, key: string): number | null {
	const n = number(form, key);
	return Number.isFinite(n) ? n : null;
}

export function bool(form: FormData, key: string): boolean {
	const v = form.get(key);
	return v === 'on' || v === 'true' || v === '1';
}

export function isoDate(form: FormData, key: string): string | null {
	const v = text(form, key, 10);
	return /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null;
}

export function oneOf<T extends string>(form: FormData, key: string, options: readonly T[], fallback: T): T {
	const v = text(form, key, 50) as T;
	return options.includes(v) ? v : fallback;
}

export function isValidTimezone(tz: string): boolean {
	try {
		new Intl.DateTimeFormat('en-US', { timeZone: tz });
		return true;
	} catch {
		return false;
	}
}

/**
 * Turns a local date and time typed in a form ("2026-05-03", "14:30") into an instant, read in
 * the site's timezone.
 */
export function localDateTime(date: string, time: string, timeZone: string): Date | null {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
	const [y, mo, d] = date.split('-').map(Number);
	const [h, mi] = time.split(':').map(Number);
	const guess = Date.UTC(y, mo - 1, d, h, mi);
	// Find the offset of the zone at that moment, then correct for it.
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone,
		hourCycle: 'h23',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit'
	}).formatToParts(new Date(guess));
	const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
	const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
	return new Date(guess - (asUtc - guess));
}
