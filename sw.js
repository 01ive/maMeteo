const CACHE_VERSION = 'v2';
const STATIC_CACHE = `mameteo-static-${CACHE_VERSION}`;
const RUNTIME_CACHE = `mameteo-runtime-${CACHE_VERSION}`;
const API_CACHE = `mameteo-api-${CACHE_VERSION}`;
const MAX_API_CACHE_ENTRIES = 40;

const APP_SHELL_ASSETS = [
    './',
    './index.html',
    './manifest.webmanifest',
    './icons/icon.svg',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/apple-touch-icon.png',
    './src/common.js',
    './src/config.js',
    './src/config.css',
    './src/measure.js',
    './src/measure.css',
    './src/pioupiou.js',
    './src/pioupiou.css',
    './src/pwa.js',
    './src/pwa.css',
    './src/sounding.js',
    './src/sounding.css',
    './src/table.js',
    './src/table.css',
    './src/tools.js',
    './src/ui.js',
    './src/ui.css',
    './src/weather.js'
];

const CDN_HOSTS = new Set([
    'unpkg.com',
    'cdn.jsdelivr.net'
]);

const API_HOSTS = new Set([
    'api.open-meteo.com',
    'api.pioupiou.fr',
    'nominatim.openstreetmap.org'
]);

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(STATIC_CACHE).then((cache) => cache.addAll(APP_SHELL_ASSETS))
    );
});

self.addEventListener('activate', (event) => {
    const validCaches = new Set([STATIC_CACHE, RUNTIME_CACHE, API_CACHE]);
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys
                    .filter((key) => key.startsWith('mameteo-') && !validCaches.has(key))
                    .map((key) => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

async function trimCache(cacheName, maxEntries) {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxEntries) {
        await Promise.all(keys.slice(0, keys.length - maxEntries).map((key) => cache.delete(key)));
    }
}

async function networkFirst(request, cacheName, { fallbackUrl = null, maxEntries = null } = {}) {
    const cache = await caches.open(cacheName);
    try {
        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.ok) {
            cache.put(request, networkResponse.clone());
            if (maxEntries) {
                trimCache(cacheName, maxEntries);
            }
        }
        return networkResponse;
    } catch (error) {
        const cached = await cache.match(request);
        if (cached) return cached;
        if (fallbackUrl) {
            const fallback = await caches.match(fallbackUrl);
            if (fallback) return fallback;
        }
        throw error;
    }
}

async function staleWhileRevalidate(request, cacheName) {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);

    const networkPromise = fetch(request)
        .then((response) => {
            if (response && (response.ok || response.type === 'opaque')) {
                cache.put(request, response.clone());
            }
            return response;
        })
        .catch(() => null);

    if (cached) {
        return cached;
    }

    const networkResponse = await networkPromise;
    if (networkResponse) {
        return networkResponse;
    }

    return Response.error();
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

    // Navigation requests: network-first with cached app shell fallback
    if (request.mode === 'navigate') {
        event.respondWith(
            networkFirst(request, STATIC_CACHE, { fallbackUrl: './index.html' })
        );
        return;
    }

    // Same-origin app assets: stale-while-revalidate
    if (url.origin === self.location.origin) {
        event.respondWith(staleWhileRevalidate(request, STATIC_CACHE));
        return;
    }

    // Core CDN libraries (Leaflet, Chart.js): stale-while-revalidate
    if (CDN_HOSTS.has(url.hostname)) {
        event.respondWith(staleWhileRevalidate(request, RUNTIME_CACHE));
        return;
    }

    // Weather, Pioupiou & geocoding APIs: network-first with offline cache fallback
    if (API_HOSTS.has(url.hostname)) {
        event.respondWith(
            networkFirst(request, API_CACHE, { maxEntries: MAX_API_CACHE_ENTRIES })
        );
        return;
    }

    // Map tiles & external widgets: pass through to network to preserve cache quota
});
