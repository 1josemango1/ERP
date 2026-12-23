/* ============================================================
   JMPS ERP · arranque, contraseña, navegación y acciones.
   ============================================================ */

import * as L from "./logica.js";
import * as C from "./cripto.js";
import * as A from "./almacen.js";
import * as N from "./nube.js";
import { E, uno, lista, poner, borrar, cargar, persistir, esperarGuardado, ponerAlDia, guardarLocal, marcar, nuevoId, hoy, datosIniciales } from "./estado.js";
import { ic, matrioska } from "./dibujos.js";
import * as R from "./informe.js";
import * as AV from "./avisos.js";
import { esc, enlace, marco } from "./piezas.js";
import * as V from "./vistas.js";
import * as P from "./formularios.js";
import * as I from "./importar.js";
import { exportarExcel } from "./excel.js";
import { datosEjemplo } from "./ejemplo.js";

export const VERSION = "1.6";
const $ = (id) => document.getElementById(id);
const raiz = $("app");
const extra = { version: VERSION, configurada: N.configurada(), direccion: N.direccion(), huella: false, peso: "", avisos: false, avisosCerrada: false };

/* ---------- Mensajes y ventanas ---------- */

let relojBrindis = null;
export function brindis(mensaje, malo) {
  clearTimeout(relojBrindis);
  $("brindis").innerHTML = `<div class="brindis ${malo ? "malo" : ""}">${esc(mensaje)}</div>`;
  relojBrindis = setTimeout(() => { $("brindis").innerHTML = ""; }, malo ? 8000 : 3500);
}
const fallo = (error) => { console.error(error); brindis(error && error.message ? error.message : "Algo no ha funcionado. Prueba otra vez.", true); };

/* Abre una ventana con un formulario. Devuelve los datos, o null si se cancela. */
function ventana({ titulo, texto = "", campos = "", si = "Aceptar", no = "Cancelar", peligro = false }) {
  return new Promise((resolver) => {
    const d = document.createElement("dialog");
    d.innerHTML = `<form method="dialog" class="ventana"><h2>${titulo}</h2>${texto ? `<p>${texto}</p>` : ""}${campos}<div class="botones">${no ? `<button type="button" class="boton suave" value="no">${no}</button>` : ""}<button class="boton ${peligro ? "peligro" : ""}" value="si">${si}</button></div></form>`;
    $("ventanas").append(d);
    let datos = null;
    d.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); datos = Object.fromEntries(new FormData(e.target)); d.close(); });
    const cancelar = d.querySelector('button[value="no"]');
    if (cancelar) cancelar.addEventListener("click", () => d.close());
    d.addEventListener("close", () => { d.remove(); resolver(datos); });
    d.showModal();
  });
}
const confirmar = (titulo, texto, si = "Borrar") => ventana({ titulo, texto, si, peligro: true });
const campoClave = (rotulo, nombre, nueva) => `<label class="campo"><span>${rotulo}</span><input type="password" name="${nombre}" required ${nueva ? 'minlength="6" autocomplete="new-password"' : 'autocomplete="current-password"'}></label>`;

/* ---------- Navegación ---------- */

/* Camino recorrido dentro de la app, para que «volver» y el botón del móvil hagan lo mismo. */
let pila = [];
let vistaActual = null;

const leerRuta = () => {
  const [camino, consulta = ""] = location.hash.replace(/^#\/?/, "").split("?");
  let partes;
  try { partes = camino.split("/").filter(Boolean).map(decodeURIComponent); } catch (error) { partes = []; }
  return { partes: partes.length ? partes : ["inicio"], q: Object.fromEntries(new URLSearchParams(consulta)) };
};

export function ir(ruta, reemplazar) {
  if (location.hash === ruta) { pintar(); return; }
  if (reemplazar) { history.replaceState(null, "", ruta); pila[Math.max(0, pila.length - 1)] = ruta; pintar(true); } else location.hash = ruta;
}

const RUTAS = {
  inicio: () => V.vInicio(), calendario: () => V.vCalendario(), avisos: ([f]) => V.vAvisos(f), totales: ([a]) => V.vTotales(a), pagos: ([a]) => V.vPagos(a), archivos: () => V.vArchivos(),
  flota: () => V.vModulo("flota"), casa: () => V.vModulo("casa"), personal: () => V.vPersonal(), bien: ([id, a]) => V.vBien(id, a), concepto: ([id]) => V.vConcepto(id),
  proyectos: () => V.vProyectos(), proyecto: ([id]) => V.vProyecto(id), split: () => V.vSplit(), grupo: ([id]) => V.vGrupo(id), ajustes: () => V.vAjustes(extra),
  nuevo: (_, q) => P.fNuevo(q), pago: ([id]) => P.fPago(id), "editar-concepto": ([id]) => P.fConcepto(id), "editar-bien": ([id, m]) => P.fBien(id, m),
  "editar-proyecto": ([id]) => P.fProyecto(id), gasto: ([id], q) => P.fGasto(id, q), "editar-grupo": ([id]) => P.fGrupo(id), "gasto-grupo": ([id], q) => P.fGastoGrupo(id, q), importar: () => I.vImportar(),
  informe: ([p], q) => R.vInforme(p, q), movil: () => V.vMovil(extra)
};

export function pintar(arriba) {
  if (!E.D) return;
  const { partes, q } = leerRuta();
  const [seccion, ...resto] = partes;
  let vista = null;
  try { vista = RUTAS[seccion] ? RUTAS[seccion](resto, q) : V.vInicio(); } catch (error) { console.error(error); vista = null; }
  if (!vista) vista = { titulo: "No encontrado", barra: "inicio", html: `<header class="cab"><h1 tabindex="-1">Esto ya no está</h1></header><div class="cuerpo"><p>Puede que lo hayas borrado, aquí o en tu otro móvil.</p><a class="boton" href="#/inicio">Ir al inicio</a></div>` };
  if (!vista.formulario) P.soltarFormulario();
  const y = window.scrollY;
  vistaActual = vista;
  document.body.className = vista.suave ? "fondo-suave" : "";
  document.title = vista.titulo === "Inicio" ? "JMPS ERP" : `${vista.titulo} · JMPS ERP`;
  if (arriba) raiz.innerHTML = marco(vista);
  else {
    const nueva = document.createElement("div");
    nueva.innerHTML = marco(vista);
    transformar(raiz, nueva);
  }
  if (arriba) { window.scrollTo(0, 0); const t = raiz.querySelector("h1"); if (t) t.focus({ preventScroll: true }); } else window.scrollTo(0, y);
  raiz.querySelectorAll('.desliza [aria-pressed="true"]').forEach((c) => { const caja = c.parentElement; caja.scrollLeft = c.offsetLeft - (caja.clientWidth - c.offsetWidth) / 2; });
  cargarFotos();
  if (seccion === "ajustes") completarAjustes();
  if (seccion === "movil" || seccion === "ajustes") completarAvisos();
}

window.addEventListener("hashchange", () => {
  if (!E.D) return;
  if (pila.length > 1 && pila[pila.length - 2] === location.hash) pila.pop(); else pila.push(location.hash);
  tocar();
  pintar(true);
});

function volver(destino) {
  P.soltarFormulario();
  if (pila.length > 1) history.back(); else ir(destino, true);
}

/*
  Cambia solo lo que es distinto y deja en su sitio los campos y botones que ya están.
  Así no se pierde el foco al pasar de una casilla a otra ni el toque en «Guardar».
*/
function transformar(viejo, nuevo) {
  const clave = (n) => {
    if (n.nodeType !== 1) return "#" + n.nodeType;
    const control = n.hasAttribute("name") ? n : n.querySelector("[name]");
    const nombre = control ? `${control.getAttribute("name")}${control.type === "radio" ? "=" + control.value : ""}` : "";
    return `${n.tagName}|${n.id || nombre || n.getAttribute("class") || ""}`;
  };
  const libres = [...viejo.childNodes].map((n) => [clave(n), n]);
  const parejas = [...nuevo.childNodes].map((n) => {
    const k = clave(n);
    const i = libres.findIndex(([x]) => x === k);
    return [i >= 0 ? libres.splice(i, 1)[0][1] : null, n];
  });
  libres.forEach(([, n]) => n.remove());
  let sitio = viejo.firstChild;
  parejas.forEach(([antes, despues]) => {
    if (!antes) { viejo.insertBefore(despues, sitio); return; }
    if (antes === sitio) sitio = sitio.nextSibling; else viejo.insertBefore(antes, sitio);
    if (antes.nodeType !== 1) { if (antes.data !== despues.data) antes.data = despues.data; return; }
    [...antes.attributes].forEach((a) => { if (!despues.hasAttribute(a.name) && !(a.name === "open" && antes.tagName === "DETAILS")) antes.removeAttribute(a.name); });
    [...despues.attributes].forEach((a) => { if (antes.getAttribute(a.name) !== a.value) antes.setAttribute(a.name, a.value); });
    if (antes.tagName === "TEXTAREA") { if (antes.value !== despues.value) antes.value = despues.value; return; }
    if (antes.tagName === "INPUT") {
      if (antes.type === "checkbox" || antes.type === "radio") antes.checked = despues.checked;
      else if (antes.type === "file") antes.value = "";
      else if (antes.value !== despues.value) antes.value = despues.value;
      return;
    }
    const elegido = antes.tagName === "SELECT" ? despues.value : null;
    transformar(antes, despues);
    if (elegido !== null) antes.value = elegido;
  });
}

/* Repinta conservando el formulario que se está escribiendo. */
const repintarFormulario = () => pintar();

/* ---------- Fotos: se descifran al mostrarlas y se olvidan al bloquear ---------- */

const direcciones = new Map();
async function direccionDe(id) {
  if (!direcciones.has(id)) {
    const promesa = N.obtenerArchivo(id).then((b) => URL.createObjectURL(new Blob([b], { type: E.D.archivos[id].mime })));
    direcciones.set(id, promesa);
    promesa.catch(() => direcciones.delete(id));
  }
  return direcciones.get(id);
}
function cargarFotos() {
  raiz.querySelectorAll("[data-foto]").forEach(async (caja) => {
    try {
      const url = await direccionDe(caja.dataset.foto);
      const img = new Image();
      img.alt = "";
      img.src = url;
      caja.replaceChildren(img);
    } catch (error) { caja.style.display = "grid"; caja.style.placeItems = "center"; caja.innerHTML = `<span class="nota" style="padding:20px;text-align:center">${esc(error.message)}</span>`; }
  });
}
function olvidarFotos() { direcciones.forEach((p) => p.then((u) => URL.revokeObjectURL(u)).catch(() => {})); direcciones.clear(); }

/* ---------- Contraseña ---------- */

const ESPERAS = [1, 5, 15, 60]; // minutos: tras 2 fallos, tras 4, tras 6 y a partir de 8.
let relojEspera = null;

const queda = (ms) => { const s = Math.ceil(ms / 1000); return s >= 60 ? `${Math.ceil(s / 60)} min` : `${s} s`; };

async function pantallaEntrar(mensaje = "") {
  clearInterval(relojEspera);
  const intentos = (await A.leer("intentos")) || { n: 0, hasta: 0, veces: [] };
  /* Si alguien atrasa el reloj del móvil, la espera sigue siendo como mucho la que tocaba. */
  const falta = Math.min(Math.max(0, intentos.hasta - Date.now()), 60 * 60000);
  document.body.className = "bloqueada";
  document.title = "JMPS ERP";
  raiz.innerHTML = V.vEntrar({ huella: Boolean(E.boveda.huella), mensaje: mensaje || (falta ? "Demasiados intentos. Espera un poco antes de probar otra vez." : ""), espera: falta > 0 });
  if (falta) {
    const pone = () => {
      const r = intentos.hasta - Date.now();
      const t = $("textoEntrar");
      if (!t) { clearInterval(relojEspera); return; }
      if (r <= 0) { clearInterval(relojEspera); pantallaEntrar(); return; }
      t.textContent = `Espera ${queda(Math.min(r, 3600000))}`;
    };
    pone();
    relojEspera = setInterval(pone, 1000);
  } else $("contrasena").focus();
}

async function entrar(contrasena) {
  const antes = (await A.leer("intentos")) || { n: 0, hasta: 0, veces: [] };
  if (antes.hasta > Date.now()) { pantallaEntrar(); return; }
  /* El intento se cuenta antes de comprobarlo: cerrar la app a mitad no lo borra. */
  const n = antes.n + 1;
  const espera = n % 2 === 0 ? ESPERAS[Math.min(n / 2, ESPERAS.length) - 1] : 0;
  const ahora = Date.now();
  await A.escribir("intentos", { n, hasta: espera ? ahora + espera * 60000 : 0, veces: [...antes.veces, ahora].slice(-50) });
  const clave = await C.abrirBoveda(E.boveda, contrasena);
  if (!clave) { await pantallaEntrar(espera ? `Contraseña incorrecta. Espera ${espera === 1 ? "1 minuto" : espera === 60 ? "1 hora" : `${espera} minutos`} antes de probar otra vez.` : "Contraseña incorrecta. Si fallas otra vez, tendrás que esperar."); return; }
  await A.escribir("intentos", { ...antes, n: 0, hasta: 0 });
  await abrir(clave);
}

/* Al entrar: carga los datos, avisa de intentos fallidos y se pone al día con OneDrive. */
async function abrir(clave) {
  await cargar(clave);
  const intentos = await A.leer("intentos");
  E.aviso = "";
  if (intentos && intentos.veces.length) {
    const u = new Date(intentos.veces[intentos.veces.length - 1]);
    const dia = L.claveDia(u) === hoy() ? "hoy" : `el ${L.fechaCorta(L.claveDia(u), "dia", hoy())}`;
    E.aviso = `Hubo ${L.plural(intentos.veces.length, "intento fallido", "intentos fallidos")} de entrar. ${intentos.veces.length > 1 ? "El último, " : "Fue "}${dia} a las ${String(u.getHours()).padStart(2, "0")}:${String(u.getMinutes()).padStart(2, "0")}.`;
    await A.quitar("intentos");
  }
  E.local = { ...E.local, ...((await A.leer("local")) || {}) };
  await N.cargarSesion().catch(() => {});
  const recibos = ponerAlDia();
  tocar();
  if (!location.hash.startsWith("#/")) history.replaceState(null, "", "#/inicio");
  pila = [location.hash];
  pintar(true);
  if (recibos) brindis(`He dado por ${recibos === 1 ? "pagado 1 recibo domiciliado" : `pagados ${recibos} recibos domiciliados`}. Revisa los importes.`);
  if (E.nube.estado === "lista") N.sincronizar().catch(() => {});
  AV.preparar().catch(() => {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

export async function bloquear(mensaje) {
  if (E.demo || !E.clave) return;
  await esperarGuardado();
  P.soltarFormulario();
  I.olvidarImportacion();
  olvidarFotos();
  N.olvidarSesion();
  E.D = null;
  E.clave = null;
  E.rev = null;
  E.aviso = "";
  $("ventanas").replaceChildren();
  $("brindis").innerHTML = "";
  clearTimeout(relojBloqueo);
  raiz.innerHTML = "";
  await pantallaEntrar(mensaje);
}

let relojBloqueo = null;
let ultimaVez = Date.now();
function tocar() {
  ultimaVez = Date.now();
  if (E.demo || !E.clave) return;
  clearTimeout(relojBloqueo);
  relojBloqueo = setTimeout(() => bloquear("Se ha bloqueado por no usarla."), E.local.bloqueo * 60000);
}
["pointerdown", "keydown", "input"].forEach((t) => document.addEventListener(t, tocar, { passive: true }));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !E.clave) return;
  if (Date.now() - ultimaVez > E.local.bloqueo * 60000) { bloquear("Se ha bloqueado por no usarla."); return; }
  tocar();
  if (["bien", "lista", "sinred", "error"].includes(E.nube.estado) && (!E.local.ultima || Date.now() - Date.parse(E.local.ultima) > 60000)) N.sincronizar().catch(() => {});
});
window.addEventListener("online", () => { if (E.clave) N.programar(500); });

/* ---------- Cambios que llegan de fuera de la pantalla ---------- */

E.alCambiar = (que) => {
  if (que === "errorGuardar") { brindis("No se ha podido guardar en este dispositivo. ¿Queda espacio libre?", true); return; }
  if (!E.D || !vistaActual) return;
  if (que === "datos") ponerAlDia();
  const abierta = document.querySelector("dialog[open]");
  const { partes } = leerRuta();
  if (vistaActual.formulario || abierta || document.activeElement === $("buscar") || partes[0] === "importar") return;
  if (que === "nube" && !["inicio", "ajustes", "movil"].includes(partes[0])) return;
  if (document.activeElement && ["SELECT", "INPUT"].includes(document.activeElement.tagName) && raiz.contains(document.activeElement)) return;
  pintar();
};
let relojAvisos = null;
E.alGuardar = () => { N.programar(); clearTimeout(relojAvisos); relojAvisos = setTimeout(() => AV.preparar().catch(() => {}), 1500); };

/* Al tocar una notificación con la app abierta. Si está bloqueada, va allí después de entrar. */
if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", (e) => { if (e.data && /^#\/[\w/%.@-]*$/.test(e.data.ruta || "")) location.hash = e.data.ruta; });

/* ---------- Descargas ---------- */

export function descargar(blob, nombre) {
  if (E.soloEjemplo) { brindis("En esta muestra no se pueden descargar archivos. En tu app, sí.", true); return; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

async function verArchivo(id) {
  const a = uno("archivos", id);
  if (!a) return;
  const d = document.createElement("dialog");
  d.className = "visor";
  d.innerHTML = `<div class="arriba"><b>${esc(a.titulo || a.nombre)}</b><button type="button" class="redondo" data-cerrar aria-label="Cerrar">${ic("cerrar")}</button></div><div id="visorDentro" class="papel">Abriendo…</div><div class="abajo" id="visorBotones"></div>`;
  $("ventanas").append(d);
  d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-cerrar]")) d.close(); });
  d.addEventListener("close", () => d.remove());
  d.showModal();
  try {
    const url = await direccionDe(id);
    if (!d.isConnected) return;
    const dentro = d.querySelector("#visorDentro");
    if (a.mime === "application/pdf") dentro.innerHTML = `${ic("documento", 56)}<span>${esc(a.nombre)}</span>`;
    else { const img = new Image(); img.alt = a.titulo || a.nombre; img.src = url; dentro.className = ""; dentro.replaceChildren(img); }
    const botones = d.querySelector("#visorBotones");
    const nombre = `${a.fecha} ${(a.titulo || a.nombre).replace(/[\\/:*?"<>|]/g, " ")}${a.mime === "application/pdf" ? ".pdf" : ".jpg"}`;
    const boton = (texto, clase, accion) => { const b = document.createElement("button"); b.type = "button"; b.className = `boton ${clase}`; b.textContent = texto; b.addEventListener("click", accion); botones.append(b); };
    if (a.mime === "application/pdf") { const e = document.createElement("a"); e.className = "boton"; e.href = url; e.target = "_blank"; e.rel = "noopener"; e.textContent = "Abrir"; botones.append(e); }
    boton("Guardar", "suave", async () => descargar(await (await fetch(url)).blob(), nombre));
    boton("Compartir", "suave", async () => {
      try {
        const f = new File([await (await fetch(url)).blob()], nombre, { type: a.mime });
        if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] }); else brindis("Este dispositivo no permite compartir archivos. Usa Guardar.");
      } catch (error) { if (error.name !== "AbortError") fallo(error); }
    });
    if (a.web) { const e = document.createElement("a"); e.className = "boton suave"; e.href = a.web; e.target = "_blank"; e.rel = "noopener noreferrer"; e.textContent = "Ver en OneDrive"; botones.append(e); }
    boton("Borrar", "suave", async () => {
      d.close();
      if (await confirmar("¿Borrar este archivo?", "Se borrará también de tu OneDrive.")) { borrar("archivos", id); brindis("Archivo borrado."); if (P.F) repintarFormulario(); else pintar(); }
    });
  } catch (error) { const x = d.querySelector("#visorDentro"); if (x) x.textContent = error.message; }
}

/* ---------- Informe y permisos de Microsoft ---------- */

/* true si el correo está bien escrito. */
function hayCorreo(o) {
  if (R.correoValido(o.correo)) return true;
  const c = $("informeCorreo");
  c.focus();
  c.closest(".campo").classList.add("mal");
  brindis("Falta el correo, o no está bien escrito.", true);
  return false;
}
const elInforme = () => { const { partes, q } = leerRuta(); return R.preparar(partes[1], q); };

/* true si ya hay permiso. Si no, lo explica y lleva a Microsoft: al volver se sigue en la misma pantalla. */
async function permisoPara(cual, titulo, texto) {
  if (!N.configurada()) { await ventana({ titulo, texto: `Falta el Client ID de Microsoft en config.js. Los pasos están en el archivo LEEME.${cual === "correo" ? " Mientras, puedes usar «Compartir PDF»." : ""}`, si: "Entendido", no: "" }); return false; }
  if (N.tienePermiso(cual) && E.nube.estado !== "reconectar") return true;
  if (await ventana({ titulo, texto: N.tienePermiso(cual) ? "Microsoft pide volver a entrar en tu cuenta. Al terminar, vuelves aquí." : `${texto} Al terminar, vuelves aquí.`, si: "Continuar" })) await N.conectar({ permiso: cual, ruta: location.hash });
  return false;
}
/* La sesión de Microsoft caduca cada día: si pasa justo ahora, se vuelve a conectar. */
async function conSesion(cual, hacer) {
  try { return await hacer(); } catch (error) {
    if (error.codigo !== "reconectar") throw error;
    await permisoPara(cual, "Volver a conectar", "");
    throw new Error("No se ha enviado: antes hay que volver a conectar la cuenta.");
  }
}
async function activarCalendario() {
  poner("ajustes", { id: "ajustes", calendario: { ...(L.ajustesDe(E.D).calendario || {}), activo: true } });
  E.local.calendario = "";
  E.nube.calendario = "poniendo";
  pintar();
  await N.sincronizar();
  if (E.nube.calendario === "bien") brindis("Calendario «JMPS ERP» creado en tu Outlook.");
  pintar();
}
async function completarAvisos() {
  const antes = `${extra.avisos}${extra.avisosCerrada}`;
  extra.avisos = AV.activos();
  extra.avisosCerrada = extra.avisos && await AV.cerrada();
  if (antes !== `${extra.avisos}${extra.avisosCerrada}` && E.D && ["ajustes", "movil"].includes(leerRuta().partes[0])) pintar();
}

/* ---------- Acciones de los botones ---------- */

const borrado = async (titulo, texto, hacer) => {
  if (!(await confirmar(titulo, texto))) return;
  const ruta = hacer();
  P.soltarFormulario();
  brindis("Borrado.");
  ir(ruta, true);
};

const ACCIONES = {
  bloquear: () => bloquear(),
  volver: (b) => volver(b.getAttribute("href")),
  /* Cambiar de año no mueve la pantalla de sitio. */
  reemplazar: (b) => { history.replaceState(null, "", b.getAttribute("href")); pila[Math.max(0, pila.length - 1)] = b.getAttribute("href"); pintar(); },
  "cerrar-aviso": () => { E.aviso = ""; pintar(); },
  "ver-archivo": (b) => verArchivo(b.dataset.id),
  "quitar-adjunto": (b) => { P.recoger(); P.F.archivos.splice(Number(b.dataset.i), 1); repintarFormulario(); },
  "quitar-foto": () => { P.recoger(); P.elegirFoto(null); P.F.v.foto = ""; repintarFormulario(); },
  "anadir-persona": () => { P.anadirPersona(); pintar(); const c = raiz.querySelectorAll('[name^="p-"]'); c[c.length - 1].focus(); },
  "quitar-persona": (b) => { const m = P.quitarPersona(b.dataset.id); if (m) brindis(m, true); else pintar(); },

  "borrar-pago": (b) => borrado("¿Borrar este pago?", "Si era el último, el vencimiento volverá a estar pendiente.", () => P.borrarPago(b.dataset.id)),
  "borrar-concepto": (b) => borrado("¿Borrarlo?", "Dejará de avisarte. Los pagos que ya hiciste se quedan en el historial.", () => P.borrarConcepto(b.dataset.id)),
  "borrar-bien": (b) => borrado(`¿Borrar ${esc(uno("bienes", b.dataset.id).nombre)}?`, "Se borran también todos sus pagos, avisos y archivos, aquí y en OneDrive. Si lo has vendido, mejor márcalo como vendido.", () => P.borrarBien(b.dataset.id)),
  "borrar-proyecto": (b) => borrado("¿Borrar este proyecto?", "Se borran sus gastos y archivos. Los grupos de SplitGastos se quedan, sin vincular.", () => P.borrarProyecto(b.dataset.id)),
  "borrar-gasto": (b) => borrado("¿Borrar este gasto?", "", () => P.borrarGasto(b.dataset.id)),
  "borrar-grupo": (b) => borrado("¿Borrar este grupo?", "Se borran todos sus gastos y las cuentas saldadas.", () => P.borrarGrupo(b.dataset.id)),
  "borrar-gasto-grupo": (b) => borrado("¿Borrar este gasto?", "Cambiarán los saldos del grupo.", () => { const g = uno("gastosGrupo", b.dataset.id).grupoId; borrar("gastosGrupo", b.dataset.id); return enlace("grupo", g); }),
  "terminar-concepto": (b) => { const c = uno("conceptos", b.dataset.id); poner("conceptos", { id: c.id, fin: !c.fin }); P.soltarFormulario(); brindis(c.fin ? "Vuelve a avisarte." : "Ya no te avisará."); ir(enlace("concepto", c.id), true); },

  calendario: (b) => {
    const r = L.calendario(E.D, hoy(), b.dataset.id);
    if (!r.n) { brindis("No hay fechas próximas que llevar al calendario."); return; }
    descargar(new Blob([r.texto], { type: "text/calendar" }), "avisos-jmps-erp.ics");
    brindis(`${L.plural(r.n, "aviso preparado", "avisos preparados")}. Abre el archivo para añadirlos a tu calendario.`);
  },

  liquidar: async (b) => {
    const g = uno("grupos", b.dataset.id);
    const importe = Number(b.dataset.importe);
    if (!(await ventana({ titulo: "¿Ya está pagado?", texto: `${esc(V.persona(g, b.dataset.de))} → ${esc(V.persona(g, b.dataset.a))}: <b>${esc(L.euros(importe))}</b>`, si: "Sí, pagado" }))) return;
    poner("liquidaciones", { id: nuevoId(), grupoId: g.id, de: b.dataset.de, a: b.dataset.a, importe, fecha: hoy() });
    brindis("Cuenta saldada.");
    pintar();
  },
  "compartir-grupo": async (b) => {
    const texto = V.resumenTexto(b.dataset.id);
    try {
      if (navigator.share) await navigator.share({ text: texto });
      else { await navigator.clipboard.writeText(texto); brindis("Resumen copiado. Pégalo donde quieras."); }
    } catch (error) { if (error.name !== "AbortError") fallo(error); }
  },
  vincular: async (b) => {
    const grupos = lista("grupos");
    if (!grupos.length) { if (await ventana({ titulo: "Todavía no tienes grupos", texto: "Crea uno en SplitGastos y elige este proyecto.", si: "Crear grupo" })) ir("#/editar-grupo/nuevo"); return; }
    const r = await ventana({ titulo: "Vincular un grupo", texto: "A este proyecto solo pasará tu parte.", campos: `<div>${grupos.map((g) => `<label class="opcion"><span class="crece"><b>${esc(g.nombre)}</b><span>${g.proyectoId && g.proyectoId !== b.dataset.id && uno("proyectos", g.proyectoId) ? `Ahora en ${esc(uno("proyectos", g.proyectoId).nombre)}` : ""}</span></span><input type="checkbox" name="${esc(g.id)}" ${g.proyectoId === b.dataset.id ? "checked" : ""}></label>`).join("")}</div>`, si: "Guardar" });
    if (!r) return;
    grupos.forEach((g) => { const quiere = Boolean(r[g.id]); if (quiere !== (g.proyectoId === b.dataset.id)) poner("grupos", { id: g.id, proyectoId: quiere ? b.dataset.id : null }); });
    pintar();
  },
  "vincular-proyecto": async (b) => {
    const proyectos = lista("proyectos");
    if (!proyectos.length) { if (await ventana({ titulo: "Todavía no tienes proyectos", texto: "Crea uno y podrás vincularle este grupo.", si: "Crear proyecto" })) ir("#/editar-proyecto/nuevo"); return; }
    const r = await ventana({ titulo: "Vincular con un proyecto", campos: `<label class="campo"><span>Proyecto</span><select name="p">${proyectos.map((p) => `<option value="${esc(p.id)}">${esc(p.nombre)}</option>`).join("")}</select></label>`, si: "Vincular" });
    if (r) { poner("grupos", { id: b.dataset.id, proyectoId: r.p }); pintar(); }
  },

  /* Informe */
  "informe-callar": (b) => { R.cambiar({ callar: Number(b.dataset.anio) }); pintar(); },
  "informe-guardar": () => { const x = elInforme(); descargar(new Blob([R.informePDF(x)], { type: "application/pdf" }), R.nombrePDF(x)); if (!E.soloEjemplo) brindis("PDF guardado en tus descargas."); },
  "informe-compartir": async () => {
    const x = elInforme();
    const f = new File([R.informePDF(x)], R.nombrePDF(x), { type: "application/pdf" });
    if (!(navigator.canShare && navigator.canShare({ files: [f] }))) { brindis("Este dispositivo no permite compartir archivos. Usa Guardar PDF y adjúntalo.", true); return; }
    if (E.demo) { brindis("En el ejemplo no se envía nada. En tu app, sí.", true); return; }
    try { await navigator.share({ files: [f], title: R.asunto(x) }); } catch (error) { if (error.name !== "AbortError") throw error; return; }
    R.apuntar(x);
    pintar();
  },
  /* Lo escribe en tu programa de correo, que es el que lo envía: no pasa por Microsoft Graph. */
  "informe-correo": () => {
    const x = elInforme();
    if (!hayCorreo(x.o)) return;
    if (E.demo) { brindis("En el ejemplo no se envía nada. En tu app, sí.", true); return; }
    descargar(new Blob([R.informePDF(x)], { type: "application/pdf" }), R.nombrePDF(x));
    const a = document.createElement("a");
    a.href = R.enlaceCorreo(x);
    a.click();
    R.apuntar(x);
    pintar();
    brindis("PDF guardado en descargas. Adjúntalo al correo antes de enviarlo.");
  },
  "informe-enviar": async () => {
    const x = elInforme();
    const o = x.o;
    if (!hayCorreo(o)) return;
    if (E.demo) { brindis("En el ejemplo no se envía nada. Así quedaría.", true); return; }
    if (!(await permisoPara("correo", "Enviar el correo", "Microsoft te preguntará una vez si JMPS ERP puede enviar correos desde tu cuenta. Solo lo hace cuando tú pulsas Enviar."))) return;
    const yo = E.nube.cuenta;
    const r = await ventana({ titulo: "¿Enviar el informe?", texto: `Para: <b>${esc(o.nombre ? `${o.nombre}, ` : "")}${esc(o.correo)}</b><br>Fechas: ${esc(x.r.periodo.texto)}<br>Total: <b>${esc(L.euros(x.r.total))}</b><br>Te llegará una copia con el PDF.`, campos: `<label class="opcion"><span class="crece"><b>Solo una prueba</b><span>Me lo mando a mí, y a nadie más</span></span><input type="checkbox" name="prueba"></label>`, si: "Enviar" });
    if (!r) return;
    const prueba = Boolean(r.prueba);
    brindis("Enviando…");
    await conSesion("correo", () => N.enviarCorreo({ a: prueba ? { correo: yo } : { correo: o.correo, nombre: o.nombre }, copia: prueba || yo.toLowerCase() === o.correo.toLowerCase() ? "" : yo, asunto: R.asunto(x), html: R.correoHTML(x), archivo: { nombre: R.nombrePDF(x), bytes: R.informePDF(x) } }));
    R.apuntar(x, { prueba });
    brindis(prueba ? "Prueba enviada. Mira si te llega." : "Enviado. Mira si te llega tu copia: si no, el suyo tampoco.");
    pintar();
  },

  /* Avisos en el móvil */
  "avisos-poner": async () => { if (E.demo) { brindis("En el ejemplo no hay avisos. En tu app, sí.", true); return; } await AV.activar(); await completarAvisos(); pintar(); },
  "avisos-probar": () => AV.mostrar("Prueba de JMPS ERP", "Si lees esto, los avisos funcionan."),
  "avisos-quitar": async () => { await AV.quitar(); await completarAvisos(); pintar(); brindis("Avisos quitados de este dispositivo."); },
  outlook: async () => {
    if (E.demo) { brindis("En el ejemplo no se crea ningún calendario. En tu app, sí.", true); return; }
    if (!(await permisoPara("calendario", "Crear el calendario", "Microsoft te preguntará una vez si JMPS ERP puede usar tus calendarios. La app solo toca el suyo, «JMPS ERP»."))) return;
    await activarCalendario();
  },
  "outlook-quitar": async () => {
    if (!(await confirmar("¿Quitar el calendario?", "Se borra el calendario «JMPS ERP» de tu Outlook. Tus datos y el resto de tus calendarios no cambian.", "Quitar"))) return;
    await N.quitarCalendario();
    brindis("Calendario quitado.");
    pintar();
  },

  /* OneDrive */
  conectar: () => N.conectar(),
  sincronizar: async () => { await N.sincronizar(); if (E.nube.estado === "bien") brindis("Al día con OneDrive."); },
  desconectar: async () => { if (await confirmar("¿Desconectar OneDrive?", "Tus datos se quedan en este dispositivo y en tu OneDrive, pero dejarán de actualizarse entre ellos.", "Desconectar")) { await N.desconectar(); pintar(); } },

  /* Seguridad */
  "cambiar-contrasena": async () => {
    const r = await ventana({ titulo: "Cambiar la contraseña", campos: campoClave("La de ahora", "actual") + campoClave("La nueva, 6 caracteres o más", "nueva", true) + campoClave("Repite la nueva", "repetida", true), si: "Cambiar" });
    if (!r) return;
    if (r.nueva !== r.repetida) throw new Error("Las dos contraseñas nuevas no coinciden.");
    const b = await C.cambiarContrasena(E.boveda, r.actual, r.nueva);
    if (!b) throw new Error("La contraseña de ahora no es correcta.");
    await A.escribir("boveda", b);
    E.boveda = b;
    brindis("Contraseña cambiada.");
  },
  "poner-huella": async () => {
    const r = await ventana({ titulo: "Entrar con huella o cara", texto: "Escribe tu contraseña y después confirma con el móvil. La contraseña seguirá funcionando.", campos: campoClave("Contraseña", "actual"), si: "Continuar" });
    if (!r) return;
    let res;
    try { res = await C.activarHuella(E.boveda, r.actual); } catch (error) { throw new Error(error.name === "NotAllowedError" ? "No se ha confirmado la huella." : "Este dispositivo no permite usar la huella aquí."); }
    if (res.error === "contrasena") throw new Error("La contraseña no es correcta.");
    if (res.error) throw new Error("Este móvil o navegador no permite proteger los datos con la huella. Sigue usando la contraseña.");
    await A.escribir("boveda", res.boveda);
    E.boveda = res.boveda;
    brindis("Listo. La próxima vez podrás entrar con la huella.");
    pintar();
  },
  "quitar-huella": async () => { const { huella, ...b } = E.boveda; await A.escribir("boveda", b); E.boveda = b; brindis("Huella desactivada."); pintar(); },
  "entrar-huella": async () => {
    let clave = null;
    try { clave = await C.abrirConHuella(E.boveda); } catch (error) { if (error.name === "NotAllowedError") return; }
    if (!clave) { pantallaEntrar("La huella no ha funcionado. Usa la contraseña."); return; }
    await abrir(clave);
  },
  olvidada: async () => {
    const r = await ventana({ titulo: "Sin la contraseña no se pueden leer", texto: "Los datos de este dispositivo están cifrados y nadie puede recuperarlos sin ella. Si tenías OneDrive conectado, puedes borrar este dispositivo, crear otra contraseña y volver a conectarlo: recuperarás lo que ya se había subido.", campos: '<label class="campo"><span>Escribe BORRAR para empezar de cero</span><input name="t" autocomplete="off" autocapitalize="characters"></label>', si: "Borrar este dispositivo", peligro: true });
    if (!r) return;
    if (r.t.trim().toUpperCase() !== "BORRAR") { brindis("No se ha borrado nada."); return; }
    await A.borrarTodo();
    location.reload();
  },

  /* Copias */
  excel: () => descargar(exportarExcel(), `JMPS ERP ${hoy()}.xlsx`),
  copia: async () => {
    const r = await ventana({ titulo: "Guardar una copia", texto: "Incluye todos los datos, pero no las fotos ni los PDF: esos están en OneDrive. Pon una contraseña para la copia; la necesitarás para restaurarla.", campos: campoClave("Contraseña de la copia", "nueva", true) + campoClave("Repítela", "repetida", true), si: "Guardar" });
    if (!r) return;
    if (r.nueva !== r.repetida) throw new Error("Las dos contraseñas no coinciden.");
    descargar(new Blob([await C.crearCopia(E.D, r.nueva)], { type: "application/json" }), `copia-jmps-erp-${hoy()}.json`);
    brindis("Copia guardada en tus descargas.");
  },
  restaurar: async () => {
    const d = document.createElement("input");
    d.type = "file";
    d.accept = ".json,application/json";
    d.addEventListener("change", async () => {
      try {
        const archivo = d.files[0];
        if (!archivo) return;
        const texto = await archivo.text();
        const r = await ventana({ titulo: "Restaurar la copia", texto: "Se une a lo que ya tienes: en cada ficha se queda la versión más reciente.", campos: campoClave("Contraseña de la copia", "actual"), si: "Restaurar" });
        if (!r) return;
        const datos = await C.abrirCopia(texto, r.actual);
        if (!L.datosValidos(datos)) throw new Error("La copia está dañada.");
        E.D = L.fusionar(E.D, datos);
        marcar();
        brindis("Copia restaurada.");
        pintar();
      } catch (error) { fallo(error); }
    });
    d.click();
  },
  limpiar: async () => {
    const ids = (await A.listaFicheros()).filter((id) => { const a = E.D.archivos[id]; return !a || a.del || (a.subido && !a.foto); });
    if (!ids.length) { brindis("No hay nada que liberar. Lo que aún no está en OneDrive no se toca."); return; }
    if (!(await confirmar("¿Liberar espacio?", `Se quitan de este dispositivo ${L.plural(ids.length, "archivo que ya está", "archivos que ya están")} en OneDrive. Se vuelven a bajar cuando los abras.`, "Liberar"))) return;
    for (const id of ids) await A.quitarFichero(id);
    olvidarFotos();
    brindis("Espacio liberado.");
    pintar();
  },
  "ir-importar": () => ir("#/importar"),
  importar: () => { const r = I.importar(); brindis(`${L.plural(r.nuevos, "pago importado", "pagos importados")}${r.repetidos ? `. ${r.repetidos} ya estaban` : ""}.`); ponerAlDia(); ir("#/inicio"); },
  "importar-otro": () => { I.olvidarImportacion(); pintar(true); },
  "borrar-dispositivo": async () => {
    const r = await ventana({ titulo: "Borrar todo de este dispositivo", texto: `Tus datos de OneDrive no se tocan.${E.local.pendiente ? " <b>Ojo: tienes cambios que todavía no se han subido.</b>" : ""}`, campos: '<label class="campo"><span>Escribe BORRAR</span><input name="t" autocomplete="off" autocapitalize="characters"></label>', si: "Borrar", peligro: true });
    if (!r) return;
    if (r.t.trim().toUpperCase() !== "BORRAR") { brindis("No se ha borrado nada."); return; }
    await A.borrarTodo();
    location.replace(N.direccion());
  },

  /* Ejemplo */
  demo: () => empezarDemo(),
  "salir-demo": () => location.replace(N.direccion())
};

document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-accion]");
  if (!b || !ACCIONES[b.dataset.accion]) return;
  e.preventDefault();
  if (b.dataset.ocupado) return;
  b.dataset.ocupado = "1";
  try { await ACCIONES[b.dataset.accion](b); } catch (error) { fallo(error); } finally { delete b.dataset.ocupado; }
});

/* ---------- Lo que se escribe ---------- */

const CAMBIOS = {
  "informe-elegir": (c) => { R.elegir(c.dataset.clave, c.checked); pintar(); },
  "informe-opcion": (c) => { R.cambiar({ [c.dataset.campo]: c.checked }); pintar(); },
  "informe-texto": (c) => { R.cambiar({ [c.dataset.campo]: c.value.trim() }); c.closest(".campo").classList.remove("mal"); pintar(); },
  "informe-fechas": () => { const d = $("informeDesde").value; const h = $("informeHasta").value; if (L.esFecha(d) && L.esFecha(h)) { const ruta = `#/informe/fechas?d=${d}&h=${h}`; history.replaceState(null, "", ruta); pila[Math.max(0, pila.length - 1)] = ruta; pintar(); } },
  refrescar: (c) => { P.refrescar(c.name); repintarFormulario(); },
  proxima: () => { P.tocarProxima(); repintarFormulario(); },
  salda: () => { P.tocarSalda(); repintarFormulario(); },
  adjuntar: (c) => { P.recoger(); P.F.archivos.push(...c.files); repintarFormulario(); },
  foto: (c) => { if (!c.files[0]) return; P.recoger(); P.elegirFoto(c.files[0]); repintarFormulario(); },
  bloqueo: (c) => { E.local.bloqueo = Number(c.value); guardarLocal(); tocar(); brindis("Guardado."); },
  aviso: (c) => {
    const n = Math.round(Number(c.value));
    if (c.value === "" || !(n >= 0 && n <= 365)) { brindis("Pon un número de días entre 0 y 365.", true); return; }
    poner("ajustes", { id: "ajustes", avisos: { ...L.ajustesDe(E.D).avisos, [c.dataset.tipo]: n } });
    brindis("Guardado.");
  },
  excel: async (c) => { if (!c.files[0]) return; brindis("Leyendo el Excel…"); await I.abrirExcel(c.files[0]); $("brindis").innerHTML = ""; pintar(true); },
  "importar-si": (c) => { I.cambiarFila(Number(c.dataset.i), "si", c.checked); pintar(); },
  "importar-destino": (c) => I.cambiarFila(Number(c.dataset.i), "destino", c.value),
  "importar-tipo": (c) => I.cambiarFila(Number(c.dataset.i), "tipo", c.value)
};
document.addEventListener("change", async (e) => {
  const c = e.target.closest("[data-entrada]");
  if (!c || !CAMBIOS[c.dataset.entrada]) return;
  try { await CAMBIOS[c.dataset.entrada](c); } catch (error) { fallo(error); }
});
document.addEventListener("input", (e) => { if (e.target.id === "buscar") $("resultados").innerHTML = V.listaArchivos(e.target.value); });

document.addEventListener("submit", async (e) => {
  const f = e.target;
  const cual = f.dataset.formulario;
  if (!cual) return;
  e.preventDefault();
  const boton = f.querySelector("button:not([type])");
  if (boton && boton.disabled) return;
  if (boton) boton.disabled = true;
  try {
    if (cual === "entrar") { if (boton) $("textoEntrar").textContent = "Abriendo…"; await entrar(f.contrasena.value); return; }
    if (cual === "crear") { await crear(f); return; }
    P.recoger();
    const r = await P.GUARDAR[cual]();
    P.soltarFormulario();
    brindis(r.mensaje, r.malo);
    if (pila.length > 1 && (r.atras || pila[pila.length - 2] === r.ruta)) history.back(); else ir(r.ruta, true);
  } catch (error) {
    if (error.campo !== undefined) {
      const m = $("errorFormulario");
      m.textContent = error.message;
      m.hidden = false;
      const c = f.elements[error.campo];
      if (c && c.focus) { c.focus(); c.closest(".campo") && c.closest(".campo").classList.add("mal"); }
      brindis(error.message, true);
    } else fallo(error);
  } finally { if (boton && boton.isConnected) boton.disabled = false; }
});

async function crear(f) {
  const error = $("errorCrear");
  const [a, b] = [f.nueva.value, f.repetida.value];
  const m = a.length < 6 ? "Pon al menos 6 caracteres." : a !== b ? "Las dos contraseñas no coinciden." : /^(\d)\1+$|^123456|^012345/.test(a) ? "Esa es de las primeras que probaría cualquiera. Elige otra." : "";
  if (m) { error.textContent = m; error.hidden = false; return; }
  const { boveda, clave } = await C.crearBoveda(a);
  await A.escribir("boveda", boveda);
  E.boveda = boveda;
  await abrir(clave);
}

async function completarAjustes() {
  if (E.demo) return;
  const antes = `${extra.huella}${extra.peso}`;
  extra.huella = await C.hayHuella();
  const bytes = await A.pesoFicheros().catch(() => 0);
  extra.peso = bytes < 100000 ? "casi nada" : `${(bytes / 1e6).toLocaleString("es-ES", { maximumFractionDigits: 1 })} MB`;
  if (antes !== `${extra.huella}${extra.peso}` && E.D && leerRuta().partes[0] === "ajustes") pintar();
}

/* ---------- Arranque ---------- */

function empezarDemo() {
  E.demo = true;
  E.D = datosEjemplo(hoy());
  E.nube.estado = "desconectada";
  history.replaceState(null, "", "#/inicio");
  pila = ["#/inicio"];
  pintar(true);
}

async function empezar() {
  /* Metida dentro de otra página no arranca: así nadie puede poner la app debajo de una trampa. */
  if (window !== window.top && !document.querySelector('meta[name="solo-ejemplo"]')) return;
  if ("serviceWorker" in navigator && location.protocol.startsWith("http") && !document.querySelector('meta[name="solo-ejemplo"]')) navigator.serviceWorker.register("./sw.js").catch(() => {});
  if (document.querySelector('meta[name="solo-ejemplo"]')) { E.soloEjemplo = true; empezarDemo(); return; }
  if (!window.crypto || !crypto.subtle || !window.indexedDB) { raiz.innerHTML = `<main class="entrada"><div class="entrada-dentro"><div class="logo">${matrioska(130)}</div><p class="aviso">Este navegador no puede proteger tus datos. Abre la app en Chrome, Edge o Safari actualizados y con una dirección https.</p></div></main>`; return; }
  let vuelta = null;
  try {
    vuelta = await N.recogerVuelta();
    E.boveda = await A.leer("boveda");
  } catch (error) {
    raiz.innerHTML = `<main class="entrada"><div class="entrada-dentro"><div class="logo">${matrioska(130)}</div><p class="aviso">No se puede guardar nada en este navegador. Si estás en modo incógnito, ábrela en una ventana normal.</p></div></main>`;
    return;
  }
  if (!E.boveda) { document.body.className = "bloqueada"; raiz.innerHTML = V.vCrear(); return; }
  if (vuelta && vuelta.clave) {
    await abrir(vuelta.clave);
    try { await N.terminarConexion(vuelta); await N.cargarSesion(); pintar(); if (vuelta.permiso === "calendario" && N.tienePermiso("calendario")) await activarCalendario(); else await N.sincronizar(); brindis(vuelta.permiso === "correo" ? "Listo. Ya puedes enviar el informe." : vuelta.permiso === "calendario" ? "Calendario «JMPS ERP» creado en tu Outlook." : "OneDrive conectado."); } catch (error) { await N.cargarSesion().catch(() => {}); fallo(error); pintar(); }
    return;
  }
  await pantallaEntrar(vuelta ? "La conexión con OneDrive ha tardado demasiado. Entra y vuelve a intentarlo." : "");
}

empezar();
