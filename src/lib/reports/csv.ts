import type { ReportDocument } from './types.ts';

/**
 * Escapes one CSV cell. Text that a spreadsheet would run as a formula (=, +, -, @, tab or
 * carriage return first) gets a leading apostrophe; plain numbers are left alone.
 */
function cell(value: string): string {
	const safe = /^[=+\-@\t\r]/.test(value) && !/^[+-]?\d+(\.\d+)?$/.test(value) ? `'${value}` : value;
	return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsvRow(values: (string | number | null | undefined)[]): string {
	return values.map((v) => cell(v === null || v === undefined ? '' : String(v))).join(',');
}

/** Flattens a report into CSV: highlights, then every key/value list and table, by section. */
export function reportToCsv(doc: ReportDocument): string {
	const lines: string[] = [];
	lines.push(toCsvRow([doc.title]));
	lines.push(toCsvRow([doc.subtitle]));
	lines.push(toCsvRow(['Period', doc.period.start, doc.period.end]));
	lines.push('');
	lines.push(toCsvRow(['Highlight', 'Value', 'Note']));
	for (const h of doc.highlights) lines.push(toCsvRow([h.label, h.value, h.note]));
	for (const section of doc.sections) {
		for (const block of section.blocks) {
			if (block.type === 'kv') {
				lines.push('');
				lines.push(toCsvRow([section.title]));
				for (const item of block.items) lines.push(toCsvRow([item.label, item.value, item.note]));
			} else if (block.type === 'table') {
				lines.push('');
				lines.push(toCsvRow([section.title]));
				lines.push(toCsvRow(block.columns.map((c) => c.label)));
				for (const row of block.rows) lines.push(toCsvRow(row));
				if (block.footer) lines.push(toCsvRow(block.footer));
			} else if (block.type === 'callout') {
				lines.push('');
				lines.push(toCsvRow([section.title, block.title, block.text]));
			}
		}
	}
	lines.push('');
	for (const note of doc.notes) lines.push(toCsvRow(['Note', note]));
	return lines.join('\r\n') + '\r\n';
}
