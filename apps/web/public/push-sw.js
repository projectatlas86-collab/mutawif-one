// Added to the app's service worker (Sprint 9): shows family SOS notifications even when the app is closed,
// and opens the app when the notification is tapped.
self.addEventListener('push', function (event) {
  var data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  var title = data.title || 'Mutawif One — SOS'
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || 'Buka aplikasi untuk butiran. / Open the app for details.',
      icon: '/pwa-192.png',
      badge: '/pwa-192.png',
      tag: data.tag || 'sos',
      renotify: true,
      requireInteraction: true,
      vibrate: [300, 150, 300, 150, 600],
      data: { url: data.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', function (event) {
  event.notification.close()
  var url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if ('focus' in list[i]) {
          if ('navigate' in list[i]) list[i].navigate(url)
          return list[i].focus()
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})
