import type { ReportDataset, ReportDocument, ReportTemplate } from '../types.ts';
import {
	SOURCE_LABELS,
	USE_LABELS,
	bv,
	formatNumber,
	methodologyNotes,
	monthLabel,
	pct,
	periodLabel,
	totals,
	w
} from './shared.ts';
import { weightUnit, weightValue } from '../../units.ts';

export const funderGrant: ReportTemplate = {
	id: 'funder-grant',
	kind: 'funder',
	name: 'Grant progress report',
	description:
		'Pounds diverted, who dropped off, compost made and given away, and volunteer hours, with space for your narrative.',
	build(data: ReportDataset): ReportDocument {
		const u = data.site.unitSystem;
		const t = totals(data);
		return {
			templateId: this.id,
			kind: this.kind,
			title: 'Grant progress report',
			subtitle: `${data.site.name} · ${periodLabel(data)}`,
			site: data.site,
			period: data.period,
			generatedAt: data.generatedAt,
			highlights: [
				{ label: 'Food scraps diverted', value: w(t.foodKg, u), note: 'kept out of landfill' },
				{ label: 'Drop-offs', value: formatNumber(data.dropoffCount), note: `on ${data.activeDays} days` },
				{ label: 'Finished compost', value: bv(t.producedL, u), note: w(t.producedKg, u) },
				{
					label: 'Volunteer hours',
					value: formatNumber(data.volunteers.hours, 0),
					note: `${formatNumber(data.volunteers.shifts)} shifts logged`
				}
			],
			sections: [
				{
					title: 'Food scraps diverted by month',
					blocks: [
						{
							type: 'bars',
							unit: weightUnit(u),
							series: data.months.map((m) => ({
								label: monthLabel(m.month),
								value: Math.round(weightValue(m.foodScrapsKg, u))
							}))
						},
						{
							type: 'table',
							columns: [
								{ label: 'Month' },
								{ label: 'Drop-offs', align: 'right' },
								{ label: 'Food scraps', align: 'right' },
								{ label: 'Other inputs', align: 'right' }
							],
							rows: data.months.map((m) => [
								monthLabel(m.month),
								formatNumber(m.count),
								w(m.foodScrapsKg, u),
								w(m.otherKg, u)
							]),
							footer: ['Total', formatNumber(data.dropoffCount), w(t.foodKg, u), w(t.totalKg - t.foodKg, u)]
						}
					]
				},
				{
					title: 'Who dropped off',
					blocks: [
						{
							type: 'table',
							columns: [
								{ label: 'Source' },
								{ label: 'Drop-offs', align: 'right' },
								{ label: 'Weight', align: 'right' },
								{ label: 'Share', align: 'right' }
							],
							rows: data.sources.map((s) => [
								SOURCE_LABELS[s.source] ?? s.source,
								formatNumber(s.count),
								w(s.weightKg, u),
								pct(s.weightKg, t.totalKg)
							])
						}
					]
				},
				{
					title: 'Compost made and shared',
					blocks: [
						{
							type: 'kv',
							items: [
								{ label: 'Piles started', value: formatNumber(data.piles.started) },
								{ label: 'Batches finished', value: formatNumber(data.batches.length) },
								{
									label: 'Piles that met PFRP',
									value: formatNumber(data.piles.pfrpMet),
									note: '55 °C pathogen-reduction standard'
								},
								{ label: 'Finished compost', value: `${bv(t.producedL, u)} (${w(t.producedKg, u)})` },
								{ label: 'Compost distributed', value: `${bv(t.distributedL, u)} (${w(t.distributedKg, u)})` }
							]
						},
						{
							type: 'table',
							columns: [
								{ label: 'Where it went' },
								{ label: 'Deliveries', align: 'right' },
								{ label: 'Volume', align: 'right' },
								{ label: 'Weight', align: 'right' }
							],
							rows: data.distributions.map((d) => [
								USE_LABELS[d.use] ?? d.use,
								formatNumber(d.count),
								bv(d.volumeL, u),
								w(d.weightKg, u)
							])
						}
					]
				},
				{
					title: 'Community participation',
					blocks: [
						{
							type: 'kv',
							items: [
								{ label: 'Volunteer shifts logged', value: formatNumber(data.volunteers.shifts) },
								{ label: 'Volunteer hours', value: formatNumber(data.volunteers.hours, 1) },
								{ label: 'Days the site took drop-offs', value: formatNumber(data.activeDays) }
							]
						}
					]
				},
				{
					title: 'In your words',
					intro: 'Type into these boxes before you print or save as PDF. They are not stored.',
					blocks: [
						{
							type: 'narrative',
							id: 'outcomes',
							label: 'Outcomes this period',
							placeholder: 'What changed for the neighborhood because of this work?'
						},
						{
							type: 'narrative',
							id: 'challenges',
							label: 'Challenges',
							placeholder: 'What got in the way, and how did you respond?'
						},
						{
							type: 'narrative',
							id: 'next',
							label: 'Plans for the next period',
							placeholder: 'What will you do with the next round of funding?'
						}
					]
				}
			],
			notes: methodologyNotes(data)
		};
	}
};
