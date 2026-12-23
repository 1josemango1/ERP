/* ============================================================
   Avisos de la app en este dispositivo.

   Sin un servidor propio, solo el navegador puede despertar a la app cerrada: en Android,
   con la app instalada, Chrome la deja mirar cada cierto tiempo. En iPhone no.
   Para eso el móvil guarda una lista corta (fecha y texto), cifrada con una llave aparte
   que no se puede sacar del dispositivo. No lleva importes.
   ============================================================ */

import * as L from "./logica.js";
import * as A from "./almacen.js";
import { E, guardarLocal, hoy } from "./estado.js";

const MARCA = "avisos";

export const sePuede = () => !E.demo && "Notification" in window && "serviceWorker" in navigator;
export const activos = () => Boolean(E.local.avisos) && sePuede() && Notification.permission === "granted";

/* ¿Deja el navegador que la app mire los avisos estando cerrada? */
export async function cerrada() {
  try {
    const r = await navigator.serviceWorker.ready;
    if (!r.periodicSync) return false;
    return (await r.periodicSync.getTags()).includes(MARCA);
  } catch (error) { return false; }
}

export async function activar() {
  if (!sePuede()) throw new Error("Este navegador no permite avisos. Usa el calendario de Outlook.");
  if ((await Notification.requestPermission()) !== "granted") throw new Error("El móvil no ha dado permiso para avisar. Puedes cambiarlo en los ajustes de notificaciones de la app.");
  E.local.avisos = true;
  guardarLocal();
  await preparar();
  try {
    const r = await navigator.serviceWorker.ready;
    const p = await navigator.permissions.query({ name: "periodic-background-sync" });
    if (r.periodicSync && p.state === "granted") await r.periodicSync.register(MARCA, { minInterval: 12 * 3600 * 1000 });
  } catch (error) { /* Sin esto avisa solo al abrirla. */ }
  await mostrar("Avisos activados", "Así te avisará JMPS ERP en este dispositivo.");
}

export async function quitar() {
  E.local.avisos = false;
  guardarLocal();
  await A.quitar("avisos");
  await A.quitar("avisosLlave");
  try { const r = await navigator.serviceWorker.ready; if (r.periodicSync) await r.periodicSync.unregister(MARCA); } catch (error) { /* No estaba. */ }
}

export async function mostrar(titulo, texto, ruta = "#/avisos") {
  const r = await navigator.serviceWorker.ready;
  await r.showNotification(titulo, { body: texto, icon: "icono-192.png", badge: "insignia.png", lang: "es", tag: "prueba", data: { ruta } });
}

/* Deja lista la lista para cuando la app esté cerrada. Lo que ya toca lo estás viendo al abrirla, así que no se repite. */
export async function preparar() {
  if (!activos() || !E.D) return;
  const h = hoy();
  const lista = L.recordatorios(E.D, h).filter((r) => r.dia >= L.sumarDias(h, -7))
    .map((r) => ({ id: r.id, dia: r.dia, titulo: r.titulo, texto: r.att ? L.ATT : "", ruta: `#/concepto/${encodeURIComponent(r.conceptoId)}` }));
  let llave = await A.leer("avisosLlave");
  if (!llave) { llave = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]); await A.escribir("avisosLlave", llave); }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, llave, new TextEncoder().encode(JSON.stringify(lista))));
  await A.escribir("avisos", { iv, ct });
  await A.escribir("avisosVistos", lista.filter((r) => r.dia <= h).map((r) => r.id));
}
