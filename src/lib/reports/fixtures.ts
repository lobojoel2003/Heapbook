import { galToL, lbToKg, yd3ToL } from '../units.ts';
import type { ReportDataset } from './types.ts';

/** A small, hand-checkable year for template tests. */
export function sampleDataset(overrides: Partial<ReportDataset> = {}): ReportDataset {
	return {
		site: {
			name: 'Test Garden Compost',
			address: '1 Test St',
			city: 'Albany',
			state: 'NY',
			postalCode: '12207',
			registrationNumber: null,
			timezone: 'America/New_York',
			unitSystem: 'imperial'
		},
		period: { start: '2025-01-01', end: '2025-12-31' },
		generatedAt: '2026-01-05T15:00:00.000Z',
		materials: [
			{
				name: 'Food scraps',
				kind: 'food_scraps',
				colorSlot: 1,
				weightKg: lbToKg(20_000),
				volumeL: yd3ToL(43.2),
				estimatedKg: lbToKg(15_000),
				count: 1500
			},
			{
				name: 'Leaves',
				kind: 'carbon',
				colorSlot: 2,
				weightKg: lbToKg(6_000),
				volumeL: yd3ToL(24),
				estimatedKg: lbToKg(6_000),
				count: 100
			}
		],
		months: Array.from({ length: 12 }, (_, i) => ({
			month: `2025-${String(i + 1).padStart(2, '0')}`,
			days: new Date(Date.UTC(2025, i + 1, 0)).getUTCDate(),
			foodScrapsKg: lbToKg(20_000 / 12),
			foodScrapsL: yd3ToL(43.2 / 12),
			otherKg: lbToKg(500),
			count: 133
		})),
		weeks: [
			{ weekStart: '2025-06-02', foodScrapsKg: lbToKg(450), foodScrapsL: galToL(200) },
			{ weekStart: '2025-06-09', foodScrapsKg: lbToKg(520), foodScrapsL: galToL(230) }
		],
		sources: [
			{ source: 'resident', weightKg: lbToKg(18_000), count: 1400 },
			{ source: 'business', weightKg: lbToKg(8_000), count: 200 }
		],
		dropoffCount: 1600,
		activeDays: 150,
		contamination: { none: 1500, low: 90, high: 10 },
		piles: { started: 17, finished: 15, pfrpMet: 12, onHand: 4, onHandInputKg: lbToKg(9_000) },
		batches: [
			{ code: 'B-2025-01', finishedOn: '2025-04-01', volumeL: yd3ToL(1.5), weightKg: lbToKg(1500) },
			{ code: 'B-2025-02', finishedOn: '2025-05-01', volumeL: yd3ToL(2), weightKg: lbToKg(2000) }
		],
		distributions: [{ use: 'garden', volumeL: yd3ToL(3), weightKg: lbToKg(3000), count: 4 }],
		residues: { weightKg: lbToKg(200), destinations: ['City trash'] },
		volunteers: { shifts: 150, people: 600, hours: 2100 },
		...overrides
	};
}
