/**
 * Parsers for the two kinds of Bluetooth scale Heapbook talks to:
 *
 * 1. Scales that implement the standard Bluetooth SIG Weight Scale Service (0x181D),
 *    which notify a Weight Measurement characteristic (0x2A9D).
 * 2. Scales and DIY load cells (HX711 + ESP32 and similar) that stream text lines over a
 *    Nordic UART Service, such as "12.34 lb" or the indicator format "ST,GS,+  12.34kg".
 */

import { KG_PER_LB } from '../units.ts';

export interface ScaleReading {
	kg: number;
	/** True when the scale reports the weight has settled. */
	stable: boolean;
	/** The unit the scale displayed. */
	unit: 'kg' | 'lb' | 'g' | 'oz';
}

/**
 * Decodes a Weight Measurement (0x2A9D) value.
 * Byte 0 holds flags: bit 0 picks the unit (0 = SI, resolution 0.005 kg; 1 = imperial,
 * resolution 0.01 lb). The weight follows as a little-endian uint16. 0xFFFF means
 * "measurement unsuccessful".
 */
export function parseWeightMeasurement(view: DataView): ScaleReading | null {
	if (view.byteLength < 3) return null;
	const flags = view.getUint8(0);
	const raw = view.getUint16(1, true);
	if (raw === 0xffff) return null;
	const imperial = (flags & 0x01) === 0x01;
	const kg = imperial ? raw * 0.01 * KG_PER_LB : raw * 0.005;
	return { kg, stable: true, unit: imperial ? 'lb' : 'kg' };
}

const UNIT_TO_KG: Record<string, { factor: number; unit: ScaleReading['unit'] }> = {
	kg: { factor: 1, unit: 'kg' },
	kgs: { factor: 1, unit: 'kg' },
	g: { factor: 0.001, unit: 'g' },
	lb: { factor: KG_PER_LB, unit: 'lb' },
	lbs: { factor: KG_PER_LB, unit: 'lb' },
	oz: { factor: KG_PER_LB / 16, unit: 'oz' }
};

/**
 * Parses one text line from a UART scale. Accepts plain lines ("12.5 lb", "-0.20kg") and the
 * common indicator frame "ST,GS,+  12.34kg" (ST = stable, US = unstable; GS/NT = gross/net).
 * A line without a unit is read as kilograms.
 */
export function parseScaleLine(line: string): ScaleReading | null {
	const text = line.trim();
	if (!text) return null;
	let stable = true;
	if (/^US\b/i.test(text) || /\bunstable\b/i.test(text)) stable = false;
	const match = text.match(/([+-]?\s*\d+(?:[.,]\d+)?)\s*(kgs?|lbs?|g|oz)?\b/i);
	if (!match) return null;
	const value = Number(match[1].replace(/\s+/g, '').replace(',', '.'));
	if (!Number.isFinite(value)) return null;
	const key = (match[2] ?? 'kg').toLowerCase();
	const conv = UNIT_TO_KG[key];
	if (!conv) return null;
	return { kg: value * conv.factor, stable, unit: conv.unit };
}
