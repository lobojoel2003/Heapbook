/// <reference lib="dom" />
/**
 * Offline drop-off queue. Drop-offs are written to IndexedDB first and sent to the server when
 * the network allows. Each carries a client-made UUID, so a resend never double counts.
 */

export interface QueuedDropoff {
	id: string;
	materialId: number;
	method: 'container' | 'scale' | 'manual';
	containerId: number | null;
	containerCount: number | null;
	weightKg: number | null;
	source: string;
	contamination: string;
	note: string | null;
	receivedAt: string;
	/** Local estimate, used for the offline running total. */
	estimatedKg: number;
}

const DB_NAME = 'heapbook';
const STORE = 'dropoff-queue';

function open(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const req = indexedDB.open(DB_NAME, 1);
		req.onupgradeneeded = () => {
			req.result.createObjectStore(STORE, { keyPath: 'id' });
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}

async function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
	const db = await open();
	try {
		return await new Promise<T>((resolve, reject) => {
			const t = db.transaction(STORE, mode);
			const req = run(t.objectStore(STORE));
			t.oncomplete = () => resolve(req.result);
			t.onerror = () => reject(t.error);
			t.onabort = () => reject(t.error);
		});
	} finally {
		db.close();
	}
}

export const enqueue = (d: QueuedDropoff) => tx('readwrite', (s) => s.put(d)).then(() => undefined);
export const pending = () => tx<QueuedDropoff[]>('readonly', (s) => s.getAll());
export const remove = (id: string) => tx('readwrite', (s) => s.delete(id)).then(() => undefined);

let flushing: Promise<number> | null = null;

/**
 * Sends queued drop-offs in one batch. Returns how many the server accepted.
 * Leaves the queue untouched when offline or when the server refuses the batch.
 */
export function flush(endpoint = '/api/dropoffs'): Promise<number> {
	flushing ??= (async () => {
		try {
			const items = await pending();
			if (items.length === 0 || !navigator.onLine) return 0;
			const res = await fetch(endpoint, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ dropoffs: items })
			});
			if (!res.ok) return 0;
			const body = (await res.json()) as { accepted: string[] };
			for (const id of body.accepted) await remove(id);
			return body.accepted.length;
		} catch {
			return 0;
		} finally {
			flushing = null;
		}
	})();
	return flushing;
}
