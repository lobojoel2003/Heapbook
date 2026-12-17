import { sql } from './db.ts';

type Listener = () => void;

const listeners = new Map<number, Set<Listener>>();
let subscribed: Promise<unknown> | null = null;

/**
 * Database triggers NOTIFY `heapbook_dropoffs` with the site id whenever a drop-off changes, so
 * every app instance hears about changes made on any other instance.
 */
function ensureSubscribed() {
	subscribed ??= sql
		.listen('heapbook_dropoffs', (payload) => {
			const set = listeners.get(Number(payload));
			if (set) for (const fn of set) fn();
		})
		.catch((err) => {
			console.error('[heapbook] LISTEN failed', err);
			subscribed = null;
		});
	return subscribed;
}

export async function onDropoffChange(siteId: number, fn: Listener): Promise<() => void> {
	await ensureSubscribed();
	let set = listeners.get(siteId);
	if (!set) listeners.set(siteId, (set = new Set()));
	set.add(fn);
	return () => {
		set.delete(fn);
		if (set.size === 0) listeners.delete(siteId);
	};
}
