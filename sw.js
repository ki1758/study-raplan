// 1) 아침 '오늘 할 일' 알림 (웹) 2) 인터넷이 없거나 사이트가 잠깐 안 열려도 마지막으로 받은 화면으로 열기
const V = 30; // index.html의 ?v= 와 같게
const APP = 'app-' + V, FONT = 'font-1';
const FILES = ['./', 'manifest.json', 'icon-192.png', 'vendor/three.module.min.js?v=1', ...['plan.js', 'backup.js', 'app.js', 'room3d.js'].map(f => f + '?v=' + V)];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(APP).then(c => c.addAll(FILES)).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== APP && k !== FONT).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const keep = (name, req, r) => { const c = r.clone(); caches.open(name).then(x => x.put(req, c)).catch(() => {}); return r; };
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET') return;
  if (u.origin === location.origin) { // 늘 새 것을 먼저 받고, 안 되면 저장해 둔 것
    const page = q.mode === 'navigate', key = page ? './' : q;
    e.respondWith(fetch(q).then(r => {
      if (r.ok) return keep(APP, key, r);
      return caches.match(key).then(c => c || r);
    }).catch(() => caches.match(key).then(c => c || Response.error())));
  } else if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.match(q).then(c => c || fetch(q).then(r => r.ok ? keep(FONT, q, r) : r)));
  }
});
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || '오늘의 학습지가 준비됐어요', {
    body: d.body || '앱을 열어 오늘 분량을 확인해요.', icon: 'icon-192.png', badge: 'icon-192.png', tag: 'today', renotify: true
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) if ('focus' in w) return w.focus();
    return self.clients.openWindow('./');
  }));
});
