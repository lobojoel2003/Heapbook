/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
/**
 * Offline support. App files are cached on install. Pages and their data are cached as they are
 * visited (network first), so the drop-off screen opens without a connection; drop-offs made
 * offline wait in IndexedDB until the network is back.
 */
import { version } from '$app/env';
import { immutable, assets } from '$app/manifest';
import { self } from '$app/service-worker';

const APP_CACHE = `heapbook-app-${version}`;
const PAGE_CACHE = 'heapbook-pages-v1';
const APP_FILES = [...immutable.map((f) => `/${f.path}`), ...assets.map((f) => `/${f.path}`)];
const APP_SET = new Set(APP_FILES);

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(APP_CACHE)
			.then((cache) => cache.addAll(APP_FILES))
			.then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(keys.filter((k) => k.startsWith('heapbook-app-') && k !== APP_CACHE).map((k) => caches.delete(k)))
			)
			.then(() => self.clients.claim())
	);
});

self.addEventListener('message', (event) => {
	if (event.data === 'clear-pages') event.waitUntil(caches.delete(PAGE_CACHE));
});

async function networkFirst(request: Request, fallback?: string): Promise<Response> {
	const cache = await caches.open(PAGE_CACHE);
	try {
		const response = await fetch(request);
		if (response.ok && response.type === 'basic' && !response.redirected) {
			cache.put(request, response.clone());
		}
		return response;
	} catch {
		const cached = (await cache.match(request)) ?? (fallback ? await cache.match(fallback) : undefined);
		if (cached) return cached;
		return new Response('<h1>Offline</h1><p>Open the drop-off page once while online so it works offline.</p>', {
			status: 503,
			headers: { 'content-type': 'text/html; charset=utf-8' }
		});
	}
}

self.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.method !== 'GET') return;
	const url = new URL(request.url);
	if (url.origin !== self.location.origin) return;

	if (APP_SET.has(url.pathname)) {
		event.respondWith(caches.match(request).then((hit) => hit ?? fetch(request)));
		return;
	}
	if (url.pathname === '/api/stream' || url.pathname.endsWith('.csv') || url.pathname.includes('/csv')) return;
	if (url.pathname === '/api/dropoffs' || url.pathname.endsWith('/__data.json')) {
		event.respondWith(networkFirst(request));
		return;
	}
	if (url.pathname.startsWith('/api/')) return;
	if (request.mode === 'navigate') {
		event.respondWith(networkFirst(request, '/dropoff'));
	}
});
