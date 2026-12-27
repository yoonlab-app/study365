// sw.js — 오프라인 캐시 (앱 껍데기 + 카탈로그 + 연 곡). 버전 관리: 새 버전은 유휴 시 교체
const VER = 'dotopiano-v1';
const CORE = [
  './', './index.html', './app.css', './manifest.webmanifest',
  './js/app.js', './js/play.js', './js/arranger.js', './js/musicxml.js', './js/engine.js', './js/license.js',
  './vendor/osmd.min.js', './vendor/tonejs-midi.min.js', './vendor/jszip.min.js',
  './data/catalog.json', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png',
];

self.addEventListener('install', (ev) => {
  ev.waitUntil((async () => {
    const c = await caches.open(VER);
    await Promise.allSettled(CORE.map((u) => c.add(new Request(u, { cache: 'reload' }))));
  })());
  // 새 SW는 바로 대기 (사용자가 배너를 누르면 skipWaiting)
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VER).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (ev) => { if (ev.data === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // 곡 데이터: 캐시 우선 + 백그라운드 갱신
  if (url.pathname.includes('/data/songs/')) {
    ev.respondWith((async () => {
      const c = await caches.open(VER);
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    })());
    return;
  }
  // 페이지 이동: 네트워크 우선, 오프라인이면 캐시
  if (req.mode === 'navigate') {
    ev.respondWith((async () => {
      try { const res = await fetch(req); const c = await caches.open(VER); c.put('./index.html', res.clone()); return res; }
      catch (e) { const c = await caches.open(VER); return (await c.match('./index.html')) || (await c.match('./')) || Response.error(); }
    })());
    return;
  }
  // 그 밖(스크립트·CSS·벤더·아이콘): 캐시 우선
  ev.respondWith((async () => {
    const c = await caches.open(VER);
    const hit = await c.match(req);
    if (hit) return hit;
    try { const res = await fetch(req); if (res.ok) c.put(req, res.clone()); return res; }
    catch (e) { return Response.error(); }
  })());
});
