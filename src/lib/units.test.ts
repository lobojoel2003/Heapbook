import { describe, expect, it } from 'vitest';
import {
	bulkVolumeToL,
	cToF,
	densityToKgM3,
	densityValue,
	estimateWeightKg,
	fToC,
	formatMass,
	formatWeight,
	galToL,
	kgToLb,
	lbYd3ToKgM3,
	lToYd3,
	weightToKg
} from './units.ts';

describe('conversions', () => {
	it('round-trips pounds and kilograms', () => {
		expect(kgToLb(0.45359237)).toBeCloseTo(1, 10);
		expect(weightToKg(10, 'imperial')).toBeCloseTo(4.5359237, 6);
		expect(weightToKg(10, 'metric')).toBe(10);
	});

	it('converts temperature both ways', () => {
		expect(cToF(55)).toBeCloseTo(131, 6);
		expect(fToC(131)).toBeCloseTo(55, 6);
	});

	it('converts gallons and cubic yards', () => {
		expect(galToL(5)).toBeCloseTo(18.927, 3);
		expect(lToYd3(764.554857984)).toBeCloseTo(1, 10);
		expect(bulkVolumeToL(2, 'imperial')).toBeCloseTo(1529.11, 2);
		expect(bulkVolumeToL(2, 'metric')).toBe(2000);
	});

	it('converts densities between lb/yd³ and kg/m³', () => {
		expect(lbYd3ToKgM3(463)).toBeCloseTo(274.69, 2);
		expect(densityValue(lbYd3ToKgM3(463), 'imperial')).toBeCloseTo(463, 6);
		expect(densityToKgM3(300, 'metric')).toBe(300);
	});
});

describe('estimateWeightKg', () => {
	it('turns a full 5 gallon bucket of food scraps into about 11.5 lb at EPA density', () => {
		const kg = estimateWeightKg(galToL(5), lbYd3ToKgM3(463));
		expect(kgToLb(kg)).toBeCloseTo(11.46, 2);
	});

	it('returns zero for bad input rather than NaN', () => {
		expect(estimateWeightKg(-1, 100)).toBe(0);
		expect(estimateWeightKg(10, 0)).toBe(0);
		expect(estimateWeightKg(Number.NaN, 100)).toBe(0);
	});
});

describe('formatting', () => {
	it('formats weights in the site unit', () => {
		expect(formatWeight(4.5359237, 'imperial')).toBe('10 lb');
		expect(formatWeight(100, 'imperial')).toBe('220 lb');
		expect(formatWeight(2.5, 'metric')).toBe('2.5 kg');
	});

	it('switches to tons for large totals', () => {
		expect(formatMass(lbToKgFor(25_000), 'imperial')).toBe('12.5 tons');
		expect(formatMass(lbToKgFor(900), 'imperial')).toBe('900 lb');
		expect(formatMass(12_000, 'metric')).toBe('12 t');
	});
});

function lbToKgFor(lb: number) {
	return lb * 0.45359237;
}
