import type { ReportDataset, ReportDocument, ReportTemplate } from '../types.ts';
import { KIND_LABELS, bv, formatNumber, methodologyNotes, monthLabel, pct, periodLabel, totals, w } from './shared.ts';

export const funderCity: ReportTemplate = {
	id: 'funder-city',
	kind: 'funder',
	name: 'Municipal diversion summary',
	description:
		'A one-page summary for a city or county sustainability office: diversion by month and material, contamination and residue.',
	build(data: ReportDataset): ReportDocument {
		const u = data.site.unitSystem;
		const t = totals(data);
		const diverted = Math.max(0, t.totalKg - data.residues.weightKg);
		const loads = data.contamination.none + data.contamination.low + data.contamination.high;
		return {
			templateId: this.id,
			kind: this.kind,
			title: 'Organics diversion summary',
			subtitle: `${data.site.name} · ${periodLabel(data)}`,
			site: data.site,
			period: data.period,
			generatedAt: data.generatedAt,
			highlights: [
				{ label: 'Material received', value: w(t.totalKg, u) },
				{ label: 'Diverted from disposal', value: w(diverted, u), note: pct(diverted, t.totalKg) },
				{
					label: 'Clean loads',
					value: pct(data.contamination.none, loads),
					note: `${formatNumber(loads)} loads checked`
				},
				{ label: 'Compost produced', value: bv(t.producedL, u) }
			],
			sections: [
				{
					title: 'Material received',
					blocks: [
						{
							type: 'table',
							columns: [
								{ label: 'Material' },
								{ label: 'Type' },
								{ label: 'Drop-offs', align: 'right' },
								{ label: 'Weight', align: 'right' },
								{ label: 'Share', align: 'right' }
							],
							rows: data.materials.map((m) => [
								m.name,
								KIND_LABELS[m.kind] ?? m.kind,
								formatNumber(m.count),
								w(m.weightKg, u),
								pct(m.weightKg, t.totalKg)
							]),
							footer: ['Total', '', formatNumber(data.dropoffCount), w(t.totalKg, u), '100%']
						}
					]
				},
				{
					title: 'By month',
					blocks: [
						{
							type: 'table',
							columns: [
								{ label: 'Month' },
								{ label: 'Food scraps', align: 'right' },
								{ label: 'Other', align: 'right' },
								{ label: 'Total', align: 'right' }
							],
							rows: data.months.map((m) => [
								monthLabel(m.month),
								w(m.foodScrapsKg, u),
								w(m.otherKg, u),
								w(m.foodScrapsKg + m.otherKg, u)
							])
						}
					]
				},
				{
					title: 'Contamination and residue',
					blocks: [
						{
							type: 'kv',
							items: [
								{ label: 'Loads with no contamination', value: formatNumber(data.contamination.none) },
								{ label: 'Loads with some contamination', value: formatNumber(data.contamination.low) },
								{ label: 'Loads with heavy contamination', value: formatNumber(data.contamination.high) },
								{ label: 'Residue sent to disposal', value: w(data.residues.weightKg, u) },
								{
									label: 'Residue destinations',
									value: data.residues.destinations.length ? data.residues.destinations.join(', ') : 'None recorded'
								}
							]
						}
					]
				}
			],
			notes: methodologyNotes(data)
		};
	}
};
