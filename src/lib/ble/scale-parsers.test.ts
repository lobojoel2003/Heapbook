import { describe, expect, it } from 'vitest';
import { parseScaleLine, parseWeightMeasurement } from './scale-parsers.ts';

function measurement(flags: number, raw: number) {
	const view = new DataView(new ArrayBuffer(3));
	view.setUint8(0, flags);
	view.setUint16(1, raw, true);
	return view;
}

describe('parseWeightMeasurement (GATT 0x2A9D)', () => {
	it('decodes SI weights at 0.005 kg resolution', () => {
		expect(parseWeightMeasurement(measurement(0x00, 2000))).toEqual({ kg: 10, stable: true, unit: 'kg' });
	});

	it('decodes imperial weights at 0.01 lb resolution', () => {
		const r = parseWeightMeasurement(measurement(0x01, 1234));
		expect(r?.unit).toBe('lb');
		expect(r?.kg).toBeCloseTo(12.34 * 0.45359237, 6);
	});

	it('ignores extra fields signalled by other flag bits', () => {
		const view = new DataView(new ArrayBuffer(10));
		view.setUint8(0, 0b0110);
		view.setUint16(1, 400, true);
		expect(parseWeightMeasurement(view)?.kg).toBe(2);
	});

	it('rejects "measurement unsuccessful" and short packets', () => {
		expect(parseWeightMeasurement(measurement(0, 0xffff))).toBeNull();
		expect(parseWeightMeasurement(new DataView(new ArrayBuffer(2)))).toBeNull();
	});
});

describe('parseScaleLine (UART text scales)', () => {
	it('reads plain lines with units', () => {
		expect(parseScaleLine('12.5 lb')?.kg).toBeCloseTo(12.5 * 0.45359237, 6);
		expect(parseScaleLine('3.20kg')).toMatchObject({ kg: 3.2, unit: 'kg', stable: true });
		expect(parseScaleLine('850 g')?.kg).toBeCloseTo(0.85, 6);
		expect(parseScaleLine('16 oz')?.kg).toBeCloseTo(0.45359237, 6);
	});

	it('reads indicator frames and their stability flag', () => {
		expect(parseScaleLine('ST,GS,+  12.34kg')).toMatchObject({ kg: 12.34, stable: true });
		expect(parseScaleLine('US,GS,+  12.30kg')).toMatchObject({ stable: false });
	});

	it('assumes kilograms without a unit and accepts decimal commas', () => {
		expect(parseScaleLine('4,5')?.kg).toBeCloseTo(4.5, 6);
	});

	it('returns null for noise', () => {
		expect(parseScaleLine('')).toBeNull();
		expect(parseScaleLine('ERR')).toBeNull();
	});
});
