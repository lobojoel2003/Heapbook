/**
 * Unit handling. Heapbook stores SI values (kg, litres, °C, kg/m³) and converts at the edges.
 */

export type UnitSystem = 'imperial' | 'metric';

export const KG_PER_LB = 0.45359237;
export const L_PER_GAL = 3.785411784;
export const L_PER_YD3 = 764.554857984;
export const LB_PER_SHORT_TON = 2000;
/** 1 lb/yd³ expressed in kg/m³. */
export const KG_M3_PER_LB_YD3 = KG_PER_LB / (L_PER_YD3 / 1000);

export const kgToLb = (kg: number) => kg / KG_PER_LB;
export const lbToKg = (lb: number) => lb * KG_PER_LB;
export const lToGal = (l: number) => l / L_PER_GAL;
export const galToL = (gal: number) => gal * L_PER_GAL;
export const lToYd3 = (l: number) => l / L_PER_YD3;
export const yd3ToL = (yd3: number) => yd3 * L_PER_YD3;
export const kgToShortTons = (kg: number) => kgToLb(kg) / LB_PER_SHORT_TON;
export const cToF = (c: number) => (c * 9) / 5 + 32;
export const fToC = (f: number) => ((f - 32) * 5) / 9;
export const lbYd3ToKgM3 = (lbYd3: number) => lbYd3 * KG_M3_PER_LB_YD3;
export const kgM3ToLbYd3 = (kgM3: number) => kgM3 / KG_M3_PER_LB_YD3;

/** Estimated weight of a volume of material, given its bulk density. */
export function estimateWeightKg(volumeL: number, densityKgM3: number): number {
	if (!(volumeL >= 0) || !(densityKgM3 > 0)) return 0;
	return (volumeL / 1000) * densityKgM3;
}

const numberFormat = (digits: number) =>
	new Intl.NumberFormat('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 });

export function round(value: number, digits = 0): number {
	const f = 10 ** digits;
	return Math.round(value * f) / f;
}

/** The display value of a weight in the site's unit system. */
export function weightValue(kg: number, system: UnitSystem): number {
	return system === 'imperial' ? kgToLb(kg) : kg;
}

export function weightUnit(system: UnitSystem): 'lb' | 'kg' {
	return system === 'imperial' ? 'lb' : 'kg';
}

/** Converts a weight typed in the site's unit back to kg. */
export function weightToKg(value: number, system: UnitSystem): number {
	return system === 'imperial' ? lbToKg(value) : value;
}

export function formatWeight(kg: number, system: UnitSystem, digits?: number): string {
	const v = weightValue(kg, system);
	const d = digits ?? (Math.abs(v) < 100 ? 1 : 0);
	return `${numberFormat(d).format(v)} ${weightUnit(system)}`;
}

/** Large totals: tons for imperial (short tons), tonnes for metric. */
export function formatMass(kg: number, system: UnitSystem): string {
	if (system === 'imperial') {
		const lb = kgToLb(kg);
		if (lb >= 10_000) return `${numberFormat(1).format(lb / LB_PER_SHORT_TON)} tons`;
		return `${numberFormat(0).format(lb)} lb`;
	}
	if (kg >= 10_000) return `${numberFormat(1).format(kg / 1000)} t`;
	return `${numberFormat(0).format(kg)} kg`;
}

export function volumeValue(l: number, system: UnitSystem): number {
	return system === 'imperial' ? lToGal(l) : l;
}

export function volumeUnit(system: UnitSystem): 'gal' | 'L' {
	return system === 'imperial' ? 'gal' : 'L';
}

export function volumeToL(value: number, system: UnitSystem): number {
	return system === 'imperial' ? galToL(value) : value;
}

export function formatVolume(l: number, system: UnitSystem, digits?: number): string {
	const v = volumeValue(l, system);
	const d = digits ?? (Math.abs(v) < 10 ? 1 : 0);
	return `${numberFormat(d).format(v)} ${volumeUnit(system)}`;
}

/** Bulk volumes (piles, finished compost): cubic yards or cubic metres. */
export function bulkVolumeValue(l: number, system: UnitSystem): number {
	return system === 'imperial' ? lToYd3(l) : l / 1000;
}

export function bulkVolumeUnit(system: UnitSystem): 'yd³' | 'm³' {
	return system === 'imperial' ? 'yd³' : 'm³';
}

export function bulkVolumeToL(value: number, system: UnitSystem): number {
	return system === 'imperial' ? yd3ToL(value) : value * 1000;
}

export function formatBulkVolume(l: number, system: UnitSystem, digits = 1): string {
	return `${numberFormat(digits).format(bulkVolumeValue(l, system))} ${bulkVolumeUnit(system)}`;
}

export function densityValue(kgM3: number, system: UnitSystem): number {
	return system === 'imperial' ? kgM3ToLbYd3(kgM3) : kgM3;
}

export function densityUnit(system: UnitSystem): 'lb/yd³' | 'kg/m³' {
	return system === 'imperial' ? 'lb/yd³' : 'kg/m³';
}

export function densityToKgM3(value: number, system: UnitSystem): number {
	return system === 'imperial' ? lbYd3ToKgM3(value) : value;
}

export function temperatureValue(c: number, system: UnitSystem): number {
	return system === 'imperial' ? cToF(c) : c;
}

export function temperatureUnit(system: UnitSystem): '°F' | '°C' {
	return system === 'imperial' ? '°F' : '°C';
}

export function temperatureToC(value: number, system: UnitSystem): number {
	return system === 'imperial' ? fToC(value) : value;
}

export function formatTemperature(c: number, system: UnitSystem): string {
	return `${Math.round(temperatureValue(c, system))}${temperatureUnit(system)}`;
}

export function formatNumber(value: number, digits = 0): string {
	return numberFormat(digits).format(value);
}
