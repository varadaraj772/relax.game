'use strict';

const CACHE_NAME = 'newtons-calm-v4';
const GAME_PAGES = [
    'pendulum',
    'bubbles',
    'typewriter',
    'shatter',
    'water',
    'garden',
    'slime',
    'breathe',
    'flow',
    'ripples',
    'sandfall',
    'constellations'
];
const CORE_ASSETS = [
    './',
    './index.html',
    ...GAME_PAGES.map((game) => `./games/${game}.html`),
    ...GAME_PAGES.map((game) => `./${game}.html`),
    './styles/base.css',
    './styles/controls.css',
    './styles/layout.css',
    './styles/gallery.css',
    './styles/accessibility.css',
    './styles/toys/bubbles.css',
    './styles/toys/typewriter.css',
    './styles/toys/pond.css',
    './styles/toys/shatter.css',
    './styles/toys/garden.css',
    './styles/toys/responsive.css',
    './favicon.svg',
    './assets/icons/icon-192.png',
    './assets/icons/icon-512.png',
    './manifest.webmanifest',
    './assets/social/gallery.png',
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
    './scripts/core/audio.js',
    './scripts/core/ui.js',
    './scripts/core/engine.js',
    './scripts/core/offline.js',
    './scripts/pages/gallery.js',
    ...GAME_PAGES.map((game) => `./scripts/games/${game}.js`)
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
