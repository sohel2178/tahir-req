importScripts(
  "https://www.gstatic.com/firebasejs/12.1.0/firebase-app-compat.js",
);
importScripts(
  "https://www.gstatic.com/firebasejs/12.1.0/firebase-messaging-compat.js",
);

firebase.initializeApp({
  apiKey: "AIzaSyAsM3X9NrOF97Hk6fyqtmGlObT93HjnBeA",
  authDomain: "tiktiki-97da4.firebaseapp.com",
  projectId: "tiktiki-97da4",
  storageBucket: "tiktiki-97da4.appspot.com",
  messagingSenderId: "118654296430",
  appId: "1:118654296430:web:450899d6deae5efd99e17f",
});

const messaging = firebase.messaging();

// Backend sends data-only payloads: { title, message, type, url? }.
// If a `notification` block is present FCM displays it itself, so skip to avoid duplicates.
messaging.onBackgroundMessage((payload) => {
  if (payload.notification) return;

  const data = payload.data || {};
  const title = data.title || "Tiktiki";

  self.registration.showNotification(title, {
    body: data.message || data.body || "",
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-72.png",
    tag: data.tag || undefined,
    vibrate: [200, 100, 200],
    data: { ...data, url: data.url || "/user/notifications" },
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(
    event.notification.data?.url || "/user/notifications",
    self.location.origin,
  ).href;

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && "focus" in client) {
            client.navigate(url);
            return client.focus();
          }
        }
        return clients.openWindow ? clients.openWindow(url) : undefined;
      }),
  );
});
