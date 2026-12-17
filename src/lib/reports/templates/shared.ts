import { formatDate, monthLabel } from '../../dates.ts';
import {
	bulkVolumeValue,
	bulkVolumeUnit,
	formatNumber,
	kgToLb,
	kgToShortTons,
	lToYd3,
	weightUnit,
	weightValue,
	type UnitSystem
} from '../../units.ts';
import type { ReportDataset } from '../types.ts';

export const SOURCE_LABELS: Record<string, string> = {
	resident: 'Residents',
	business: 'Businesses',
	school: 'Schools',
	institution: 'Institutions',
	hauler: 'Hauler routes',
	event: 'Events',
	other: 'Other'
};

export const USE_LABELS: Record<string, string> = {
	garden: 'Community gardens',
	giveaway: 'Resident giveaways',
	sale: 'Sold',
	on_site: 'Used on site',
	landscaping: 'Parks and landscaping',
	other: 'Other'
};

export const KIND_LABELS: Record<string, string> = {
	food_scraps: 'Food scraps',
	carbon: 'Carbon (browns)',
	yard_trim: 'Yard trimmings',
	other: 'Other'
};

export function sum<T>(rows: T[], pick: (r: T) => number): number {
	return rows.reduce((acc, r) => acc + pick(r), 0);
}

export function totals(data: ReportDataset) {
	const totalKg = sum(data.materials, (m) => m.weightKg);
	const foodKg = sum(
		data.materials.filter((m) => m.kind === 'food_scraps'),
		(m) => m.weightKg
	);
	const foodL = sum(
		data.materials.filter((m) => m.kind === 'food_scraps'),
		(m) => m.volumeL
	);
	const estimatedKg = sum(data.materials, (m) => m.estimatedKg);
	const producedKg = sum(data.batches, (b) => b.weightKg);
	const producedL = sum(data.batches, (b) => b.volumeL);
	const distributedKg = sum(data.distributions, (d) => d.weightKg);
	const distributedL = sum(data.distributions, (d) => d.volumeL);
	return {
		totalKg,
		foodKg,
		foodL,
		estimatedKg,
		producedKg,
		producedL,
		distributedKg,
		distributedL
	};
}

/** Weight in the site's units, e.g. "12,345 lb". */
export function w(kg: number, system: UnitSystem): string {
	const v = weightValue(kg, system);
	return `${formatNumber(v, v < 100 ? 1 : 0)} ${weightUnit(system)}`;
}

/** Bulk volume in the site's units, e.g. "4.2 yd³". */
export function bv(l: number, system: UnitSystem): string {
	return `${formatNumber(bulkVolumeValue(l, system), 1)} ${bulkVolumeUnit(system)}`;
}

const fixed = (value: number, digits: number) =>
	value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const lb = (kg: number) => fixed(kgToLb(kg), 0);
export const tons = (kg: number) => fixed(kgToShortTons(kg), 2);
export const yd3 = (l: number) => fixed(lToYd3(l), 1);
export const pct = (part: number, whole: number) => (whole > 0 ? `${formatNumber((part / whole) * 100, 1)}%` : '—');

export function periodLabel(data: ReportDataset): string {
	return `${formatDate(data.period.start)} – ${formatDate(data.period.end)}`;
}

export { formatDate, monthLabel, formatNumber };

export function methodologyNotes(data: ReportDataset): string[] {
	const t = totals(data);
	const notes = [
		`Weights come from ${data.dropoffCount.toLocaleString('en-US')} drop-offs logged in Heapbook between ${periodLabel(data)}.`
	];
	if (t.estimatedKg > 0) {
		notes.push(
			`${pct(t.estimatedKg, t.totalKg)} of the weight was estimated from container volumes using each material's bulk density (food scraps default: 463 lb/yd³, U.S. EPA Volume-to-Weight Conversion Factors, 2016). The rest was weighed.`
		);
	} else {
		notes.push('Every drop-off in this period was weighed.');
	}
	return notes;
}
