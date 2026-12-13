/* Service worker : rend le jeu jouable hors ligne après une première visite.
   - code (HTML, JS, CSS) : réseau d'abord, toujours revérifié auprès du serveur (sinon le navigateur peut
     mélanger des fichiers de l'ancienne et de la nouvelle version juste après une mise à jour) ;
   - images, sons, polices : cache d'abord, ils changent rarement.
   Si vous remplacez une image ou un son en gardant le même nom, augmentez VERSION. */
const VERSION = 'v31';
/* Clash of Cab's Lite: its own caches, never those of the full game (they can share a site); the Beta Environment
   (an address with « beta », see index.html) has its own as well, so that it never empties the promotion's */
const PREFIX = /beta/i.test(self.location.hostname + self.location.pathname) ? 'clash-of-cabs-beta-' : 'clash-of-cabs-lite-';
const CACHE = PREFIX + VERSION;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', 'index.html', 'manifest.webmanifest'])));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  /* a part of a file (the music read little by little by an <audio> element) is left to the browser:
     a whole file from the cache given back for a part can stop the music on iPhones, and a part cannot be cached */
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  const isMedia = /\/(assets|icons)\//.test(url.pathname) || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (isMedia) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.status === 200 || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
      return res;
    })));
  } else if (url.origin === location.origin) {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res.status === 200) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || caches.match('index.html'))));
  }
});
