import { error } from '@sveltejs/kit';
import { todayTotals } from '#lib/server/dropoffs.ts';
import { onDropoffChange } from '#lib/server/events.ts';
import type { RequestHandler } from './$types';

/**
 * Server-sent events: pushes the site's running total for today whenever any device logs or
 * voids a drop-off.
 */
export const GET: RequestHandler = async ({ locals, request }) => {
	const site = locals.site;
	if (!site) error(404, 'No site.');

	const encoder = new TextEncoder();
	let cleanup = () => {};

	const stream = new ReadableStream<Uint8Array>({
		async start(controller) {
			let closed = false;
			const send = (event: string, data: unknown) => {
				if (closed) return;
				try {
					controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
				} catch {
					closed = true;
				}
			};
			let pending: ReturnType<typeof setTimeout> | null = null;
			const push = () => {
				// Coalesce bursts (an offline batch syncing) into one update.
				if (pending) return;
				pending = setTimeout(async () => {
					pending = null;
					try {
						send('total', await todayTotals(site));
					} catch (e) {
						console.error('[heapbook] stream', e);
					}
				}, 150);
			};
			const unsubscribe = await onDropoffChange(site.id, push);
			const heartbeat = setInterval(() => {
				if (closed) return;
				try {
					controller.enqueue(encoder.encode(': keep-alive\n\n'));
				} catch {
					closed = true;
				}
			}, 25_000);
			cleanup = () => {
				closed = true;
				clearInterval(heartbeat);
				if (pending) clearTimeout(pending);
				unsubscribe();
			};
			request.signal.addEventListener('abort', () => {
				cleanup();
				try {
					controller.close();
				} catch {
					/* already closed */
				}
			});
			controller.enqueue(encoder.encode('retry: 5000\n\n'));
			send('total', await todayTotals(site));
		},
		cancel() {
			cleanup();
		}
	});

	return new Response(stream, {
		headers: {
			'content-type': 'text/event-stream',
			'cache-control': 'no-store',
			connection: 'keep-alive',
			'x-accel-buffering': 'no'
		}
	});
};
