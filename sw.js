/* ============================================================
   JMPS ERP · service worker
   - Permite abrir la app sin conexión.
   - Primero pregunta al servidor, para que veas siempre la última versión;
     si no hay red o tarda, usa la copia guardada.
   - No guarda nunca nada de Microsoft ni de OneDrive.
   Al publicar cambios, sube el número de VERSION.
   ============================================================ */

const VERSION = "jmps-erp-1.6";
const ESPERA = 3500;
const ARCHIVOS = ["./", "./index.html", "./styles.css", "./config.js", "./app.js", "./logica.js", "./cripto.js", "./almacen.js", "./estado.js", "./nube.js", "./dibujos.js", "./piezas.js", "./informe.js", "./pdf.js", "./avisos.js", "./vistas.js", "./formularios.js", "./excel.js", "./importar.js", "./ejemplo.js", "./manifest.webmanifest", "./letra-schibsted.woff2", "./icono-192.png", "./icono-512.png", "./icono-maskable-512.png", "./apple-touch-icon.png", "./insignia.png"];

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

/* ---------- Avisos con la app cerrada ----------
   Lee la lista que dejó preparada la app, la descifra y enseña lo que toca y no se ha visto. */

function almacen() {
  return new Promise((bien, mal) => {
    const p = indexedDB.open("jmps-erp", 1);
    p.onupgradeneeded = () => { p.result.createObjectStore("llavero"); p.result.createObjectStore("ficheros"); };
    p.onsuccess = () => bien(p.result);
    p.onerror = () => mal(p.error);
  });
}
const operar = (bd, modo, hacer) => new Promise((bien, mal) => {
  const t = bd.transaction("llavero", modo);
  const p = hacer(t.objectStore("llavero"));
  t.oncomplete = () => bien(p.result);
  t.onerror = () => mal(t.error);
});

async function avisar() {
  const bd = await almacen();
  try {
    const [caja, llave, vistos] = await Promise.all(["avisos", "avisosLlave", "avisosVistos"].map((k) => operar(bd, "readonly", (s) => s.get(k))));
    if (!caja || !llave || Notification.permission !== "granted") return;
    const lista = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: caja.iv }, llave, caja.ct)));
    const clave = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const ahora = new Date();
    const hoy = clave(ahora);
    const semana = clave(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - 7));
    const ya = new Set(vistos || []);
    const toca = lista.filter((a) => a.dia <= hoy && a.dia >= semana && !ya.has(a.id));
    if (!toca.length) return;
    const comun = { icon: "icono-192.png", badge: "insignia.png", lang: "es" };
    if (toca.length > 3) await self.registration.showNotification(`Tienes ${toca.length} avisos`, { ...comun, body: toca.slice(0, 3).map((a) => a.titulo).join("\n"), tag: "varios", data: { ruta: "#/avisos" } });
    else for (const a of toca) await self.registration.showNotification(a.titulo, { ...comun, body: a.texto, tag: a.id, data: { ruta: a.ruta } });
    toca.forEach((a) => ya.add(a.id));
    await operar(bd, "readwrite", (s) => s.put([...ya].slice(-300), "avisosVistos"));
  } finally { bd.close(); }
}

self.addEventListener("periodicsync", (e) => { if (e.tag === "avisos") e.waitUntil(avisar()); });

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const ruta = (e.notification.data && e.notification.data.ruta) || "#/avisos";
  e.waitUntil((async () => {
    const abiertas = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).filter((c) => c.url.startsWith(self.registration.scope));
    if (!abiertas.length) { await self.clients.openWindow(self.registration.scope + ruta); return; }
    abiertas[0].postMessage({ ruta });
    await abiertas[0].focus();
  })());
});
