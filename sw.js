// 아침 '오늘 할 일' 알림을 받는 서비스 워커. 화면 파일은 저장(캐시)하지 않는다.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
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
