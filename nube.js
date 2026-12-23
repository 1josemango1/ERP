/* ============================================================
   OneDrive: inicio de sesión y sincronización.

   - Inicio de sesión con el sistema oficial de Microsoft para webs (código + PKCE).
     Las llaves de la sesión se guardan cifradas con la clave de la app: con la app
     bloqueada, nadie puede usarlas.
   - Solo se pide permiso para la carpeta propia de la app, no para el resto del OneDrive.
   - Enviar correos y llevar el calendario son permisos aparte: Microsoft los pregunta
     la primera vez que los usas, y no antes.
   - Los datos van en un archivo (jmps-erp.json) y los documentos, en la carpeta "archivos".
   ============================================================ */

import { MICROSOFT_CLIENT_ID } from "./config.js";
import * as L from "./logica.js";
import * as C from "./cripto.js";
import * as A from "./almacen.js";
import { E, poner, lista, hoy, persistir, guardarLocal, ahora, leerArchivoLocal, guardarCopiaLocal, sello } from "./estado.js";

const ENTRADA = "https://login.microsoftonline.com/consumers/oauth2/v2.0";
const GRAPH = "https://graph.microsoft.com/v1.0";
const CARPETA = "/me/drive/special/approot";
const ARCHIVO = "jmps-erp.json";
const PERMISOS = "openid profile offline_access Files.ReadWrite.AppFolder";
const PERMISO = { correo: "Mail.Send", calendario: "Calendars.ReadWrite" };
const NOMBRE_CALENDARIO = "JMPS ERP";
const VIDA_SESION = 23.5 * 3600 * 1000; // Microsoft da 24 horas a las webs.
const VIDA_PASO = 15 * 60 * 1000;

let sesion = null; // { rt, desde, cuenta, extra, at, caduca }

export const configurada = () => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(MICROSOFT_CLIENT_ID);
export const direccion = () => location.origin + location.pathname.replace(/index\.html$/, "");

function situar(estado, mensaje = "") {
  E.nube = { ...E.nube, estado, mensaje, cuenta: sesion ? sesion.cuenta : E.nube.cuenta };
  E.alCambiar("nube");
}

const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/* ---------- Inicio de sesión ---------- */

export const tienePermiso = (cual) => Boolean(sesion && (sesion.extra || []).includes(PERMISO[cual]));
const alcance = (extra) => [PERMISOS, ...(extra || [])].join(" ");

/* permiso: "correo" o "calendario". ruta: a qué pantalla volver. */
export async function conectar({ elegirCuenta = false, permiso = "", ruta = "#/ajustes" } = {}) {
  if (!configurada()) throw new Error("Falta el Client ID de Microsoft en config.js. Los pasos están en el archivo LEEME.");
  if (!navigator.onLine) throw new Error("No hay conexión a internet.");
  const verificador = base64url(C.aleatorio(48));
  const estado = base64url(C.aleatorio(24));
  const reto = base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verificador))));
  await persistir();
  /* Al volver de Microsoft la página se recarga. La clave espera aquí para no pedirte otra vez la contraseña; se borra al volver. */
  const extra = [...new Set([...((sesion && sesion.extra) || []), ...(permiso ? [PERMISO[permiso]] : [])])];
  await A.escribir("paso", { estado, verificador, clave: E.clave, creado: Date.now(), extra, permiso, ruta });
  const p = new URLSearchParams({ client_id: MICROSOFT_CLIENT_ID, response_type: "code", redirect_uri: direccion(), response_mode: "fragment", scope: alcance(extra), state: estado, code_challenge: reto, code_challenge_method: "S256" });
  if (elegirCuenta || !E.nube.cuenta) p.set("prompt", "select_account");
  else p.set("login_hint", E.nube.cuenta);
  location.assign(`${ENTRADA}/authorize?${p}`);
}

/* ¿Venimos de Microsoft? Devuelve la clave guardada y lo necesario para terminar. */
export async function recogerVuelta() {
  const p = new URLSearchParams(location.hash.replace(/^#/, ""));
  const vuelve = p.has("state") && (p.has("code") || p.has("error"));
  const paso = await A.leer("paso");
  if (paso) await A.quitar("paso");
  if (!vuelve) return null;
  history.replaceState(null, "", direccion() + (paso && /^#\/[\w/?=&.-]*$/.test(paso.ruta || "") ? paso.ruta : "#/ajustes"));
  if (!paso || paso.estado !== p.get("state") || Date.now() - paso.creado > VIDA_PASO) return { caducado: true };
  return { clave: paso.clave, extra: paso.extra || [], permiso: paso.permiso || "", verificador: paso.verificador, codigo: p.get("code"), error: p.get("error"), detalle: p.get("error_description") || "" };
}

async function pedirToken(cuerpo, extra) {
  let r;
  try {
    r = await fetch(`${ENTRADA}/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: MICROSOFT_CLIENT_ID, scope: alcance(extra), ...cuerpo }), referrerPolicy: "no-referrer" });
  } catch (error) {
    throw Object.assign(new Error("No se ha podido hablar con Microsoft. Comprueba la conexión."), { red: true });
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(mensajeMicrosoft(j)), { codigo: j.error });
  return j;
}

function mensajeMicrosoft(j) {
  const d = String(j.error_description || "");
  if (/9002326|Single-Page/i.test(d)) return "En Microsoft Entra, la dirección de la app tiene que ser de tipo «Aplicación de página única (SPA)».";
  if (/50011/.test(d)) return "La dirección de la app no coincide con la que pusiste en Microsoft Entra. Tiene que ser: " + direccion();
  if (/700016/.test(d)) return "Microsoft no reconoce el Client ID de config.js.";
  return d.split(/\r?\n/)[0] || "Microsoft no ha aceptado el inicio de sesión.";
}

export async function terminarConexion(vuelta) {
  if (vuelta.error) {
    throw new Error(vuelta.error === "access_denied" ? (vuelta.permiso ? "No has dado el permiso, así que esto se queda sin activar." : "Has cancelado la conexión con OneDrive.") : mensajeMicrosoft({ error_description: vuelta.detalle }));
  }
  const t = await pedirToken({ grant_type: "authorization_code", code: vuelta.codigo, redirect_uri: direccion(), code_verifier: vuelta.verificador }, vuelta.extra);
  let cuenta = "";
  try {
    const parte = t.id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    cuenta = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(parte), (c) => c.charCodeAt(0)))).preferred_username || "";
  } catch (error) { /* Sin nombre de cuenta también funciona. */ }
  const dados = String(t.scope || "").toLowerCase();
  const extra = vuelta.extra.filter((x) => !dados || dados.includes(x.toLowerCase()));
  sesion = { rt: t.refresh_token, desde: Date.now(), cuenta, extra, at: t.access_token, caduca: Date.now() + (t.expires_in - 120) * 1000 };
  await guardarSesion();
}

async function guardarSesion() {
  await A.escribir("nube", await C.cifrarJSON(E.clave, { rt: sesion.rt, desde: sesion.desde, cuenta: sesion.cuenta, extra: sesion.extra || [] }));
}

export async function cargarSesion() {
  sesion = null;
  const caja = await A.leer("nube");
  if (caja) sesion = await C.descifrarJSON(E.clave, caja);
  E.nube.cuenta = sesion ? sesion.cuenta : "";
  situar(!sesion ? "desconectada" : sesion.rt && Date.now() - sesion.desde < VIDA_SESION ? "lista" : "reconectar");
}

export function olvidarSesion() { sesion = null; clearTimeout(reloj); }

export async function desconectar() {
  sesion = null;
  await A.quitar("nube");
  E.nube.cuenta = "";
  situar("desconectada");
}

async function token(forzar) {
  if (!sesion) throw Object.assign(new Error("OneDrive no está conectado."), { codigo: "desconectada" });
  if (!forzar && sesion.at && Date.now() < sesion.caduca) return sesion.at;
  if (!sesion.rt || Date.now() - sesion.desde > VIDA_SESION) throw Object.assign(new Error("Toca para volver a conectar OneDrive."), { codigo: "reconectar" });
  try {
    const pedir = (extra) => pedirToken({ grant_type: "refresh_token", refresh_token: sesion.rt }, extra);
    let t;
    try { t = await pedir(sesion.extra); } catch (error) {
      /* Si has retirado el permiso del correo o del calendario, OneDrive tiene que seguir funcionando. */
      if (!sesion || !(sesion.extra || []).length || !["invalid_grant", "consent_required", "interaction_required"].includes(error.codigo)) throw error;
      t = await pedir([]);
      sesion = { ...sesion, extra: [] };
    }
    if (!sesion) throw Object.assign(new Error("App bloqueada."), { codigo: "bloqueada" });
    sesion = { ...sesion, rt: t.refresh_token || sesion.rt, at: t.access_token, caduca: Date.now() + (t.expires_in - 120) * 1000 };
    await guardarSesion();
    return sesion.at;
  } catch (error) {
    if (["invalid_grant", "interaction_required", "login_required", "consent_required"].includes(error.codigo)) {
      if (sesion) { sesion = { ...sesion, rt: null }; await guardarSesion(); }
      throw Object.assign(new Error("Toca para volver a conectar OneDrive."), { codigo: "reconectar" });
    }
    throw error;
  }
}

/* ---------- Llamadas a OneDrive ---------- */

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function graph(ruta, opciones = {}, intento = 0) {
  const at = await token(intento === 1 && opciones.renovar);
  let r;
  try {
    r = await fetch(GRAPH + ruta, { method: opciones.method || "GET", body: opciones.body, headers: { Authorization: "Bearer " + at, ...(opciones.headers || {}) } });
  } catch (error) {
    throw Object.assign(new Error(`No se ha podido hablar con ${opciones.quien || "OneDrive"}. Comprueba la conexión.`), { red: true });
  }
  if (r.status === 401 && intento === 0) return graph(ruta, { ...opciones, renovar: true }, 1);
  if ((r.status === 429 || (r.status >= 500 && !opciones.unaVez)) && intento < 3) {
    await espera(Math.min(20, Number(r.headers.get("Retry-After")) || 2 ** (intento + 1)) * 1000);
    return graph(ruta, { ...opciones, renovar: false }, intento + 2);
  }
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    const m = (j.error && j.error.message) || "";
    throw Object.assign(new Error(r.status === 507 ? "Tu OneDrive está lleno." : `${opciones.quien || "OneDrive"} ha respondido con un error (${r.status}). ${m}`.trim()), { estado: r.status });
  }
  return r.status === 204 ? null : r.json().catch(() => null);
}

const enRuta = (ruta) => `${CARPETA}:/${ruta.split("/").map(encodeURIComponent).join("/")}`;

/* Desde un navegador hay que bajar los archivos por esta dirección temporal, no por /content. */
async function bajar(ficha) {
  const url = ficha["@microsoft.graph.downloadUrl"];
  if (!url) throw new Error("OneDrive no ha dado la dirección del archivo.");
  let r;
  try { r = await fetch(url, { referrerPolicy: "no-referrer", cache: "no-store" }); } catch (error) { throw Object.assign(new Error("No se ha podido bajar el archivo de OneDrive."), { red: true }); }
  if (!r.ok) throw Object.assign(new Error(`No se ha podido bajar el archivo de OneDrive (${r.status}).`), { estado: r.status });
  return r;
}

/* ---------- Sincronización ---------- */

let enCurso = null;
let repetir = false;
let reloj = null;
let conMarca = true;

export function programar(ms = 2500) {
  clearTimeout(reloj);
  if (!sesion || E.demo) return;
  reloj = setTimeout(() => sincronizar().catch(() => {}), ms);
}

export function sincronizar() {
  if (E.demo || !E.clave || !sesion) return Promise.resolve(false);
  if (enCurso) { repetir = true; return enCurso; }
  enCurso = (async () => {
    try {
      do { repetir = false; await vuelta(E.clave); } while (repetir && E.clave);
      return true;
    } catch (error) {
      if (error.codigo === "bloqueada" || !E.clave) return false;
      if (error.codigo === "reconectar") situar("reconectar");
      else if (error.red && !navigator.onLine) situar("sinred");
      else situar("error", error.message);
      throw error;
    } finally {
      enCurso = null;
    }
  })();
  return enCurso;
}

async function vuelta(clave) {
  if (!navigator.onLine) { situar("sinred"); return; }
  situar("sincronizando");
  const seguir = () => { if (E.clave !== clave || !E.D) throw Object.assign(new Error("App bloqueada."), { codigo: "bloqueada" }); };

  for (let intento = 0; intento < 5; intento += 1) {
    let ficha = null;
    let remoto = null;
    try { ficha = await graph(enRuta(ARCHIVO)); } catch (error) { if (error.estado !== 404) throw error; }
    if (ficha && ficha.size > 0) {
      const texto = await (await bajar(ficha)).text();
      try { remoto = JSON.parse(texto); } catch (error) { remoto = undefined; }
      if (!L.datosValidos(remoto)) throw new Error("El archivo de datos de OneDrive está dañado. No lo he tocado: en OneDrive puedes recuperar una versión anterior.");
      if (remoto.v > 1) throw new Error("Los datos de OneDrive son de una versión más nueva. Recarga la app para actualizarla.");
    }
    seguir();
    if (remoto) E.D = L.fusionar(E.D, remoto);
    await subirArchivos(seguir);
    seguir();
    if (!remoto || L.distintos(E.D, remoto)) {
      const cuerpo = JSON.stringify(E.D);
      const enviado = E.D;
      const marca = instantanea(enviado);
      const resultado = await guardarRemoto(cuerpo, ficha);
      if (resultado === "cambiado") continue; // Otro móvil ha guardado mientras tanto: se vuelve a unir.
      seguir();
      if (instantanea(E.D) !== marca) repetir = true;
    }
    if (!repetir) E.local.pendiente = false;
    E.local.ultima = ahora();
    guardarLocal();
    await persistir();
    situar("bien");
    E.alCambiar("datos");
    await calendarioAlDia(seguir);
    return;
  }
  throw new Error("Los datos cambian en otro dispositivo a la vez. Prueba de nuevo en un momento.");
}

/* Resumen corto para saber si algo ha cambiado mientras se enviaba. */
function instantanea(d) {
  let n = 0;
  let ultima = "";
  L.COLECCIONES.forEach((c) => Object.values(d[c]).forEach((x) => { n += 1; if ((x.m || "") > ultima) ultima = x.m; }));
  return `${n}|${ultima}`;
}

async function guardarRemoto(cuerpo, ficha) {
  const cabeceras = { "Content-Type": "application/json" };
  if (ficha && ficha.eTag && conMarca) cabeceras["If-Match"] = ficha.eTag;
  try {
    await graph(`${enRuta(ARCHIVO)}:/content`, { method: "PUT", headers: cabeceras, body: cuerpo });
    return "guardado";
  } catch (error) {
    if (error.estado === 412 || error.estado === 409) return "cambiado";
    /* Si OneDrive no admite la comprobación, se guarda sin ella. */
    if (cabeceras["If-Match"] && (error.estado === 400 || (error.red && navigator.onLine))) { conMarca = false; return "cambiado"; }
    throw error;
  }
}

const limpio = (t) => String(t || "").replace(/[\\/:*?"<>|#%~&{}]/g, " ").replace(/\s+/g, " ").replace(/^[. ]+|[. ]+$/g, "").slice(0, 80) || "Varios";

function carpetaDe(archivo) {
  const dueno = E.D.bienes[archivo.bienId] || E.D.proyectos[archivo.proyectoId] || E.D.grupos[archivo.grupoId];
  return archivo.foto ? "archivos/Fotos" : `archivos/${limpio(dueno && dueno.nombre)}`;
}

async function subirArchivos(seguir) {
  for (const a of lista("archivos", (x) => !x.subido)) {
    const bytes = await leerArchivoLocal(a.id);
    if (!bytes) continue;
    const ruta = `${carpetaDe(a)}/${a.fecha} ${limpio(a.nombre)}`;
    const r = await graph(`${enRuta(ruta)}:/content?@microsoft.graph.conflictBehavior=rename`, { method: "PUT", headers: { "Content-Type": a.mime }, body: bytes });
    seguir();
    if (E.D.archivos[a.id] && !E.D.archivos[a.id].del) poner("archivos", { id: a.id, subido: true, itemId: r.id, ruta: `${carpetaDe(a)}/${r.name}`, web: /^https:\/\//.test(r.webUrl || "") ? r.webUrl : "" }, { callado: true });
  }
  for (const a of Object.values(E.D.archivos).filter((x) => x.del && !x.limpio && (x.itemId || x.ruta))) {
    try { await graph(a.itemId ? `/me/drive/items/${encodeURIComponent(a.itemId)}` : enRuta(a.ruta), { method: "DELETE" }); } catch (error) { if (error.estado !== 404) throw error; }
    seguir();
    E.D.archivos[a.id] = { ...a, limpio: true, m: sello(a) };
  }
}

/* ---------- Correo ---------- */

const enBase64 = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };

/* Sale de tu cuenta y queda en Enviados. No se reintenta solo: así no puede salir dos veces. */
export async function enviarCorreo({ a, copia, asunto, html, archivo }) {
  const direccionDe = (x) => ({ emailAddress: { address: x.correo, ...(x.nombre ? { name: x.nombre } : {}) } });
  const message = {
    subject: asunto, body: { contentType: "HTML", content: html }, toRecipients: [direccionDe(a)],
    ...(copia ? { ccRecipients: [direccionDe({ correo: copia })] } : {}),
    attachments: [{ "@odata.type": "#microsoft.graph.fileAttachment", name: archivo.nombre, contentType: "application/pdf", contentBytes: enBase64(archivo.bytes) }]
  };
  try {
    await graph("/me/sendMail", { method: "POST", unaVez: true, quien: "El correo de Microsoft", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, saveToSentItems: true }) });
  } catch (error) {
    if (error.red || error.estado >= 500) throw new Error("No sé si el correo ha llegado a salir. Míralo en tu carpeta de Enviados antes de repetirlo.");
    throw error;
  }
}

/* ---------- Calendario de Outlook ----------
   Un calendario aparte, solo para la app: lo que sobra se borra y lo que falta se crea.
   Se reconoce cada cita por su día y su título, así dos móviles no la duplican. */

const CAL = { quien: "El calendario de Outlook" };

async function huella(texto) {
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto))));
}
async function todo(ruta) {
  const r = [];
  let sigue = ruta;
  while (sigue) {
    const j = await graph(sigue, { ...CAL, headers: { Prefer: `outlook.timezone="${zona()}"` } });
    r.push(...(j.value || []));
    sigue = j["@odata.nextLink"] ? j["@odata.nextLink"].replace(GRAPH, "") : "";
  }
  return r;
}
const zona = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

async function calendarioAlDia(seguir) {
  const cal = L.ajustesDe(E.D).calendario;
  if (!cal || !cal.activo) return;
  if (!tienePermiso("calendario")) { E.nube.calendario = "permiso"; return; }
  const quiero = L.citas(E.D, hoy());
  const firma = await huella(JSON.stringify([cal.id || "", quiero]));
  if (firma === E.local.calendario) { E.nube.calendario = "bien"; return; }
  try {
    E.nube.calendario = "poniendo";
    const todos = await todo("/me/calendars?$select=id,name&$top=100");
    seguir();
    let mio = todos.find((x) => x.id === cal.id) || todos.find((x) => x.name === NOMBRE_CALENDARIO);
    if (!mio) mio = await graph("/me/calendars", { ...CAL, method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: NOMBRE_CALENDARIO }) });
    seguir();
    if (mio.id !== cal.id) poner("ajustes", { id: "ajustes", calendario: { ...cal, id: mio.id } });
    const base = `/me/calendars/${encodeURIComponent(mio.id)}/events`;
    const faltan = new Map(quiero.map((c) => [`${c.dia}|${c.titulo}`, c]));
    const sobran = [];
    (await todo(`${base}?$select=id,subject,start&$top=100`)).forEach((ev) => {
      const dia = String(ev.start && ev.start.dateTime).slice(0, 10);
      if (!faltan.delete(`${dia}|${ev.subject}`) && dia >= hoy()) sobran.push(ev.id);
    });
    for (const id of sobran) { try { await graph(`/me/events/${encodeURIComponent(id)}`, { ...CAL, method: "DELETE" }); } catch (error) { if (error.estado !== 404) throw error; } seguir(); }
    for (const c of faltan.values()) {
      await graph(base, { ...CAL, method: "POST", unaVez: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        subject: c.titulo, body: { contentType: "text", content: "Lo ha puesto JMPS ERP. Cámbialo en la app: lo que cambies aquí se pierde." },
        start: { dateTime: `${c.dia}T09:00:00`, timeZone: zona() }, end: { dateTime: `${c.dia}T09:15:00`, timeZone: zona() },
        isReminderOn: true, reminderMinutesBeforeStart: 0, showAs: "free"
      }) });
      seguir();
    }
    E.local.calendario = await huella(JSON.stringify([mio.id, quiero]));
    guardarLocal();
    E.nube.calendario = "bien";
  } catch (error) {
    if (error.codigo === "bloqueada" || error.codigo === "reconectar") throw error;
    /* Un fallo del calendario no estropea la copia de los datos: se vuelve a intentar en la próxima. */
    E.nube.calendario = error.message;
  }
  E.alCambiar("nube");
}

export async function quitarCalendario() {
  const cal = L.ajustesDe(E.D).calendario || {};
  if (cal.id && tienePermiso("calendario")) { try { await graph(`/me/calendars/${encodeURIComponent(cal.id)}`, { ...CAL, method: "DELETE" }); } catch (error) { if (error.estado !== 404) throw error; } }
  poner("ajustes", { id: "ajustes", calendario: { activo: false, id: "" } });
  E.local.calendario = "";
  guardarLocal();
}

/* Los bytes de un archivo: del móvil si están, y si no, de OneDrive (y se queda una copia cifrada). */
export async function obtenerArchivo(id) {
  const local = await leerArchivoLocal(id);
  if (local) return local;
  const a = E.D.archivos[id];
  if (!a || !a.subido) throw new Error("Este archivo todavía no ha llegado a OneDrive desde el otro móvil.");
  let ficha;
  try { ficha = await graph(enRuta(a.ruta)); } catch (error) {
    if (error.codigo === "desconectada" || error.codigo === "reconectar") throw new Error("Conecta OneDrive para ver este archivo.");
    if (error.estado !== 404 || !a.itemId) throw error;
    ficha = await graph(`/me/drive/items/${encodeURIComponent(a.itemId)}`);
  }
  const bytes = new Uint8Array(await (await bajar(ficha)).arrayBuffer());
  if (E.clave) await guardarCopiaLocal(id, bytes);
  return bytes;
}
