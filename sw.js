const CACHE_NAME = 'fluentai-shell-v23-rebuilt-7';
const APP_SHELL = [
  './', './index.html', './courses.html', './speaking.html', './listening.html',
  './reading.html', './writing.html', './vocabulary.html', './grammar.html', './profile.html',
  './progress.html', './tutor.html', './quiz.html', './certificate.html', './login.html',
  './register.html', './study-plan.html', './lesson-player.html', './session-history.html', './manifest.json',
  './icons/icon-192.png', './icons/icon-512.png', './firebase-messaging-sw.js',
  './css/ui.css', './css/base.css', './css/styles.css', './js/ui.js', './js/app.js',
  './js/offline.js', './js/auth.js', './js/firebase-config.js', './js/firebase-app.js', './js/feature-utils.js',
  './js/reports.js', './js/reading-grammar.js', './js/pronunciation-coach.js', './js/profile-settings.js', './js/cloud-sync.js',
  './js/notifications.js', './js/progress-tracker.js', './js/study-plan.js', './js/courses.js', './js/lesson-player.js',
  './js/quiz.js', './js/certificate.js', './js/practice-rooms.js', './js/tutor.js', './js/writing-coach.js',
  './js/vocabulary.js', './js/live-conversation.js', './js/session-history.js'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const requested = event.notification.data?.url || 'index.html';
  const safePath = typeof requested === 'string' && !requested.startsWith('http') && !requested.startsWith('//') ? requested : 'index.html';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
    const target = new URL(safePath, self.registration.scope).href;
    for (const client of clientList) {
      if (client.url === target && 'focus' in client) return client.focus();
    }
    return self.clients.openWindow ? self.clients.openWindow(target) : undefined;
  }));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
    const copy = response.clone();
    if (response.ok && new URL(event.request.url).origin === self.location.origin) caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
    return response;
  }).catch(() => caches.match('./index.html'))));
});
