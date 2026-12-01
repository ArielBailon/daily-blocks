// Minimal service worker: the app is online-only. It shows /offline.html when
// a page navigation fails for lack of network, and displays Web Push
// notifications (payload shape in src/lib/notifications/payload.ts).
// Bump CACHE to replace the cached offline page.
const CACHE = "daily-blocks-offline-v1";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// Only page navigations are intercepted: network first, offline page on
// failure. API calls and assets never pass through here.
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE_URL)));
});

// Same-origin target for a notification; anything else falls back to "/".
function targetUrl(raw) {
  try {
    const url = new URL(typeof raw === "string" ? raw : "/", self.location.origin);
    return url.origin === self.location.origin ? url.href : self.location.origin + "/";
  } catch {
    return self.location.origin + "/";
  }
}

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }
  const title = typeof payload.title === "string" && payload.title ? payload.title : "Depth30";
  const options = {
    body: typeof payload.body === "string" ? payload.body : undefined,
    icon: "/icon/192.png",
    badge: "/icon/192.png",
    data: { url: targetUrl(payload.url) },
  };
  if (typeof payload.tag === "string" && payload.tag) {
    options.tag = payload.tag;
    options.renotify = payload.renotify === true;
  }
  if (Array.isArray(payload.vibrate)) options.vibrate = payload.vibrate;
  event.waitUntil(self.registration.showNotification(title, options));
});

// Focuses an open app window (moving it to the target) or opens a new one.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = targetUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const client = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (client) {
        return client.focus().then((focused) => (focused.url === url ? focused : focused.navigate(url)));
      }
      return self.clients.openWindow(url);
    }),
  );
});
