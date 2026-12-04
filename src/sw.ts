/// <reference lib="webworker" />
// Service worker de HYPE: funciona sin conexión y recibe los avisos del iPhone.
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";
import { CacheFirst } from "workbox-strategies";
import { ExpirationPlugin } from "workbox-expiration";
import { CacheableResponsePlugin } from "workbox-cacheable-response";

declare const self: ServiceWorkerGlobalScope;

self.skipWaiting();
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL("index.html"), { denylist: [/^\/api\//] }));

registerRoute(
  ({ url }) => url.hostname === "image.tmdb.org",
  new CacheFirst({ cacheName: "posters", plugins: [new CacheableResponsePlugin({ statuses: [0, 200] }), new ExpirationPlugin({ maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 30 })] }),
);
registerRoute(
  ({ url }) => /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname),
  new CacheFirst({ cacheName: "fonts", plugins: [new CacheableResponsePlugin({ statuses: [0, 200] }), new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 })] }),
);

// ─── Avisos ──────────────────────────────────────────────────────────────────
type PushData = { title?: string; body?: string; url?: string; tag?: string; image?: string };

self.addEventListener("push", event => {
  let data: PushData = {};
  try { data = event.data?.json() ?? {}; } catch { data = { body: event.data?.text() }; }
  const title = data.title || "HYPE";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "Hay novedades en tu radar.",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: data.tag,
      data: { url: data.url || "/" },
      ...(data.image ? { image: data.image } : {}),
    } as NotificationOptions),
  );
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = new URL((event.notification.data?.url as string) || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      if (new URL(c.url).origin === self.location.origin) {
        await c.focus();
        c.postMessage({ type: "hype-open", url });
        return;
      }
    }
    await self.clients.openWindow(url);
  })());
});
