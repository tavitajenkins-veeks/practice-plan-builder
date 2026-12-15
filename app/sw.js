/* Offline support for the installed app. Pages and code: network first (so updates show up), cached copy when offline. */
var CACHE = 'dugout-v7';
var SHELL = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest',
  'js/util.js', 'js/store.js', 'js/starter-drills.js', 'js/pdf.js', 'js/team.js', 'js/practice.js',
  'js/roster.js', 'js/roster-import.js', 'js/games.js', 'js/diagram.js', 'designer.html', 'js/app.js', 'vendor/html2pdf.bundle.min.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'fonts/inter-var-latin.woff2', 'images/double-play-feed.jpg', 'images/dynamic-stretches.jpg'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined); });
  }));
});
