// Cache only the scanner and the fictitious cards shipped with it.
const version = 'neibora-scanner-demo-20261204-cotos-2';
const scope = self.registration.scope;
const appUrl = path => new URL(path, scope).href;
const startPage = appUrl('index.html');
const files = [
  'index.html', 'scanner.css', 'app.js', 'media.js', 'demo-qr.js', 'offline.js',
  'manifest.json', 'icon-192.png', 'icon-512.png', 'vendor/jsQR.js',
  'samples/visita.png', 'samples/reparto.png',
  'samples/asturias-visita.png', 'samples/asturias-reparto.png',
  'samples/galicia-visita.png', 'samples/galicia-reparto.png',
  'samples/andalucia-visita.png', 'samples/andalucia-reparto.png'
].map(appUrl);
const assets = new Set(files);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version);
    await cache.addAll(files.map(url => new Request(url, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('neibora-scanner-demo-') && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const href = new URL(request.url);
  href.hash = '';
  if (request.mode === 'navigate' && href.pathname === new URL(scope).pathname) href.href = startPage;
  if (!assets.has(href.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    return await cache.match(href.href) || fetch(request);
  })());
});
