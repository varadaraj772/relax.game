(() => {
    'use strict';
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(window.location.protocol)) return;
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {
            // Offline support is optional on restricted or embedded browsers.
        });
    });
})();
