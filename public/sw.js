/* paranour service worker — installable PWA + Web Push (astock-aligned) */
const SW_HOST = self.location.hostname;
const SW_LOCAL =
  SW_HOST === "localhost" || SW_HOST === "127.0.0.1" || SW_HOST === "[::1]";

// Local/dev: never claim clients — a controlling SW caches /_next chunks and
// causes webpack "reading 'call'" loops when RSC module ids drift.
if (SW_LOCAL) {
  self.addEventListener("install", (event) => {
    event.waitUntil(self.skipWaiting());
  });
  self.addEventListener("activate", (event) => {
    event.waitUntil(self.registration.unregister());
  });
} else {
  self.addEventListener("install", (event) => {
    event.waitUntil(self.skipWaiting());
  });

  self.addEventListener("activate", (event) => {
    event.waitUntil(self.clients.claim());
  });

  self.addEventListener("message", (event) => {
    const data = event.data;
    if (!data) return;
    if (data.type === "SKIP_WAITING") {
      self.skipWaiting();
      return;
    }
    if (data.type !== "SHOW_NOTIFICATION") return;
    const { title, options } = data.payload || {};
    if (!title) return;
    event.waitUntil(
      self.registration.showNotification(title, {
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        vibrate: [80, 40, 80],
        ...options,
      })
    );
  });

  self.addEventListener("push", (event) => {
    let payload = {
      title: "paranour",
      body: "Nouvelle notification",
      link: "/admin",
      href: "/admin",
      tag: "paranour",
    };
    try {
      if (event.data) {
        payload = { ...payload, ...event.data.json() };
      }
    } catch {
      try {
        payload.body = event.data?.text() || payload.body;
      } catch {
        /* keep defaults */
      }
    }

    const link = payload.link || payload.href || "/admin";

    event.waitUntil(
      self.registration.showNotification(payload.title, {
        body: payload.body,
        tag: payload.tag || payload.id || "paranour",
        data: { link, href: link },
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        vibrate: [80, 40, 80],
        requireInteraction: false,
        renotify: true,
      })
    );
  });

  self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const data = event.notification.data || {};
    const link = data.link || data.href || "/admin";
    const url = new URL(link, self.location.origin).href;

    event.waitUntil(
      (async () => {
        const all = await self.clients.matchAll({
          type: "window",
          includeUncontrolled: true,
        });
        for (const client of all) {
          if ("focus" in client) {
            await client.focus();
            if ("navigate" in client) {
              await client.navigate(url);
            } else {
              client.postMessage({ type: "NAVIGATE", url });
            }
            return;
          }
        }
        await self.clients.openWindow(url);
      })()
    );
  });
}
