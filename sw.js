// Bir kez açıldıktan sonra internetsiz çalışır; internet varsa sessizce güncellenir.
const DEPO = 'suflor-1';
const DOSYALAR = ['./', 'index.html', 'stil.css', 'takip.js', 'cihaz.js', 'uygulama.js', 'manifest.webmanifest', 'ikon-180.png', 'ikon-192.png', 'ikon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(DEPO).then(d => d.addAll(DOSYALAR)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(l => Promise.all(l.filter(a => a.startsWith('suflor-') && a !== DEPO).map(a => caches.delete(a)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(DEPO).then(async d => {
    const eski = await d.match(e.request, { ignoreSearch: true });
    const yeni = fetch(e.request, { cache: 'no-cache' }).then(y => { if (y.ok) d.put(e.request, y.clone()); return y; });
    if (!eski) return yeni;
    e.waitUntil(yeni.catch(() => {}));
    return eski;
  }));
});
