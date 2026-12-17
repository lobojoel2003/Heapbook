import type { ReportDataset, ReportDocument, ReportTemplate } from '../types.ts';
import {
	KIND_LABELS,
	USE_LABELS,
	formatNumber,
	methodologyNotes,
	monthLabel,
	periodLabel,
	sum,
	tons,
	totals,
	yd3
} from './shared.ts';

/** A state-agnostic annual summary in tons and cubic yards, for states without a template yet. */
export const stateGeneric: ReportTemplate = {
	id: 'state-generic',
	kind: 'state',
	name: 'State annual summary (any state)',
	description:
		'Tons and cubic yards in, out and on hand: the figures most state solid waste programs ask composting sites for.',
	build(data: ReportDataset): ReportDocument {
		const t = totals(data);
		const site = data.site;
		return {
			templateId: this.id,
			kind: this.kind,
			title: `Composting site annual summary, ${data.period.start.slice(0, 4)}`,
			subtitle: `${site.name} · ${periodLabel(data)}`,
			site,
			period: data.period,
			generatedAt: data.generatedAt,
			highlights: [
				{ label: 'Feedstock received', value: `${tons(t.totalKg)} tons` },
				{ label: 'Food scraps', value: `${tons(t.foodKg)} tons` },
				{ label: 'Compost produced', value: `${yd3(t.producedL)} yd³` },
				{ label: 'Residue disposed', value: `${tons(data.residues.weightKg)} tons` }
			],
			sections: [
				{
					title: 'Facility',
					blocks: [
						{
							type: 'kv',
							items: [
								{ label: 'Name', value: site.name },
								{
									label: 'Location',
									value: [site.address, site.city, site.state, site.postalCode].filter(Boolean).join(', ') || '—'
								},
								{ label: 'State registration or permit number', value: site.registrationNumber || '—' }
							]
						}
					]
				},
				{
					title: 'Feedstock received',
					blocks: [
						{
							type: 'table',
							columns: [
								{ label: 'Material' },
								{ label: 'Type' },
								{ label: 'Tons', align: 'right' },
								{ label: 'Cubic yards', align: 'right' }
							],
							rows: data.materials.map((m) => [
								m.name,
								KIND_LABELS[m.kind] ?? m.kind,
								tons(m.weightKg),
								yd3(m.volumeL)
							]),
							footer: ['Total', '', tons(t.totalKg), yd3(sum(data.materials, (m) => m.volumeL))]
						},
						{
							type: 'table',
							columns: [
								{ label: 'Month' },
								{ label: 'Food scraps (tons)', align: 'right' },
								{ label: 'Other (tons)', align: 'right' }
							],
							rows: data.months.map((m) => [monthLabel(m.month), tons(m.foodScrapsKg), tons(m.otherKg)])
						}
					]
				},
				{
					title: 'Output',
					blocks: [
						{
							type: 'kv',
							items: [
								{ label: 'Compost produced', value: `${yd3(t.producedL)} yd³ · ${tons(t.producedKg)} tons` },
								{ label: 'Compost distributed', value: `${yd3(t.distributedL)} yd³ · ${tons(t.distributedKg)} tons` },
								{ label: 'Finished compost on hand', value: `${yd3(Math.max(0, t.producedL - t.distributedL))} yd³` },
								{ label: 'Piles still processing', value: formatNumber(data.piles.onHand) },
								{ label: 'Residue disposed', value: `${tons(data.residues.weightKg)} tons` }
							]
						},
						{
							type: 'table',
							columns: [
								{ label: 'End use' },
								{ label: 'Cubic yards', align: 'right' },
								{ label: 'Tons', align: 'right' }
							],
							rows: data.distributions.map((d) => [USE_LABELS[d.use] ?? d.use, yd3(d.volumeL), tons(d.weightKg)])
						}
					]
				}
			],
			notes: [
				...methodologyNotes(data),
				'Check your state program for its own form and deadline; copy these figures into it.'
			]
		};
	}
};
