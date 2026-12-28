/**
 * 装到桌面后没网也能用。
 * 页面先走网络，拿不到再用存的，所以一发布就是新的；assets/ 里的文件名带指纹，存一次用到底。
 */
const NAME = 'awise-1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k !== NAME) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const fixed = url.pathname.includes('/assets/');
  e.respondWith(
    (async () => {
      const box = await caches.open(NAME);
      // 有的服务器回 Vary: Origin，不忽略它，存过的也会认不出来
      const kept = await box.match(e.request, { ignoreVary: true, ignoreSearch: e.request.mode === 'navigate' });
      if (fixed && kept) return kept;
      try {
        const res = await fetch(e.request);
        if (res.ok) e.waitUntil(box.put(e.request, res.clone()));
        return res;
      } catch (err) {
        if (kept) return kept;
        throw err;
      }
    })(),
  );
});
