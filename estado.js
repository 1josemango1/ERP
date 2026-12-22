/* ============================================================
   Estado de la app: los datos en memoria y cómo se guardan (siempre cifrados).
   ============================================================ */

import * as L from "./logica.js";
import * as C from "./cripto.js";
import * as A from "./almacen.js";

export const E = {
  D: null,            // los datos, solo mientras la app está desbloqueada
  clave: null,        // la clave de cifrado, solo en memoria
  boveda: null,
  demo: false,        // datos de ejemplo: no se guardan ni se envían
  rev: null,
  local: { bloqueo: 5, pendiente: false, ultima: null },
  nube: { estado: "desconectada", mensaje: "", cuenta: "" },
  alCambiar: () => {},
  alGuardar: () => {}
};

export const ahora = () => new Date().toISOString();
export const nuevoId = () => crypto.randomUUID();
export const hoy = () => L.claveDia();

export const lista = (coleccion, filtro) => Object.values(E.D[coleccion]).filter((x) => x && !x.del && (!filtro || filtro(x)));
export const uno = (coleccion, id) => { const x = E.D[coleccion][id]; return x && !x.del ? x : null; };

/* Primera vez: dos casas con nombre genérico y la ficha personal. Los nombres reales los pones tú en la app. */
export function datosIniciales() {
  const d = L.datosVacios();
  const m = "2000-01-01T00:00:00.000Z";
  d.bienes["casa-1"] = { id: "casa-1", modulo: "casa", nombre: "Casa ciudad", dibujo: "edificio", orden: 1, m };
  d.bienes["casa-2"] = { id: "casa-2", modulo: "casa", nombre: "Casa pueblo", dibujo: "casa", orden: 2, m };
  d.bienes.personal = { id: "personal", modulo: "personal", nombre: "Personal", dibujo: "documento", orden: 1, m };
  return d;
}

export function sello(anterior) {
  const t = ahora();
  return anterior && anterior.m >= t ? new Date(Date.parse(anterior.m) + 1).toISOString() : t;
}

/* Guarda una ficha (nueva o cambios sobre la que había). */
export function poner(coleccion, ficha, opciones = {}) {
  const antes = E.D[coleccion][ficha.id];
  const completa = { ...(antes && !antes.del ? antes : {}), ...ficha, m: ficha.m && opciones.conservarFecha ? ficha.m : sello(antes) };
  delete completa.del;
  E.D[coleccion][ficha.id] = completa;
  if (!opciones.callado) marcar();
  return completa;
}

/* Al borrar no queda rastro del contenido: solo la señal para que se borre también en el otro móvil. */
export function borrar(coleccion, id, opciones = {}) {
  const antes = E.D[coleccion][id];
  if (!antes) return;
  const resto = coleccion === "archivos" ? { itemId: antes.itemId || null, ruta: antes.ruta || null } : {};
  E.D[coleccion][id] = { id, del: true, ...resto, m: sello(antes) };
  if (coleccion === "archivos" && !E.demo) A.quitarFichero(id).catch(() => {});
  if (!opciones.callado) marcar();
}

export function borrarCon(coleccion, id, dependientes) {
  dependientes.forEach(([c, filtro]) => lista(c, filtro).forEach((x) => borrar(c, x.id, { callado: true })));
  borrar(coleccion, id);
}

export const archivosDe = (ref, refId) => lista("archivos", (a) => a.ref === ref && a.refId === refId);

export function marcar() {
  E.local.pendiente = true;
  guardarLocal();
  persistir().catch((error) => { console.error(error); E.alCambiar("errorGuardar"); });
  E.alGuardar();
}

export function guardarLocal() {
  if (!E.demo) A.escribir("local", { ...E.local }).catch(() => {});
}

/* Los guardados van en fila. Si otra pestaña ha guardado algo, se une antes de escribir encima. */
let fila = Promise.resolve();

export function persistir() {
  if (E.demo || !E.clave) return Promise.resolve();
  const clave = E.clave;
  const tarea = async () => {
    const guardado = await A.leer("datos");
    if (guardado && guardado.rev !== E.rev && E.D) E.D = L.fusionar(E.D, await C.descifrarJSON(clave, guardado));
    if (!E.D || E.clave !== clave) return;
    const rev = nuevoId();
    const caja = await C.cifrarJSON(clave, E.D);
    await A.escribir("datos", { ...caja, rev });
    E.rev = rev;
  };
  fila = fila.then(tarea, tarea);
  return fila;
}

export const esperarGuardado = () => fila.catch(() => {});

export async function cargar(clave) {
  const guardado = await A.leer("datos");
  E.clave = clave;
  E.D = guardado ? L.fusionar(await C.descifrarJSON(clave, guardado), null) : datosIniciales();
  E.rev = guardado ? guardado.rev : null;
  if (!guardado) await persistir();
}

/* Da por pagados los recibos domiciliados cuyo día ya ha pasado. */
export function ponerAlDia() {
  const cambios = L.procesarDomiciliados(E.D, hoy());
  cambios.forEach(([c, ficha]) => { E.D[c][ficha.id] = ficha; });
  if (cambios.length) marcar();
  return cambios.filter(([c]) => c === "pagos").length;
}

/* ---------- Fotos y documentos ---------- */

export const PESO_MAXIMO = 25 * 1000 * 1000;

/* Reduce la foto y, al volver a dibujarla, elimina la ubicación y demás datos ocultos. */
export async function prepararImagen(archivo, lado) {
  const mapa = await createImageBitmap(archivo, { imageOrientation: "from-image" });
  const escala = Math.min(1, lado / Math.max(mapa.width, mapa.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.max(1, Math.round(mapa.width * escala));
  lienzo.height = Math.max(1, Math.round(mapa.height * escala));
  const pincel = lienzo.getContext("2d");
  pincel.fillStyle = "#ffffff";
  pincel.fillRect(0, 0, lienzo.width, lienzo.height);
  pincel.drawImage(mapa, 0, 0, lienzo.width, lienzo.height);
  if (mapa.close) mapa.close();
  const blob = await new Promise((r) => lienzo.toBlob(r, "image/jpeg", 0.84));
  if (!blob) throw new Error("No se ha podido leer la foto.");
  return blob;
}

const memoriaDemo = new Map();

/* En el ejemplo no hay archivos de verdad: se dibuja un papel. */
async function papelDeEjemplo(id) {
  const lienzo = document.createElement("canvas");
  lienzo.width = 700;
  lienzo.height = 900;
  const p = lienzo.getContext("2d");
  p.fillStyle = "#fff";
  p.fillRect(0, 0, 700, 900);
  p.fillStyle = "#1d3fe0";
  p.fillRect(0, 0, 700, 130);
  p.fillStyle = "#fff";
  p.font = "bold 40px sans-serif";
  p.fillText("Documento de ejemplo", 50, 82);
  p.fillStyle = "#10152b";
  p.font = "30px sans-serif";
  p.fillText(E.D.archivos[id].titulo, 50, 210);
  p.fillStyle = "#dfe6ff";
  for (let y = 270; y < 800; y += 48) p.fillRect(50, y, y % 5 ? 600 : 420, 16);
  const blob = await new Promise((r) => lienzo.toBlob(r, "image/jpeg", 0.8));
  return new Uint8Array(await blob.arrayBuffer());
}

export async function guardarArchivo(archivo, datos) {
  const esImagen = /^image\//.test(archivo.type) && archivo.type !== "image/svg+xml";
  if (!esImagen && archivo.type !== "application/pdf") throw new Error("Solo se pueden guardar fotos y archivos PDF.");
  if (archivo.size > PESO_MAXIMO) throw new Error("El archivo pasa de 25 MB. Prueba con uno más pequeño.");
  let blob = archivo;
  if (esImagen) {
    try { blob = await prepararImagen(archivo, datos.foto ? 1280 : 2200); } catch (error) { throw new Error("No se ha podido leer esa foto. Prueba con otra o hazla de nuevo."); }
  }
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const id = nuevoId();
  const nombre = (archivo.name || "foto").replace(/\.[^.]+$/, "").slice(0, 80) + (esImagen ? ".jpg" : ".pdf");
  if (E.demo) memoriaDemo.set(id, bytes);
  else await A.escribirFichero(id, await C.cifrarBytes(E.clave, bytes));
  return poner("archivos", { id, nombre, mime: esImagen ? "image/jpeg" : "application/pdf", peso: bytes.length, fecha: hoy(), subido: false, ...datos });
}

export async function leerArchivoLocal(id) {
  if (E.demo) return memoriaDemo.get(id) || papelDeEjemplo(id);
  const caja = await A.leerFichero(id);
  return caja ? C.descifrarBytes(E.clave, caja) : null;
}

export const guardarCopiaLocal = async (id, bytes) => A.escribirFichero(id, await C.cifrarBytes(E.clave, bytes));
