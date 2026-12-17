import { NEW_YORK } from '../state-rules.ts';
import type { ReportBlock, ReportDataset, ReportDocument, ReportTemplate } from '../types.ts';
import {
	KIND_LABELS,
	USE_LABELS,
	formatDate,
	formatNumber,
	lb,
	methodologyNotes,
	monthLabel,
	periodLabel,
	sum,
	tons,
	totals,
	yd3
} from './shared.ts';
import { kgToLb } from '../../units.ts';

/**
 * Worksheet for New York composting sites under 6 NYCRR Part 361-3. It gathers the figures DEC
 * asks for in a year: material received by type, compost produced and distributed, material on
 * hand, and residue disposed, in tons and cubic yards, plus the exemption check.
 */
export const stateNewYork: ReportTemplate = {
	id: 'state-ny',
	kind: 'state',
	state: 'NY',
	name: 'New York annual report worksheet (Part 361-3)',
	description:
		'Tons and cubic yards received, produced, distributed and disposed, with a check of the Part 361-3 exemption limits.',
	build(data: ReportDataset): ReportDocument {
		const t = totals(data);
		const tier = NEW_YORK.evaluate(data.months, data.weeks);
		const site = data.site;
		const year = data.period.start.slice(0, 4);
		const tierBlock: ReportBlock = {
			type: 'callout',
			tone: tier.tier === 'exempt' ? 'ok' : 'warn',
			title: tier.label,
			text: tier.summary
		};

		return {
			templateId: this.id,
			kind: this.kind,
			title: `Composting facility annual report worksheet, ${year}`,
			subtitle: `${NEW_YORK.agency} · ${NEW_YORK.citation}`,
			site,
			period: data.period,
			generatedAt: data.generatedAt,
			highlights: [
				{ label: 'Food scraps received', value: `${tons(t.foodKg)} tons`, note: `${yd3(t.foodL)} yd³` },
				{ label: 'All feedstock received', value: `${tons(t.totalKg)} tons` },
				{ label: 'Compost produced', value: `${yd3(t.producedL)} yd³`, note: `${tons(t.producedKg)} tons` },
				{ label: 'Part 361-3 status', value: tier.label }
			],
			sections: [
				{
					title: '1. Facility',
					blocks: [
						{
							type: 'kv',
							items: [
								{ label: 'Facility name', value: site.name },
								{
									label: 'Location',
									value: [site.address, site.city, site.state, site.postalCode].filter(Boolean).join(', ') || '—'
								},
								{ label: 'DEC registration number', value: site.registrationNumber || 'Not registered' },
								{ label: 'Reporting period', value: periodLabel(data) }
							]
						}
					]
				},
				{
					title: '2. Exemption check',
					intro: `Exempt while the monthly average stays at or under ${formatNumber(NEW_YORK.weeklyLimitLb)} lb or ${NEW_YORK.weeklyLimitYd3} yd³ of food scraps a week (whichever is greater), and no single week goes over ${formatNumber(NEW_YORK.singleWeekCapLb ?? 0)} lb.`,
					blocks: [
						tierBlock,
						{
							type: 'kv',
							items: [
								{
									label: 'Highest monthly average',
									value: tier.busiestMonthAvg
										? `${formatNumber(tier.busiestMonthAvg.lbPerWeek, 0)} lb/week · ${formatNumber(tier.busiestMonthAvg.yd3PerWeek, 2)} yd³/week`
										: '—',
									note: tier.busiestMonthAvg ? monthLabel(tier.busiestMonthAvg.month) : undefined
								},
								{
									label: 'Busiest single week',
									value: tier.busiestWeek
										? `${formatNumber(tier.busiestWeek.lb, 0)} lb · ${formatNumber(tier.busiestWeek.yd3, 2)} yd³`
										: '—',
									note: tier.busiestWeek ? `week of ${formatDate(tier.busiestWeek.weekStart)}` : undefined
								},
								{ label: 'Months over the weekly average', value: formatNumber(tier.monthsOver.length) },
								{ label: 'Weeks over the single-week cap', value: formatNumber(tier.weeksOverCap.length) }
							]
						}
					]
				},
				{
					title: '3. Material received',
					blocks: [
						{
							type: 'table',
							columns: [
								{ label: 'Material' },
								{ label: 'Type' },
								{ label: 'Pounds', align: 'right' },
								{ label: 'Tons', align: 'right' },
								{ label: 'Cubic yards', align: 'right' }
							],
							rows: data.materials.map((m) => [
								m.name,
								KIND_LABELS[m.kind] ?? m.kind,
								lb(m.weightKg),
								tons(m.weightKg),
								yd3(m.volumeL)
							]),
							footer: ['Total', '', lb(t.totalKg), tons(t.totalKg), yd3(sum(data.materials, (m) => m.volumeL))]
						},
						{
							type: 'table',
							columns: [
								{ label: 'Month' },
								{ label: 'Food scraps (lb)', align: 'right' },
								{ label: 'Food scraps (yd³)', align: 'right' },
								{ label: 'Average per week (lb)', align: 'right' }
							],
							rows: data.months.map((m) => {
								const weeks = Math.max(1, m.days) / 7;
								return [
									monthLabel(m.month),
									lb(m.foodScrapsKg),
									yd3(m.foodScrapsL),
									formatNumber(kgToLb(m.foodScrapsKg) / weeks, 0)
								];
							})
						}
					]
				},
				{
					title: '4. Compost produced and distributed',
					blocks: [
						{
							type: 'table',
							columns: [
								{ label: 'Batch' },
								{ label: 'Finished' },
								{ label: 'Cubic yards', align: 'right' },
								{ label: 'Tons', align: 'right' }
							],
							rows: data.batches.map((b) => [b.code, formatDate(b.finishedOn), yd3(b.volumeL), tons(b.weightKg)]),
							footer: ['Total produced', '', yd3(t.producedL), tons(t.producedKg)]
						},
						{
							type: 'table',
							columns: [
								{ label: 'Distributed to' },
								{ label: 'Cubic yards', align: 'right' },
								{ label: 'Tons', align: 'right' }
							],
							rows: data.distributions.map((d) => [USE_LABELS[d.use] ?? d.use, yd3(d.volumeL), tons(d.weightKg)]),
							footer: ['Total distributed', yd3(t.distributedL), tons(t.distributedKg)]
						}
					]
				},
				{
					title: '5. On hand at end of period and residue',
					blocks: [
						{
							type: 'kv',
							items: [
								{
									label: 'Piles still composting or curing',
									value: formatNumber(data.piles.onHand),
									note: `${tons(data.piles.onHandInputKg)} tons of feedstock went into them`
								},
								{
									label: 'Finished compost not yet distributed',
									value: `${yd3(Math.max(0, t.producedL - t.distributedL))} yd³`
								},
								{ label: 'Residue disposed', value: `${tons(data.residues.weightKg)} tons` },
								{
									label: 'Residue destination',
									value: data.residues.destinations.length ? data.residues.destinations.join(', ') : 'None recorded'
								},
								{
									label: 'Piles that met PFRP',
									value: `${formatNumber(data.piles.pfrpMet)} of ${formatNumber(data.piles.finished)} finished`,
									note: '55 °C for 15 days with 5 turns (turned) or 3 days (aerated / in-vessel)'
								}
							]
						}
					]
				}
			],
			notes: [
				...methodologyNotes(data),
				"Volumes of weighed material are estimated from each material's bulk density. One short ton is 2,000 lb; one cubic yard is 764.6 litres.",
				`This worksheet collects the figures a New York composting site reports. It is not an official DEC form. Confirm your reporting duties and form with ${NEW_YORK.contact}.`
			]
		};
	}
};
