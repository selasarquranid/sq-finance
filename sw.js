/* SQ Finance · service worker v1.2 (19 Des 2026)
   - index.html: jaringan dulu, cadangan simpanan (versi baru langsung terpakai saat online)
   - manifest & ikon: simpanan dulu
   - huruf Google: disimpan saat pertama dimuat, lalu dipakai dari simpanan
   - permintaan ke Apps Script (script.google.com / script.googleusercontent.com) TIDAK PERNAH disimpan */
const VERSI = 'sqf-v1.4';
const INTI = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const HURUF = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSI);
    await c.addAll(INTI);
    try { await simpanHuruf(c); } catch (err) { /* huruf dicoba lagi saat online */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSI) await caches.delete(k);
    await self.clients.claim();
  })());
});

/* ambil CSS huruf dan file .woff2 di dalamnya */
async function simpanHuruf(c) {
  const r = await fetch(HURUF);
  if (!r.ok) return;
  await c.put(HURUF, r.clone());
  const css = await r.text();
  const urls = [...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m => m[1]);
  await Promise.all(urls.map(async u => { const f = await fetch(u, { mode: 'cors' }); if (f.ok) await c.put(u, f); }));
}

const apakahAppsScript = url => /(^|\.)script\.google\.com$|(^|\.)script\.googleusercontent\.com$/.test(url.hostname);

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || apakahAppsScript(url)) return;            // biarkan lewat, jangan disimpan

  // halaman aplikasi: jaringan dulu
  if (req.mode === 'navigate' || (url.origin === location.origin && /\/(index\.html)?$/.test(url.pathname))) {
    e.respondWith((async () => {
      const c = await caches.open(VERSI);
      try {
        const r = await fetch(req);
        if (r.ok) await c.put('./index.html', r.clone());
        return r;
      } catch (err) {
        return (await c.match('./index.html')) || (await c.match('./')) || Response.error();
      }
    })());
    return;
  }

  // huruf Google: simpanan dulu, simpan bila belum ada
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith((async () => {
      const c = await caches.open(VERSI), ada = await c.match(req);
      if (ada) return ada;
      try { const r = await fetch(req); if (r.ok || r.type === 'opaque') await c.put(req, r.clone()); return r; }
      catch (err) { return Response.error(); }
    })());
    return;
  }

  // file lain milik aplikasi (manifest, ikon): simpanan dulu
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const c = await caches.open(VERSI), ada = await c.match(req);
      if (ada) return ada;
      const r = await fetch(req);
      if (r.ok) await c.put(req, r.clone());
      return r;
    })());
  }
});
