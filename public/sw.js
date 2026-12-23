const CACHE_NAME = "taller-del-joyero-pwa-v6";
const CACHE_PREFIX = "taller-del-joyero-pwa-";
const APP_SHELL = ["/", "/manifest.webmanifest", "/pwa-icon.svg"];
const STATIC_ASSET_PATTERN = /\.(?:avif|css|gif|ico|jpe?g|js|mjs|png|svg|webp|woff2?|ttf|otf)$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL).catch(() => undefined)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      ),
  );
  self.clients.claim();
});

async function responderNavegacion(request) {
  try {
    return await fetch(request);
  } catch {
    const cache = await caches.open(CACHE_NAME);
    const shell = await cache.match("/");
    if (shell) return shell;

    return new Response(
      "<!doctype html><html lang=\"es\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>AURUM LAB sin conexión</title><body style=\"font-family:system-ui,sans-serif;padding:2rem;max-width:34rem;margin:auto\"><h1>Conexión interrumpida</h1><p>No pudimos conectar con AURUM LAB. Comprueba tu conexión e inténtalo nuevamente.</p><button onclick=\"location.reload()\">Reintentar</button></body></html>",
      { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
    );
  }
}

async function responderImagenAurumConnect(request) {
  const cache = await caches.open(CACHE_NAME);

  try {
    // Esta imagen es contenido de marca: comprobar primero la versión del servidor
    // evita que una caché antigua muestre una fotografía distinta entre visitas.
    const response = await fetch(request, { cache: "no-cache" });
    if (response.ok && response.type === "basic") {
      try {
        await cache.put(request, response.clone());
      } catch {
        // Un fallo de cuota no debe impedir mostrar la imagen recién descargada.
      }
    }
    return response;
  } catch {
    const fallback = await cache.match(request);
    if (fallback) return fallback;
    return new Response("Imagen temporalmente no disponible.", {
      status: 504,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}

async function responderRecursoEstatico(request, url) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok && response.type === "basic" && url.origin === self.location.origin) {
      try {
        await cache.put(request, response.clone());
      } catch {
        // Un fallo de cuota de caché no debe bloquear la descarga del recurso.
      }
    }
    return response;
  } catch {
    const fallback = await cache.match(request);
    if (fallback) return fallback;
    return new Response("Recurso temporalmente no disponible.", {
      status: 504,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(responderNavegacion(request));
    return;
  }

  // Sólo se guardan recursos estáticos del mismo origen. Nunca se cachean
  // respuestas de Supabase, autenticación, funciones, ni datos privados.
  if (url.pathname === "/aurum-connect-equipment.svg") {
    event.respondWith(responderImagenAurumConnect(request));
    return;
  }

  if (url.pathname.startsWith("/assets/") || STATIC_ASSET_PATTERN.test(url.pathname)) {
    event.respondWith(responderRecursoEstatico(request, url));
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }

  const title = data.title || "Taller del Joyero";
  const options = {
    body: data.body || "Tienes una nueva notificación.",
    icon: "/pwa-icon.svg",
    badge: "/pwa-icon.svg",
    data: { url: data.url || "/" },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existente = clients.find((client) => "focus" in client);
      if (existente) {
        existente.navigate(url);
        return existente.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
