// 내비서 웹앱 - 인터넷이 없어도 열리게 화면 파일을 담아 둔다. 기록(온라인 자료)은 담지 않는다.
const CACHE = 'naebiseo-v2027.01.01.1351';
const FILES = ['./', 'index.html', 'style.css', 'config.js', 'core.js', 'quick.js', 'store.js', 'planner.js', 'cute3d.js', 'planner.css', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// 같은 사이트의 화면 파일: 먼저 새로 받아 보고, 안 되면 담아 둔 것
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
// 서버가 보낸 일정 알림. 아이폰은 받을 때마다 꼭 띄워야 한다
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch (x) { }
  e.waitUntil(self.registration.showNotification(m.t || '내비서', { body: m.b || '일정을 확인해 주세요', icon: 'icon-192.png', tag: m.k || 'nb' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : self.clients.openWindow('./')));
});
