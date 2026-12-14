// Keep the demonstration usable offline after its first successful load.
// Only application files and fictitious demo materials belong in this cache.
const cacheName = 'neibora-caseta-static-sync-49';
const site = self.location.origin;
const canonical = new Map([
  ['/accesos/sincronizacion.js','/accesos/sincronizacion.js?v=caseta-sync-49'],
  ['/accesos/autorizaciones.js','/accesos/autorizaciones.js?v=caseta-sync-49'],
  ['/accesos/vehiculo.js','/accesos/vehiculo.js?v=caseta-placa-47'],
  ['/accesos/ine-reader.js','/accesos/ine-reader.js?v=caseta-turno-38'],
  ['/accesos/qr-import.js','/accesos/qr-import.js?v=caseta-grupo-40'],
  ['/accesos/foto-anuncio.js','/accesos/foto-anuncio.js?v=caseta-placa-47'],
  ['/accesos/', '/accesos/'],
  ['/accesos/index.html', '/accesos/'],
  ['/accesos/vencimiento.js','/accesos/vencimiento.js?v=1'],
  ['/accesos/engine.js','/accesos/engine.js?v=caseta-tag-45'],
  ['/accesos/app.js', '/accesos/app.js?v=caseta-sync-49'],
  ['/accesos/styles.css', '/accesos/styles.css?v=caseta-placa-47'],
  ['/accesos/respuestas.js','/accesos/respuestas.js?v=caseta-placa-47'],
  ['/accesos/qr-reader.js','/accesos/qr-reader.js?v=caseta-placa-47'],
  ['/accesos/google-session.js','/accesos/google-session.js?v=caseta-pwa-41'],
  ['/accesos/ine-ocr.js','/accesos/ine-ocr.js?v=caseta-cotejo-28'],
  ['/accesos/lectura-identificacion.js','/accesos/lectura-identificacion.js?v=caseta-turno-38'],
  ['/accesos/lectura-vehiculo.js','/accesos/lectura-vehiculo.js?v=caseta-placa-47'],
  ['/accesos/comunicaciones.js','/accesos/comunicaciones.js?v=caseta-objetos-48'],
  ['/scanner/demo-qr.js', '/scanner/demo-qr.js?v=caseta-placas-cotos-4']
]);
for (const file of [
  '/accesos/historial.js','/accesos/configuracion.js','/accesos/pwa.js','/accesos/manifest.json','/accesos/caseta-180.png','/accesos/caseta-192.png','/accesos/caseta-512.png','/accesos/caseta-mask.png',
  '/accesos/integrantes.js','/accesos/retiros.js',
  '/accesos/model.js', '/accesos/examples.js',
  '/accesos/flujo.xml', '/scanner/media.js',
  '/accesos/texto-visita.js','/accesos/placas.js',
  '/scanner/vendor/jsQR.js',
  '/accesos/main-fullscreen.js', '/accesos/main-fullscreen.css', '/assets/img/logo.png'
]) canonical.set(file, file);
const extras=[
  '/accesos/pases.html','/accesos/pases-neibora.pdf','/accesos/pases-neibora.zip',
  '/scanner/samples/visita.png', '/scanner/samples/reparto.png',
  ...['asturias','galicia','andalucia'].flatMap(coto=>['visita','reparto'].map(role=>'/scanner/samples/'+coto+'-'+role+'.png')),
];
const optional = new Set(['tesseract.esm.min.js','worker.min.js','tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm.js','spa.traineddata.gz'].map(name=>'/accesos/ocr/'+name));

for(const path of extras)optional.add(path);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const paths = new Set(canonical.values());
    await cache.addAll([...paths].map(path => new Request(site + path, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('neibora-caseta-static-') && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
    const cache=await caches.open(cacheName);
    await Promise.allSettled(extras.map(path=>cache.add(path)));
  })());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== site || (!canonical.has(url.pathname) && !optional.has(url.pathname))) return;
  // IIS serves the editable local project. Pick up edits online, keep the last
  // working copy when the phone loses its connection.
  event.respondWith((async () => {
    const key = site + (canonical.get(url.pathname)||url.pathname);
    const cache = await caches.open(cacheName);
    try {
      const response = await fetch(event.request);
      if (response.status>=500) return (await cache.match(key))||response;
      if (response.ok && !response.redirected && response.status===200 && !url.searchParams.has('vista')) {
        try { await cache.put(key, response.clone()); } catch { /* Storage may be full. */ }
      }
      return response;
    } catch (error) {
      const saved = await cache.match(key);
      if (saved) return saved;
      throw error;
    }
  })());
});
