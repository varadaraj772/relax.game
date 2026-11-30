(() => {
    'use strict';
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(window.location.protocol)) return;
    const serviceWorkerUrl = new URL('../../sw.js', document.currentScript.src).href;
    window.addEventListener('load', () => {
        navigator.serviceWorker.register(serviceWorkerUrl).catch(() => {
            // Offline support is optional on restricted or embedded browsers.
        });
    });
})();
