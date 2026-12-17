import { error } from '@sveltejs/kit';
import { todayIn } from '#lib/dates.ts';
import { toCsvRow } from '#lib/reports/csv.ts';
import { listDropoffs } from '#lib/server/dropoffs.ts';
import { kgToLb } from '#lib/units.ts';
import type { RequestHandler } from './$types';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export const GET: RequestHandler = async ({ locals, url }) => {
	const site = locals.site;
	if (!site) error(404, 'No site.');
	const today = todayIn(site.timezone);
	const from = ISO.test(url.searchParams.get('from') ?? '')
		? url.searchParams.get('from')!
		: `${today.slice(0, 4)}-01-01`;
	const to = ISO.test(url.searchParams.get('to') ?? '') ? url.searchParams.get('to')! : today;
	const rows = await listDropoffs(site, { from, to, limit: 1_000_000 });
	const lines = [
		toCsvRow([
			'id',
			'received_at',
			'material',
			'method',
			'container',
			'container_count',
			'volume_l',
			'weight_kg',
			'weight_lb',
			'estimated',
			'source',
			'contamination',
			'pile',
			'recorded_by',
			'note'
		])
	];
	for (const r of rows) {
		lines.push(
			toCsvRow([
				r.id,
				new Date(r.receivedAt).toISOString(),
				r.materialName,
				r.method,
				r.containerName,
				r.containerCount,
				r.volumeL?.toFixed(3),
				r.weightKg.toFixed(3),
				kgToLb(r.weightKg).toFixed(2),
				r.estimated ? 'yes' : 'no',
				r.source,
				r.contamination,
				r.pileCode,
				r.recordedBy,
				r.note
			])
		);
	}
	return new Response(lines.join('\r\n') + '\r\n', {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="heapbook-dropoffs-${from}-to-${to}.csv"`
		}
	});
};
