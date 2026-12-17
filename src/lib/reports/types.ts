import type { UnitSystem } from '../units.ts';

export type MaterialKind = 'food_scraps' | 'carbon' | 'yard_trim' | 'other';

export interface ReportSite {
	name: string;
	address: string | null;
	city: string | null;
	state: string;
	postalCode: string | null;
	registrationNumber: string | null;
	timezone: string;
	unitSystem: UnitSystem;
}

export interface MaterialTotal {
	name: string;
	kind: MaterialKind;
	/** Categorical color slot, 1–6. */
	colorSlot: number;
	weightKg: number;
	/** Measured volume, or volume estimated from weight and density. */
	volumeL: number;
	/** Weight that came from bucket volumes rather than a scale. */
	estimatedKg: number;
	count: number;
}

export interface MonthTotal {
	month: string;
	/** Days of this month inside the report period (a partial month at either end has fewer). */
	days: number;
	foodScrapsKg: number;
	foodScrapsL: number;
	otherKg: number;
	count: number;
}

export interface WeekTotal {
	/** Monday of the ISO week. */
	weekStart: string;
	foodScrapsKg: number;
	foodScrapsL: number;
}

export interface SourceTotal {
	source: string;
	weightKg: number;
	count: number;
}

export interface BatchRow {
	code: string;
	finishedOn: string;
	volumeL: number;
	weightKg: number;
}

export interface UseTotal {
	use: string;
	volumeL: number;
	weightKg: number;
	count: number;
}

export interface ReportDataset {
	site: ReportSite;
	period: { start: string; end: string };
	generatedAt: string;
	materials: MaterialTotal[];
	months: MonthTotal[];
	weeks: WeekTotal[];
	sources: SourceTotal[];
	dropoffCount: number;
	activeDays: number;
	contamination: { none: number; low: number; high: number };
	piles: { started: number; finished: number; pfrpMet: number; onHand: number; onHandInputKg: number };
	batches: BatchRow[];
	distributions: UseTotal[];
	residues: { weightKg: number; destinations: string[] };
	volunteers: { shifts: number; people: number; hours: number };
}

export type Align = 'left' | 'right';

export type ReportBlock =
	| { type: 'kv'; items: { label: string; value: string; note?: string }[] }
	| {
			type: 'table';
			columns: { label: string; align?: Align }[];
			rows: string[][];
			footer?: string[];
	  }
	| { type: 'bars'; unit: string; series: { label: string; value: number }[] }
	| { type: 'text'; text: string }
	| { type: 'callout'; tone: 'ok' | 'warn' | 'info'; title: string; text: string }
	| { type: 'narrative'; id: string; label: string; placeholder: string };

export interface ReportSection {
	title: string;
	intro?: string;
	blocks: ReportBlock[];
}

export interface ReportDocument {
	templateId: string;
	kind: 'funder' | 'state';
	title: string;
	subtitle: string;
	site: ReportSite;
	period: { start: string; end: string };
	generatedAt: string;
	highlights: { label: string; value: string; note?: string }[];
	sections: ReportSection[];
	notes: string[];
}

export interface ReportTemplate {
	id: string;
	kind: 'funder' | 'state';
	name: string;
	description: string;
	/** Two-letter state code for state templates. */
	state?: string;
	build(data: ReportDataset): ReportDocument;
}
