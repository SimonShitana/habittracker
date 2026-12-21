const CACHE = "kwatha-static-v3";
const CORE = [
  "./",
  "./index.html",
  "./habits.html",
  "./quit-checkin.html",
  "./analytics.html",
  "./focus.html",
  "./journal.html",
  "./manifest.webmanifest",
  "./css/styles.css",
  "./css/account.css",
  "./css/font.woff2",
  "./js/store.js",
  "./js/app.js",
  "./js/account.js",
  "./js/firebase.js",
  "./js/audio.js",
  "./js/quotes-365.js",
  "./js/reading.js",
  "./js/planner.js",
  "./js/achievements.js",
  "./js/tools.js",
  "./js/pwa.js",
  "./assets/icons/kwatha-app-icon-192.png",
  "./assets/icons/kwatha-app-icon-512.png"
];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(request, { ignoreSearch: true }).then(cached => cached || fetch(request).then(response => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put(request, copy)).catch(() => {});
    }
    return response;
  }).catch(() => request.mode === "navigate" ? caches.match("./index.html") : Response.error())));
});
self.addEventListener("push", event => {
  let message = {};
  try { message = event.data?.json() || {}; } catch {}
  const title = typeof message.title === "string" ? message.title : "Kwatha update";
  const options = {
    body: typeof message.body === "string" ? message.body : "You have a new message from Kwatha.",
    icon: "./assets/icons/kwatha-app-icon-192.png",
    badge: "./assets/icons/kwatha-app-icon-192.png",
    tag: typeof message.tag === "string" ? message.tag : "kwatha-update",
    data: { url: typeof message.url === "string" ? message.url : "./index.html" }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const destination = new URL(event.notification.data?.url || "./index.html", self.location.origin);
  if (destination.origin !== self.location.origin) destination.href = new URL("./index.html", self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clients => {
    const existing = clients.find(client => new URL(client.url).origin === self.location.origin);
    return existing ? existing.navigate(destination.href).then(() => existing.focus()) : self.clients.openWindow(destination.href);
  }));
});
