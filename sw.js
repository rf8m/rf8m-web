/* rf8m Service Worker — 仅缓存同源静态资源，外部背景素材不进入离线缓存 */
const CACHE = 'rf8m-v0.1.1';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/logo.png',
  './css/styles.css',
  './js/app.js',
  './js/engine.js',
  './js/audio.js',
  './js/visuals.js',
  './js/storage.js',
  './js/background.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // 第三方图片/视频、blob、data 直接走网络，不写入缓存，避免撑爆离线空间
  if (url.origin !== self.location.origin || url.protocol === 'blob:' || url.protocol === 'data:') return;
  // 同源资源网络优先，离线回退缓存；保证发布后及时拿到新版本
  event.respondWith(
    fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html'))),
  );
});
