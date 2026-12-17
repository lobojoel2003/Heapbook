import { describe, expect, it } from 'vitest';
import { reportToCsv, toCsvRow } from '../csv.ts';
import { sampleDataset } from '../fixtures.ts';
import { getTemplate, TEMPLATES, templatesForState } from './index.ts';

describe('template registry', () => {
	it('offers funder templates everywhere and New York’s only in New York', () => {
		expect(templatesForState('NY').map((t) => t.id)).toEqual([
			'funder-grant',
			'funder-city',
			'state-ny',
			'state-generic'
		]);
		expect(templatesForState('CA').map((t) => t.id)).toEqual(['funder-grant', 'funder-city', 'state-generic']);
		expect(getTemplate('nope')).toBeUndefined();
	});

	it.each(TEMPLATES.map((t) => [t.id, t] as const))('%s builds a complete document', (_id, template) => {
		const doc = template.build(sampleDataset());
		expect(doc.templateId).toBe(template.id);
		expect(doc.highlights.length).toBeGreaterThan(0);
		expect(doc.sections.length).toBeGreaterThan(0);
		expect(doc.notes.length).toBeGreaterThan(0);
		for (const section of doc.sections) {
			for (const block of section.blocks) {
				if (block.type === 'table') {
					for (const row of block.rows) expect(row).toHaveLength(block.columns.length);
					if (block.footer) expect(block.footer).toHaveLength(block.columns.length);
				}
			}
		}
		expect(JSON.stringify(doc)).not.toMatch(/NaN|undefined|Infinity/);
	});

	it.each(TEMPLATES.map((t) => [t.id, t] as const))('%s survives a period with no activity', (_id, template) => {
		const empty = sampleDataset({
			materials: [],
			months: [{ month: '2025-01', days: 31, foodScrapsKg: 0, foodScrapsL: 0, otherKg: 0, count: 0 }],
			weeks: [],
			sources: [],
			dropoffCount: 0,
			activeDays: 0,
			contamination: { none: 0, low: 0, high: 0 },
			piles: { started: 0, finished: 0, pfrpMet: 0, onHand: 0, onHandInputKg: 0 },
			batches: [],
			distributions: [],
			residues: { weightKg: 0, destinations: [] },
			volunteers: { shifts: 0, people: 0, hours: 0 }
		});
		expect(JSON.stringify(template.build(empty))).not.toMatch(/NaN|undefined|Infinity/);
	});
});

describe('state-ny', () => {
	it('reports tons and cubic yards and the exemption result', () => {
		const doc = getTemplate('state-ny')!.build(sampleDataset());
		const highlights = Object.fromEntries(doc.highlights.map((h) => [h.label, h.value]));
		expect(highlights['Food scraps received']).toBe('10.00 tons');
		expect(highlights['All feedstock received']).toBe('13.00 tons');
		expect(highlights['Compost produced']).toBe('3.5 yd³');
		expect(highlights['Part 361-3 status']).toBe('Exempt');
		expect(doc.notes.some((n) => n.includes('not an official DEC form'))).toBe(true);
	});
});

describe('funder-grant', () => {
	it('leads with pounds diverted in the site’s units', () => {
		const doc = getTemplate('funder-grant')!.build(sampleDataset());
		expect(doc.highlights[0]).toMatchObject({ label: 'Food scraps diverted', value: '20,000 lb' });
		const narrative = doc.sections.flatMap((s) => s.blocks).filter((b) => b.type === 'narrative');
		expect(narrative).toHaveLength(3);
	});

	it('says how much was estimated from bucket volumes', () => {
		const doc = getTemplate('funder-grant')!.build(sampleDataset());
		expect(doc.notes.join(' ')).toContain('80.8%');
	});
});

describe('csv', () => {
	it('quotes cells that need it', () => {
		expect(toCsvRow(['a', 'b,c', 'say "hi"', null, 3])).toBe('a,"b,c","say ""hi""",,3');
	});

	it('defuses spreadsheet formulas but keeps negative numbers', () => {
		expect(toCsvRow(['=HYPERLINK("x")', '@SUM(A1)', '+1+1', '-12.5', '-3'])).toBe(
			`"'=HYPERLINK(""x"")",'@SUM(A1),'+1+1,-12.5,-3`
		);
	});

	it('flattens a report into rows', () => {
		const csv = reportToCsv(getTemplate('funder-city')!.build(sampleDataset()));
		expect(csv).toContain('Organics diversion summary');
		expect(csv).toContain('Material,Type,Drop-offs,Weight,Share');
		expect(csv.endsWith('\r\n')).toBe(true);
	});
});
