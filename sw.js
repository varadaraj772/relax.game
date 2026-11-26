'use strict';

const CACHE_NAME = 'newtons-calm-v3';
const CORE_ASSETS = [
    './',
    './index.html',
    './pendulum.html',
    './bubbles.html',
    './typewriter.html',
    './shatter.html',
    './water.html',
    './garden.html',
    './slime.html',
    './breathe.html',
    './flow.html',
    './ripples.html',
    './sandfall.html',
    './constellations.html',
    './css/style.css',
    './favicon.svg',
    './assets/icon-192.png',
    './assets/icon-512.png',
    './manifest.webmanifest',
    './assets/social-card.png',
    './assets/social/pendulum.png',
    './assets/social/bubbles.png',
    './assets/social/typewriter.png',
    './assets/social/shatter.png',
    './assets/social/pond.png',
    './assets/social/garden.png',
    './assets/social/slime.png',
    './assets/social/breathe.png',
    './assets/social/flow.png',
    './assets/social/ripples.png',
    './assets/social/sandfall.png',
    './assets/social/constellations.png',
    './assets/previews/pendulum.svg',
    './assets/previews/bubbles.svg',
    './assets/previews/typewriter.svg',
    './assets/previews/shatter.svg',
    './assets/previews/pond.svg',
    './assets/previews/garden.svg',
    './assets/previews/slime.svg',
    './assets/previews/breathe.svg',
    './assets/previews/flow.svg',
    './assets/previews/ripples.svg',
    './assets/previews/sandfall.svg',
    './assets/previews/constellations.svg',
    './js/core/audio.js',
    './js/core/ui.js',
    './js/core/engine.js',
    './js/core/offline.js',
    './js/gallery.js',
    './js/toys/pendulum.js',
    './js/toys/bubbles.js',
    './js/toys/typewriter.js',
    './js/toys/shatter.js',
    './js/toys/water.js',
    './js/toys/garden.js',
    './js/toys/slime.js',
    './js/toys/breathe.js',
    './js/toys/flow.js',
    './js/toys/ripples.js',
    './js/toys/sandfall.js',
    './js/toys/constellations.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(CORE_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then((response) => {
                    if (response.ok) {
                        const copy = response.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
                    }
                    return response;
                })
                .catch(async () => {
                    const cached = await caches.match(request);
                    return cached || caches.match('./index.html');
                })
        );
        return;
    }

    event.respondWith(
        caches.match(request).then((cached) => cached || fetch(request).then((response) => {
            if (response.ok) {
                const copy = response.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
        }))
    );
});
