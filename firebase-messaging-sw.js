/*
 * Lightweight Firebase Cloud Messaging service worker.
 * The Admin SDK sends data-only messages; this worker renders the notification.
 */
self.addEventListener('push', event => {
  event.waitUntil((async () => {
    let payload = {};
    try { payload = event.data ? event.data.json() : {}; } catch { payload = { data: { body: event.data?.text?.() || '' } }; }
    const data = payload.data || {};
    const title = data.title || 'FluentAI — আজকের অনুশীলন';
    const body = data.body || 'আজকের ইংরেজি শেখার লক্ষ্য পূরণ করতে ১০ মিনিট অনুশীলন করুন।';
    await self.registration.showNotification(title, {
      body,
      icon: './icons/icon-192.png',
      badge: './icons/icon-192.png',
      tag: data.tag || 'fluentai-daily-reminder',
      renotify: false,
      data: { url: data.url || './study-plan.html' }
    });
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || './study-plan.html', self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clientsList) {
      if ('focus' in client) {
        await client.navigate(target.href).catch(() => {});
        return client.focus();
      }
    }
    return self.clients.openWindow(target.href);
  })());
});
