/* ============================================================
   JMPS ERP · service worker
   - Permite abrir la app sin conexión.
   - Primero pregunta al servidor, para que veas siempre la última versión;
     si no hay red o tarda, usa la copia guardada.
   - No guarda nunca nada de Microsoft ni de OneDrive.
   Al publicar cambios, sube el número de VERSION.
   ============================================================ */

const VERSION = "jmps-erp-1.0";
const ESPERA = 3500;
const ARCHIVOS = ["./", "./index.html", "./styles.css", "./config.js", "./app.js", "./logica.js", "./cripto.js", "./almacen.js", "./estado.js", "./nube.js", "./dibujos.js", "./piezas.js", "./vistas.js", "./formularios.js", "./excel.js", "./importar.js", "./ejemplo.js", "./manifest.webmanifest", "./letra-schibsted.woff2", "./letra-nunito.woff2", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(ARCHIVOS.map((u) => new Request(u, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    /* Solo borra lo suyo: en la misma dirección puede haber otras apps. */
    await Promise.all((await caches.keys()).filter((n) => n.startsWith("jmps-erp-") && n !== VERSION).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  const clave = e.request.mode === "navigate" ? "./index.html" : e.request;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const guardada = await cache.match(clave, { ignoreSearch: true });
    const red = fetch(new Request(url.origin + url.pathname, { cache: "no-cache", credentials: "same-origin" })).then((r) => { if (r.ok) cache.put(clave, r.clone()); return r; });
    if (!guardada) return red;
    red.catch(() => {});
    return Promise.race([red.then((r) => (r.ok ? r : guardada)).catch(() => guardada), new Promise((r) => setTimeout(() => r(guardada), ESPERA))]);
  })());
});
