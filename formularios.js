/* ============================================================
   Formularios. F guarda lo que estás escribiendo mientras se repinta
   (al cambiar de tipo o de forma de repartir) y los archivos elegidos.
   ============================================================ */

import * as L from "./logica.js";
import { ic, dibujo, DIBUJOS_DE, NOMBRES_DIBUJO } from "./dibujos.js";
import { E, uno, lista, poner, borrar, borrarCon, archivosDe, guardarArchivo, nuevoId, hoy } from "./estado.js";
import { esc, enlace, cabecera, filaArchivo } from "./piezas.js";
import { bienesDe, persona } from "./vistas.js";

export let F = null;
export const soltarFormulario = () => { F = null; };

/* ---------- Piezas ---------- */

const campo = (rotulo, control, nota = "") => `<label class="campo"><span>${rotulo}</span>${control}${nota ? `<small>${nota}</small>` : ""}</label>`;
const texto = (nombre, valor, extra = "") => `<input name="${nombre}" value="${esc(valor)}" autocomplete="off" ${extra}>`;
const dinero = (nombre, valor, extra = "") => `<input name="${nombre}" value="${esc(valor)}" inputmode="decimal" autocomplete="off" placeholder="0,00" ${extra}>`;
const fecha = (nombre, valor, extra = "") => `<input type="date" name="${nombre}" value="${esc(valor)}" min="1950-01-01" max="2099-12-31" ${extra}>`;
const selector = (nombre, opciones, valor, extra = "") => `<select name="${nombre}" ${extra}>${opciones.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(valor) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
const chip = (nombre, valor, rotulo, marcado, extra = "") => `<label class="chip"><input type="radio" name="${nombre}" value="${esc(valor)}" ${marcado ? "checked" : ""} ${extra}>${esc(rotulo)}</label>`;
const chips = (rotulo, contenido) => `<fieldset><legend class="rotulo">${rotulo}</legend><div class="chips">${contenido}</div></fieldset>`;
const opcion = (nombre, titulo, nota, marcado, extra = "") => `<label class="opcion"><span class="crece"><b>${titulo}</b><span>${nota}</span></span><input type="checkbox" name="${nombre}" ${marcado ? "checked" : ""} ${extra}></label>`;
const REFRESCA = 'data-entrada="refrescar"';
const PRECISION = [["dia", "Sé el día exacto"], ["mes", "Solo sé el mes"], ["anio", "Solo sé el año"]];

function adjuntos(ref, refId) {
  const guardados = refId ? archivosDe(ref, refId) : [];
  return `<div>${guardados.length ? `<span class="rotulo">Archivos</span><ul class="lista" style="margin-bottom:10px">${guardados.map(filaArchivo).join("")}</ul>` : ""}
    ${F.archivos.length ? `<ul class="lista" style="margin-bottom:10px">${F.archivos.map((a, i) => `<li class="fila"><span class="icono">${ic(a.type === "application/pdf" ? "documento" : "imagen")}</span><span class="crece"><b>${esc(a.name || "Foto")}</b><span>Se guardará con el formulario</span></span><button type="button" class="redondo" data-accion="quitar-adjunto" data-i="${i}" aria-label="Quitar">${ic("cerrar", 20)}</button></li>`).join("")}</ul>` : ""}
    <label class="soltar">${ic("camara")}Añadir foto o PDF<input type="file" accept="image/*,application/pdf" multiple data-entrada="adjuntar"></label></div>`;
}

const pantalla = (titulo, volver, cuerpo, o = {}) => ({
  titulo, sinBarra: true, formulario: true, menu: o.menu,
  html: `${cabecera(esc(titulo), { clara: true, volver, sub: o.sub ? esc(o.sub) : "" })}<div class="cuerpo"><form class="formulario" id="formulario" data-formulario="${F.tipo}" novalidate>${cuerpo}<p class="error" id="errorFormulario" role="alert" hidden></p><div class="pie"><button class="boton ancho">${o.guardar || "Guardar"}</button></div></form></div>`
});

/* Pasa lo escrito en pantalla a F.v */
export function recoger() {
  const f = document.getElementById("formulario");
  if (!f || !F) return;
  [...f.elements].forEach((e) => {
    if (!e.name || e.type === "file") return;
    if (e.type === "checkbox") F.v[e.name] = e.checked;
    else if (e.type === "radio") { if (e.checked) F.v[e.name] = e.value; }
    else F.v[e.name] = e.value;
  });
}

class Falta extends Error { constructor(mensaje, campo_) { super(mensaje); this.campo = campo_; } }

function importeDe(nombre, o = {}) {
  const n = L.leerImporte(F.v[nombre]);
  if (Number.isNaN(n)) throw new Falta("No entiendo ese importe. Escríbelo así: 318 o 22,15.", nombre);
  if (n === null && o.obligatorio) throw new Falta("Falta el importe.", nombre);
  if (n !== null && n < 0 && !o.negativo) throw new Falta("El importe no puede ser negativo.", nombre);
  return n;
}
function fechaDe(nombre, prec) {
  if (!L.esFecha(F.v[nombre])) throw new Falta("Falta la fecha.", nombre);
  return prec === "mes" ? F.v[nombre].slice(0, 7) + "-01" : prec === "anio" ? F.v[nombre].slice(0, 4) + "-12-31" : F.v[nombre];
}
const numeroDe = (nombre) => { const t = String(F.v[nombre] ?? "").replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."); if (!t) return null; const n = Number(t); if (!Number.isFinite(n) || n < 0) throw new Falta("Aquí va un número.", nombre); return n; };
const recortar = (t, n = 200) => String(t ?? "").trim().slice(0, n);

async function guardarAdjuntos(ref, refId, datos) {
  const fallos = [];
  for (const a of F.archivos) { try { await guardarArchivo(a, { ref, refId, ...datos }); } catch (error) { fallos.push(error.message); } }
  F.archivos = [];
  return fallos[0] || "";
}

const iniciar = (tipo, clave, v) => { if (!F || F.tipo !== tipo || F.clave !== clave) F = { tipo, clave, v, archivos: [], tocada: false }; };

/* ============================================================
   Añadir: sirve para un pago hecho y para algo que vencerá
   ============================================================ */

const conceptosDe = (bienId, tipo) => lista("conceptos", (c) => c.bienId === bienId && c.tipo === tipo && !c.fin);

export function fNuevo(q) {
  const concepto = q.concepto ? uno("conceptos", q.concepto) : null;
  const todos = ["flota", "casa", "personal"].flatMap((m) => bienesDe(m));
  if (!todos.length) return { titulo: "Añadir", html: `${cabecera("Añadir", { volver: "#/inicio" })}<div class="cuerpo"><div class="vacio"><b>Primero, tus cosas</b><span>Añade un vehículo o una casa.</span><a class="boton" href="#/flota">Ir a Flota</a></div></div>` };
  const clave = JSON.stringify(q);
  if (!F || F.tipo !== "nuevo" || F.clave !== clave) {
    const bienId = concepto ? concepto.bienId : (uno("bienes", q.bien || "") || todos[0]).id;
    iniciar("nuevo", clave, { bienId, tipo: concepto ? concepto.tipo : L.TIPOS[q.tipo] ? q.tipo : "", conceptoId: concepto ? concepto.id : "", nombre: "", importe: "", fecha: hoy(), prec: "dia", estimado: false, domiciliado: false, cada: "", proxima: "", salda: true, km: "", kwh: "", notas: "", signo: "pagar", compania: "" });
    F.fijo = Boolean(concepto);
    prepararNuevo(true);
  }
  return pintarNuevo();
}

/* Ajusta lo que depende del tipo, del vencimiento elegido y de la fecha. */
function prepararNuevo(cambiaTipo) {
  const v = F.v;
  const bien = uno("bienes", v.bienId);
  if (!L.tipoDe(v.tipo).modulos.includes(bien.modulo) || !v.tipo) { v.tipo = { flota: "seguro", casa: "seguro", personal: "seguro" }[bien.modulo]; cambiaTipo = true; }
  if (cambiaTipo) {
    const hay = conceptosDe(v.bienId, v.tipo);
    if (!hay.some((c) => c.id === v.conceptoId)) v.conceptoId = hay.length ? hay[0].id : "";
    v.cada = String(L.tipoDe(v.tipo).cada);
    v.usado = null;
  }
  const c = v.conceptoId ? uno("conceptos", v.conceptoId) : null;
  if (v.usado !== v.conceptoId) {
    v.usado = v.conceptoId;
    v.domiciliado = c ? c.domiciliado === true : false;
    if (c) { v.importe = L.importeCampo(c.importe === null || c.importe === undefined ? null : Math.abs(c.importe)); v.signo = c.importe < 0 ? "devolver" : "pagar"; } else v.importe = v.importe || "";
    F.tocada = false;
    v.salda = null;
  }
  if (c && c.proximo) {
    if (v.salda === null || !F.saldaTocada) v.salda = L.esFecha(v.fecha) && L.diasEntre(v.fecha, c.proximo) <= Math.max(12, (c.cada || 12) * 11);
  } else v.salda = false;
  if (!F.tocada && L.esFecha(v.fecha)) v.proxima = c ? (v.salda ? L.proximaTrasPagar(c, v.fecha) || "" : "") : Number(v.cada) ? siguienteFuturo(v.fecha, Number(v.cada)) : "";
}

/* Si el pago es antiguo, el próximo aviso no puede quedar en el pasado. */
function siguienteFuturo(desde, cada) {
  let n = 1;
  while (n < 600 && L.sumarMeses(desde, cada * n) < hoy()) n += 1;
  return L.sumarMeses(desde, cada * n);
}

const esFuturo = (f, prec) => L.esFecha(f) && (prec === "mes" ? f.slice(0, 7) > hoy().slice(0, 7) : prec === "anio" ? f.slice(0, 4) > hoy().slice(0, 4) : f > hoy());

function pintarNuevo() {
  const v = F.v;
  const bien = uno("bienes", v.bienId);
  const c = v.conceptoId ? uno("conceptos", v.conceptoId) : null;
  const hay = conceptosDe(v.bienId, v.tipo);
  const futuro = esFuturo(v.fecha, v.prec);
  const tipo = L.tipoDe(v.tipo);
  const cada = c ? c.cada : Number(v.cada);
  const proxima = L.esFecha(v.proxima) ? L.fechaCorta(v.proxima, "dia", hoy()) : "";
  const explica = futuro
    ? `Como la fecha todavía no ha llegado, lo apunto como <b>aviso</b>${v.domiciliado ? " y lo daré por pagado cuando te lo cobren" : ""}.`
    : `Lo apunto como <b>pagado</b>${proxima && (c ? v.salda : cada) ? ` y te avisaré del siguiente, el <b>${esc(proxima)}</b>` : ""}.`;
  const grupos = ["flota", "casa", "personal"].map((m) => [L.MODULOS[m].nombre, bienesDe(m)]).filter(([, l]) => l.length);
  return pantalla(F.fijo && c ? L.nombreConcepto(c) : "Añadir", F.fijo && c ? enlace("concepto", c.id) : enlace("bien", v.bienId), `
    ${F.fijo ? "" : `${campo("¿De qué es?", `<select name="bienId" ${REFRESCA}>${grupos.map(([n, l]) => `<optgroup label="${n}">${l.map((b) => `<option value="${esc(b.id)}" ${b.id === v.bienId ? "selected" : ""}>${esc(b.nombre)}</option>`).join("")}</optgroup>`).join("")}</select>`, 'Para una reforma o un viaje, mejor en <a class="texto-azul" style="min-height:0" href="#/proyectos">Proyectos</a>.')}
    ${chips("Tipo", Object.entries(L.TIPOS).filter(([, t]) => t.modulos.includes(bien.modulo)).map(([k, t]) => chip("tipo", k, t.nombre, k === v.tipo, REFRESCA)).join(""))}
    ${hay.length ? chips("¿Es de alguno que ya tienes?", hay.map((x) => chip("conceptoId", x.id, `${L.nombreConcepto(x)}${x.proximo ? `, ${L.fechaCorta(x.proximo, x.prec, hoy())}` : ""}`, x.id === v.conceptoId, REFRESCA)).join("") + chip("conceptoId", "", "No, es otro", !v.conceptoId, REFRESCA)) : ""}`}
    ${c ? "" : campo("Nombre, si quieres otro", texto("nombre", v.nombre, `maxlength="60" placeholder="${esc(tipo.nombre)}"`))}
    ${v.tipo === "renta" ? chips("Sale", chip("signo", "pagar", "A pagar", v.signo !== "devolver") + chip("signo", "devolver", "A devolver", v.signo === "devolver")) : ""}
    <div class="pareja">${campo("Importe (€)", dinero("importe", v.importe))}${campo("Fecha", fecha("fecha", v.fecha, REFRESCA))}</div>
    ${campo("¿Es exacta la fecha?", selector("prec", futuro ? PRECISION.slice(0, 2) : PRECISION, v.prec, REFRESCA))}
    <div class="opciones">
      ${opcion("estimado", "Importe estimado", "Lo corriges cuando llegue el recibo", v.estimado)}
      ${opcion("domiciliado", "Domiciliado", "Se paga solo. Si no lo marcas, te avisaré con «ATT»", v.domiciliado, REFRESCA)}
      ${c && c.proximo && !futuro ? opcion("salda", `Es el que vence ${c.prec === "mes" ? "en" : "el"} ${esc(L.fechaCorta(c.proximo, c.prec, hoy()))}`, "Lo quita de los avisos y prepara el siguiente", v.salda, 'data-entrada="salda"') : ""}
    </div>
    ${c ? "" : campo("Se repite", selector("cada", L.PERIODOS, v.cada, REFRESCA))}
    ${!futuro && (c ? v.salda && c.cada : cada) ? campo("Próxima vez", fecha("proxima", v.proxima, 'data-entrada="proxima"')) : ""}
    ${v.tipo === "suministro" ? campo("Consumo (kWh), si lo sabes", texto("kwh", v.kwh, 'inputmode="decimal"')) : ""}
    ${bien.modulo === "flota" ? campo("Kilómetros, si los sabes", texto("km", v.km, 'inputmode="numeric"')) : ""}
    ${!c && (v.tipo === "seguro") ? campo("Compañía", texto("compania", v.compania, 'maxlength="80"')) : ""}
    ${campo("Notas", `<textarea name="notas" maxlength="1000">${esc(v.notas)}</textarea>`)}
    ${adjuntos()}
    <p class="caja" id="explica">${ic("bien")}<span class="crece">${explica}</span></p>`, { menu: bien.modulo, sub: F.fijo && c ? `${bien.nombre}` : "" });
}

async function guardarNuevo() {
  const v = F.v;
  const c = v.conceptoId ? uno("conceptos", v.conceptoId) : null;
  const bien = uno("bienes", v.bienId);
  const tipo = L.tipoDe(v.tipo);
  let importe = importeDe("importe");
  if (importe !== null && v.tipo === "renta" && v.signo === "devolver") importe = -importe;
  const f = fechaDe("fecha", v.prec);
  const futuro = esFuturo(v.fecha, v.prec);
  const km = numeroDe("km");
  const kwh = numeroDe("kwh");
  const cada = c ? c.cada : Number(v.cada) || 0;
  const conProxima = !futuro && (c ? v.salda && c.cada : cada);
  if (conProxima && !L.esFecha(v.proxima)) throw new Falta("Falta la fecha de la próxima vez.", "proxima");
  if (conProxima && v.proxima <= v.fecha) throw new Falta("La próxima vez tiene que ser después de este pago.", "proxima");
  const nombre = c ? L.nombreConcepto(c) : recortar(v.nombre, 60) || tipo.nombre;
  const notas = recortar(v.notas, 1000);
  let concepto = c;
  let destino;
  let mensaje;

  if (futuro) {
    const datos = { proximo: f, prec: v.prec === "mes" ? "mes" : "dia", dia: Number(v.fecha.slice(8)), importe, estimado: Boolean(v.estimado), domiciliado: Boolean(v.domiciliado) };
    concepto = c ? poner("conceptos", { id: c.id, ...datos, notas: notas || c.notas }) : poner("conceptos", { id: nuevoId(), bienId: bien.id, tipo: v.tipo, nombre, cada, compania: recortar(v.compania, 80), noSuma: Boolean(tipo.noSuma), notas, ...datos });
    destino = ["conceptos", concepto.id];
    mensaje = `Apuntado. Te avisaré antes del ${L.fechaCorta(f, datos.prec, hoy())}.`;
  } else {
    if (!c && cada) concepto = poner("conceptos", { id: nuevoId(), bienId: bien.id, tipo: v.tipo, nombre, cada, compania: recortar(v.compania, 80), noSuma: Boolean(tipo.noSuma), proximo: v.prec === "dia" ? v.proxima : v.proxima.slice(0, 7) + "-01", prec: v.prec === "dia" ? "dia" : "mes", dia: Number(v.proxima.slice(8)), importe: tipo.noSuma ? null : importe, estimado: true, domiciliado: Boolean(v.domiciliado) });
    const vence = c && v.salda ? c.proximo : null;
    const pago = poner("pagos", { id: vence ? L.idPagoDe(c.id, vence) : nuevoId(), bienId: bien.id, conceptoId: concepto ? concepto.id : null, tipo: v.tipo, nombre, fecha: f, prec: v.prec, vence, importe, estimado: Boolean(v.estimado), auto: false, domiciliado: Boolean(v.domiciliado), noSuma: Boolean(concepto ? concepto.noSuma : tipo.noSuma), km, kwh, notas });
    if (c && v.salda) poner("conceptos", { id: c.id, proximo: c.cada ? (c.prec === "mes" ? v.proxima.slice(0, 7) + "-01" : v.proxima) : null, dia: c.cada ? Number(v.proxima.slice(8)) : null, fin: c.cada ? Boolean(c.fin) : true, importe: tipo.noSuma ? null : importe ?? c.importe ?? null, estimado: true, domiciliado: Boolean(v.domiciliado) });
    if (km && km > Number(bien.km || 0)) poner("bienes", { id: bien.id, km });
    destino = ["pagos", pago.id];
    mensaje = conProxima ? `Guardado. El siguiente, el ${L.fechaCorta(v.proxima, "dia", hoy())}.` : "Guardado.";
  }
  const fallo = await guardarAdjuntos(destino[0], destino[1], { bienId: bien.id, titulo: `${nombre} ${L.anioDe(f)}` });
  return { ruta: F.fijo && c ? enlace("concepto", c.id) : enlace("bien", bien.id), mensaje: fallo ? `Guardado, pero no el archivo: ${fallo}` : mensaje, malo: Boolean(fallo) };
}

/* ---------- Corregir un pago ---------- */

export function fPago(id) {
  const p = uno("pagos", id);
  if (!p) return null;
  iniciar("pago", id, { nombre: p.nombre || "", importe: L.importeCampo(p.importe === null || p.importe === undefined ? null : Math.abs(p.importe)), signo: p.importe < 0 ? "devolver" : "pagar", fecha: p.fecha, prec: p.prec || "dia", estimado: Boolean(p.estimado), domiciliado: p.domiciliado === true, km: p.km || "", kwh: p.kwh ? String(p.kwh).replace(".", ",") : "", notas: p.notas || "" });
  const v = F.v;
  const bien = E.D.bienes[p.bienId];
  return pantalla("Pago", enlace("bien", p.bienId, L.anioDe(p.fecha)), `
    ${p.auto ? `<p class="caja">${ic("bien")}<span class="crece">Lo di por pagado porque está domiciliado. Pon el importe exacto cuando veas el recibo.</span></p>` : ""}
    ${campo("Nombre", texto("nombre", v.nombre, 'maxlength="60"'))}
    ${p.tipo === "renta" ? chips("Salió", chip("signo", "pagar", "A pagar", v.signo !== "devolver") + chip("signo", "devolver", "A devolver", v.signo === "devolver")) : ""}
    <div class="pareja">${campo("Importe (€)", dinero("importe", v.importe))}${campo("Fecha", fecha("fecha", v.fecha))}</div>
    ${campo("¿Es exacta la fecha?", selector("prec", PRECISION, v.prec))}
    <div class="opciones">${opcion("estimado", "Importe estimado", "Desmárcalo cuando sea el exacto", v.estimado)}${opcion("domiciliado", "Domiciliado", "Lo cobraron del banco", v.domiciliado)}</div>
    ${p.tipo === "suministro" ? campo("Consumo (kWh)", texto("kwh", v.kwh, 'inputmode="decimal"')) : ""}
    ${bien.modulo === "flota" ? campo("Kilómetros", texto("km", v.km, 'inputmode="numeric"')) : ""}
    ${campo("Notas", `<textarea name="notas" maxlength="1000">${esc(v.notas)}</textarea>`)}
    ${adjuntos("pagos", id)}
    <button type="button" class="texto-rojo" data-accion="borrar-pago" data-id="${esc(id)}">${ic("papelera", 20)}Borrar este pago</button>`, { menu: bien.modulo, sub: bien.nombre });
}

async function guardarPago() {
  const p = uno("pagos", F.clave);
  const v = F.v;
  let importe = importeDe("importe");
  if (importe !== null && p.tipo === "renta" && v.signo === "devolver") importe = -importe;
  const f = fechaDe("fecha", v.prec);
  if (esFuturo(v.fecha, v.prec)) throw new Falta("Un pago hecho no puede tener una fecha futura.", "fecha");
  poner("pagos", { id: p.id, nombre: recortar(v.nombre, 60) || L.tipoDe(p.tipo).nombre, importe, fecha: f, prec: v.prec, estimado: Boolean(v.estimado), domiciliado: v.domiciliado ? true : p.domiciliado === undefined || p.domiciliado === null ? null : false, km: numeroDe("km"), kwh: numeroDe("kwh"), notas: recortar(v.notas, 1000), auto: false });
  const c = p.conceptoId && uno("conceptos", p.conceptoId);
  /* Si corriges el último recibo, el importe previsto del siguiente también cambia. */
  if (c && c.estimado && !L.tipoDe(c.tipo).noSuma && importe !== null && !L.pagosDe(E.D, (x) => x.conceptoId === c.id && x.fecha > f).length) poner("conceptos", { id: c.id, importe });
  const fallo = await guardarAdjuntos("pagos", p.id, { bienId: p.bienId, titulo: `${p.nombre} ${L.anioDe(f)}` });
  return { ruta: enlace("bien", p.bienId, L.anioDe(f)), mensaje: fallo || "Guardado.", malo: Boolean(fallo), atras: true };
}

export function borrarPago(id) {
  const p = uno("pagos", id);
  const c = p.conceptoId && uno("conceptos", p.conceptoId);
  archivosDe("pagos", id).forEach((a) => borrar("archivos", a.id, { callado: true }));
  /* Si era el último y lo pagabas tú, el vencimiento vuelve a estar pendiente. */
  if (c && p.vence && !p.domiciliado && (c.fin || (c.proximo && c.proximo > p.vence)) && !L.pagosDe(E.D, (x) => x.conceptoId === c.id && x.vence > p.vence).length) poner("conceptos", { id: c.id, proximo: p.vence, fin: false }, { callado: true });
  borrar("pagos", id);
  return enlace("bien", p.bienId);
}

/* ---------- Editar un vencimiento ---------- */

export function fConcepto(id) {
  const c = uno("conceptos", id);
  if (!c) return null;
  const bien = E.D.bienes[c.bienId];
  iniciar("concepto", id, { nombre: L.nombreConcepto(c), tipo: c.tipo, proximo: c.proximo || "", prec: c.prec || "dia", importe: L.importeCampo(c.importe === null || c.importe === undefined ? null : Math.abs(c.importe)), signo: c.importe < 0 ? "devolver" : "pagar", estimado: Boolean(c.estimado), domiciliado: c.domiciliado === true, cada: String(c.cada || 0), compania: c.compania || "", poliza: c.poliza || "", telefono: c.telefono || "", aviso: c.aviso ?? "", preaviso: !c.sinPreaviso, suma: !c.noSuma, notas: c.notas || "" });
  const v = F.v;
  const periodos = L.PERIODOS.some(([n]) => n === c.cada) || !c.cada ? L.PERIODOS : [...L.PERIODOS, [c.cada, `Cada ${c.cada} meses`]];
  return pantalla(`Editar ${L.nombreConcepto(c)}`, enlace("concepto", id), `
    ${campo("Nombre", texto("nombre", v.nombre, 'maxlength="60"'))}
    ${campo("Tipo", selector("tipo", Object.entries(L.TIPOS).filter(([k, t]) => t.modulos.includes(bien.modulo) || k === c.tipo).map(([k, t]) => [k, t.nombre]), v.tipo))}
    <div class="pareja">${campo("Próxima fecha", fecha("proximo", v.proximo))}${campo("Exactitud", selector("prec", [["dia", "Ese día"], ["mes", "Solo el mes"]], v.prec))}</div>
    <div class="pareja">${campo("Importe (€)", dinero("importe", v.importe))}${campo("Se repite", selector("cada", periodos, v.cada))}</div>
    <div class="opciones">
      ${opcion("estimado", "Importe estimado", "Todavía no sabes cuánto será", v.estimado)}
      ${opcion("domiciliado", "Domiciliado", "Se paga solo. Si no lo marcas, te avisaré con «ATT»", v.domiciliado)}
      ${c.tipo === "seguro" ? opcion("preaviso", "Recordarme cuándo cancelar", "Un mes antes de que se renueve", v.preaviso) : ""}
      ${opcion("suma", "Cuenta en los totales", "Quítalo si no es un gasto del año", v.suma)}
    </div>
    ${campo("Avisar con estos días de antelación", `<input type="number" name="aviso" inputmode="numeric" min="0" max="365" value="${esc(v.aviso)}" placeholder="${L.ajustesDe(E.D).avisos[c.tipo] ?? L.tipoDe(c.tipo).aviso}">`, "Vacío: lo normal para este tipo, según tus ajustes.")}
    ${campo("Compañía", texto("compania", v.compania, 'maxlength="80"'))}
    ${campo("Nº de póliza o referencia", texto("poliza", v.poliza, 'maxlength="80"'))}
    ${campo("Teléfono de asistencia", `<input type="tel" name="telefono" value="${esc(v.telefono)}" maxlength="30" autocomplete="off">`)}
    ${campo("Notas", `<textarea name="notas" maxlength="1000">${esc(v.notas)}</textarea>`)}
    ${adjuntos("conceptos", id)}
    <div><button type="button" class="texto-azul" data-accion="terminar-concepto" data-id="${esc(id)}">${ic(c.fin ? "bien" : "cerrar", 20)}${c.fin ? "Volver a activarlo" : "Ya no lo tengo: dejar de avisar"}</button><br>
    <button type="button" class="texto-rojo" data-accion="borrar-concepto" data-id="${esc(id)}">${ic("papelera", 20)}Borrar</button></div>`, { menu: bien.modulo, sub: bien.nombre });
}

async function guardarConcepto() {
  const c = uno("conceptos", F.clave);
  const v = F.v;
  let importe = importeDe("importe");
  if (importe !== null && v.tipo === "renta" && v.signo === "devolver") importe = -importe;
  const proximo = v.proximo ? fechaDe("proximo", v.prec) : null;
  const aviso = String(v.aviso ?? "").trim() === "" ? null : Math.min(365, Math.max(0, Math.round(numeroDe("aviso"))));
  poner("conceptos", { id: c.id, nombre: recortar(v.nombre, 60) || L.tipoDe(v.tipo).nombre, tipo: v.tipo, proximo, prec: v.prec, dia: v.proximo && v.prec === "dia" ? Number(v.proximo.slice(8)) : c.dia || null, importe, estimado: Boolean(v.estimado), domiciliado: Boolean(v.domiciliado), cada: Number(v.cada) || 0, compania: recortar(v.compania, 80), poliza: recortar(v.poliza, 80), telefono: recortar(v.telefono, 30), aviso, sinPreaviso: c.tipo === "seguro" ? !v.preaviso : Boolean(c.sinPreaviso), noSuma: !v.suma, notas: recortar(v.notas, 1000), fin: proximo ? false : Boolean(c.fin) });
  if (Boolean(c.noSuma) === Boolean(v.suma)) L.pagosDe(E.D, (p) => p.conceptoId === c.id).forEach((p) => poner("pagos", { id: p.id, noSuma: !v.suma }, { callado: true }));
  const fallo = await guardarAdjuntos("conceptos", c.id, { bienId: c.bienId, titulo: recortar(v.nombre, 60) });
  return { ruta: enlace("concepto", c.id), mensaje: fallo || "Guardado.", malo: Boolean(fallo), atras: true };
}

/* Al borrarlo, los pagos hechos se quedan: son parte de tu historial. */
export function borrarConcepto(id) {
  const c = uno("conceptos", id);
  L.pagosDe(E.D, (p) => p.conceptoId === id).forEach((p) => poner("pagos", { id: p.id, conceptoId: null }, { callado: true }));
  archivosDe("conceptos", id).forEach((a) => borrar("archivos", a.id, { callado: true }));
  borrar("conceptos", id);
  return enlace("bien", c.bienId);
}

/* ---------- Vehículo, casa o ficha personal ---------- */

export function fBien(id, moduloNuevo) {
  const b = id === "nuevo" ? null : uno("bienes", id);
  if (id !== "nuevo" && !b) return null;
  const modulo = b ? b.modulo : L.MODULOS[moduloNuevo] ? moduloNuevo : "flota";
  iniciar("bien", b ? b.id : `nuevo-${modulo}`, { modulo, nombre: b ? b.nombre : "", dibujo: b ? b.dibujo : DIBUJOS_DE[modulo][0], foto: b ? b.foto || "" : "", matricula: b ? b.matricula || "" : "", km: b && b.km ? b.km : "", detalle: b ? b.detalle || "" : "", desde: b ? b.desde || "" : "", vendido: b ? b.estado === "vendido" : false, vendidoEl: b ? b.vendidoEl || hoy() : hoy() });
  const v = F.v;
  const nombres = { flota: "vehículo", casa: "casa", personal: "ficha" };
  const conFoto = F.fotoNueva || v.foto;
  return pantalla(b ? `Editar ${nombres[modulo]}` : modulo === "flota" ? "Nuevo vehículo" : `Nueva ${nombres[modulo]}`, b ? enlace("bien", b.id) : `#/${modulo}`, `
    ${campo("Nombre", texto("nombre", v.nombre, `maxlength="50" required placeholder="${{ flota: "Coche de diario", casa: "Casa de la playa", personal: "Personal" }[modulo]}"`), "Pon el que quieras. Cambia en toda la app.")}
    <div><span class="rotulo">Imagen</span><div class="previa" ${conFoto && !F.fotoNueva ? `data-foto="${esc(v.foto)}"` : ""}>${F.fotoNueva ? `<img src="${F.fotoURL}" alt="Foto elegida">` : conFoto ? "" : dibujo(v.dibujo)}</div>
      <div class="botones" style="margin-top:10px"><label class="boton suave">${ic("camara", 22)}Hacer foto<input type="file" accept="image/*" capture="environment" data-entrada="foto"></label><label class="boton suave">${ic("imagen", 22)}Galería<input type="file" accept="image/*" data-entrada="foto"></label></div>
      ${conFoto ? `<button type="button" class="texto-azul" data-accion="quitar-foto">Quitar la foto y usar un dibujo</button>` : ""}</div>
    ${conFoto || DIBUJOS_DE[modulo].length < 2 ? "" : `<fieldset><legend class="rotulo">O un dibujo</legend><div class="elegir">${DIBUJOS_DE[modulo].map((d) => `<label><input type="radio" name="dibujo" value="${d}" ${d === v.dibujo ? "checked" : ""} ${REFRESCA} aria-label="${NOMBRES_DIBUJO[d]}">${dibujo(d)}</label>`).join("")}</div></fieldset>`}
    ${modulo === "flota" ? `<div class="pareja">${campo("Matrícula", texto("matricula", v.matricula, 'maxlength="15" autocapitalize="characters"'))}${campo("Kilómetros", texto("km", v.km, 'inputmode="numeric"'))}</div>` : ""}
    <div class="pareja">${campo({ flota: "Modelo", casa: "Tipo", personal: "Detalle" }[modulo], texto("detalle", v.detalle, `maxlength="60" placeholder="${{ flota: "", casa: "Piso y garaje", personal: "" }[modulo]}"`))}${campo("La tienes desde", texto("desde", v.desde, 'maxlength="20" placeholder="2022"')).replace("La tienes desde", modulo === "flota" ? "Lo tienes desde" : modulo === "casa" ? "La tienes desde" : "Desde")}</div>
    ${b && modulo !== "personal" ? `<div class="opciones">${opcion("vendido", modulo === "casa" ? "Vendida" : "Vendido", "Deja de avisar, pero conserva su historial", v.vendido, REFRESCA)}</div>${v.vendido ? campo("¿Cuándo?", fecha("vendidoEl", v.vendidoEl)) : ""}` : ""}
    ${b && !(modulo === "personal" && bienesDe("personal").length < 2) ? `<button type="button" class="texto-rojo" data-accion="borrar-bien" data-id="${esc(b.id)}">${ic("papelera", 20)}Borrar con todo su historial</button>` : ""}`, { menu: modulo });
}

export function elegirFoto(archivo) {
  if (F.fotoURL) URL.revokeObjectURL(F.fotoURL);
  F.fotoNueva = archivo;
  F.fotoURL = archivo ? URL.createObjectURL(archivo) : "";
}

async function guardarBien() {
  const v = F.v;
  const nombre = recortar(v.nombre, 50);
  if (!nombre) throw new Falta("Ponle un nombre.", "nombre");
  const nuevo = F.clave.startsWith("nuevo-");
  const id = nuevo ? nuevoId() : F.clave;
  const antes = nuevo ? null : uno("bienes", id);
  const km = numeroDe("km");
  let foto = v.foto || null;
  let fallo = "";
  if (F.fotoNueva) {
    try { foto = (await guardarArchivo(F.fotoNueva, { ref: "bienes", refId: id, bienId: id, foto: true })).id; } catch (error) { fallo = error.message; }
    if (F.fotoURL) URL.revokeObjectURL(F.fotoURL);
  }
  if (antes && antes.foto && antes.foto !== foto) borrar("archivos", antes.foto, { callado: true });
  const datos = { id, modulo: v.modulo, nombre, dibujo: v.dibujo, foto, detalle: recortar(v.detalle, 60), desde: recortar(v.desde, 20), estado: v.vendido ? "vendido" : "activo", vendidoEl: v.vendido && L.esFecha(v.vendidoEl) ? v.vendidoEl : null };
  if (v.modulo === "flota") Object.assign(datos, { matricula: recortar(v.matricula, 15).toUpperCase(), km });
  if (nuevo) datos.orden = 10 + lista("bienes", (b) => b.modulo === v.modulo).length;
  poner("bienes", datos);
  return { ruta: enlace("bien", id), mensaje: fallo ? `Guardado, pero no la foto: ${fallo}` : "Guardado.", malo: Boolean(fallo), atras: !nuevo };
}

export function borrarBien(id) {
  const b = uno("bienes", id);
  lista("proyectos", (p) => p.bienId === id).forEach((p) => poner("proyectos", { id: p.id, bienId: null }, { callado: true }));
  borrarCon("bienes", id, [["conceptos", (x) => x.bienId === id], ["pagos", (x) => x.bienId === id], ["archivos", (x) => x.bienId === id]]);
  return `#/${b.modulo}`;
}

/* ---------- Proyectos y sus gastos ---------- */

export function fProyecto(id) {
  const p = id === "nuevo" ? null : uno("proyectos", id);
  if (id !== "nuevo" && !p) return null;
  iniciar("proyecto", p ? p.id : "nuevo", { nombre: p ? p.nombre : "", clase: p ? p.clase : "viaje", bienId: p ? p.bienId || "" : "", inicio: p ? p.inicio || "" : hoy(), fin: p ? p.fin || "" : "", prec: p ? p.prec || "dia" : "dia", presupuesto: p ? L.importeCampo(p.presupuesto) : "", terminado: p ? p.estado === "terminado" : false, notas: p ? p.notas || "" : "", total: "" });
  const v = F.v;
  const bienes = ["casa", "flota"].flatMap((m) => bienesDe(m));
  return pantalla(p ? "Editar proyecto" : "Nuevo proyecto", p ? enlace("proyecto", p.id) : "#/proyectos", `
    ${campo("Nombre", texto("nombre", v.nombre, 'maxlength="60" placeholder="Reforma del baño"'))}
    ${chips("Qué es", Object.entries(L.CLASES_PROYECTO).map(([k, t]) => chip("clase", k, t, k === v.clase)).join(""))}
    ${campo("¿Es de una casa o un vehículo?", selector("bienId", [["", "No, va aparte"], ...bienes.map((b) => [b.id, b.nombre])], v.bienId))}
    ${campo("Fechas", selector("prec", [["dia", "Sé los días"], ["anio", "Solo sé el año"]], v.prec, REFRESCA))}
    ${v.prec === "anio" ? campo("Año", `<input type="number" name="anio" inputmode="numeric" min="1950" max="2099" value="${esc(v.anio || (L.esFecha(v.inicio) ? L.anioDe(v.inicio) : ""))}">`) : `<div class="pareja">${campo("Empieza", fecha("inicio", v.inicio))}${campo("Acaba, si lo sabes", fecha("fin", v.fin))}</div>`}
    ${campo("Presupuesto (€), si tienes", dinero("presupuesto", v.presupuesto))}
    ${p ? "" : campo("Lo que costó en total (€)", dinero("total", v.total), "Solo si es algo ya hecho y no vas a detallar los gastos.")}
    <div class="opciones">${opcion("terminado", "Terminado", "Pasa a la lista de terminados", v.terminado)}</div>
    ${campo("Notas", `<textarea name="notas" maxlength="2000">${esc(v.notas)}</textarea>`)}
    ${p ? `<button type="button" class="texto-rojo" data-accion="borrar-proyecto" data-id="${esc(p.id)}">${ic("papelera", 20)}Borrar proyecto</button>` : ""}`, { menu: "proyectos" });
}

async function guardarProyecto() {
  const v = F.v;
  const nombre = recortar(v.nombre, 60);
  if (!nombre) throw new Falta("Ponle un nombre.", "nombre");
  const nuevo = F.clave === "nuevo";
  let inicio = null;
  let fin = null;
  if (v.prec === "anio") {
    const a = Number(v.anio);
    if (!(a >= 1950 && a <= 2099)) throw new Falta("Falta el año.", "anio");
    inicio = `${a}-01-01`;
  } else {
    inicio = fechaDe("inicio");
    fin = L.esFecha(v.fin) ? v.fin : null;
    if (fin && fin < inicio) throw new Falta("Acaba antes de empezar. Revisa las fechas.", "fin");
  }
  const presupuesto = importeDe("presupuesto");
  const total = nuevo ? importeDe("total") : null;
  const p = poner("proyectos", { id: nuevo ? nuevoId() : F.clave, nombre, clase: v.clase, bienId: v.bienId || null, inicio, fin, prec: v.prec, presupuesto, estado: v.terminado || (total && !presupuesto) ? "terminado" : "abierto", notas: recortar(v.notas, 2000) });
  if (total) poner("gastos", { id: nuevoId(), proyectoId: p.id, nombre: "Total", importe: total, fecha: v.prec === "anio" ? `${inicio.slice(0, 4)}-12-31` : inicio, prec: v.prec, previsto: false, notas: "" });
  return { ruta: enlace("proyecto", p.id), mensaje: "Guardado.", atras: !nuevo };
}

export function borrarProyecto(id) {
  lista("grupos", (g) => g.proyectoId === id).forEach((g) => poner("grupos", { id: g.id, proyectoId: null }, { callado: true }));
  borrarCon("proyectos", id, [["gastos", (x) => x.proyectoId === id], ["archivos", (x) => x.proyectoId === id]]);
  return "#/proyectos";
}

export function fGasto(id, q) {
  const g = id === "nuevo" ? null : uno("gastos", id);
  const p = uno("proyectos", g ? g.proyectoId : q.proyecto || "");
  if (!p) return null;
  iniciar("gasto", g ? g.id : `nuevo-${p.id}`, { proyectoId: p.id, nombre: g ? g.nombre : "", importe: g ? L.importeCampo(g.importe) : "", fecha: g ? g.fecha : hoy(), prec: g ? g.prec || "dia" : "dia", previsto: g ? Boolean(g.previsto) : false, notas: g ? g.notas || "" : "" });
  const v = F.v;
  return pantalla(g ? "Editar gasto" : "Añadir gasto", enlace("proyecto", p.id), `
    ${campo("Concepto", texto("nombre", v.nombre, 'maxlength="80" placeholder="Azulejos"'))}
    <div class="pareja">${campo("Importe (€)", dinero("importe", v.importe))}${campo("Fecha", fecha("fecha", v.fecha))}</div>
    ${campo("¿Es exacta la fecha?", selector("prec", PRECISION, v.prec))}
    <div class="opciones">${opcion("previsto", "Previsto, sin pagar todavía", "No suma hasta que lo desmarques", v.previsto)}</div>
    ${campo("Notas", `<textarea name="notas" maxlength="1000">${esc(v.notas)}</textarea>`)}
    ${adjuntos("gastos", g ? g.id : null)}
    ${g ? `<button type="button" class="texto-rojo" data-accion="borrar-gasto" data-id="${esc(g.id)}">${ic("papelera", 20)}Borrar gasto</button>` : ""}`, { menu: "proyectos", sub: p.nombre });
}

async function guardarGasto() {
  const v = F.v;
  const nuevo = F.clave.startsWith("nuevo-");
  const nombre = recortar(v.nombre, 80);
  if (!nombre) throw new Falta("¿Qué es? Pon un nombre corto.", "nombre");
  const importe = importeDe("importe", { obligatorio: true });
  const f = fechaDe("fecha", v.prec);
  const g = poner("gastos", { id: nuevo ? nuevoId() : F.clave, proyectoId: v.proyectoId, nombre, importe, fecha: f, prec: v.prec, previsto: Boolean(v.previsto) || esFuturo(v.fecha, v.prec), notas: recortar(v.notas, 1000) });
  const fallo = await guardarAdjuntos("gastos", g.id, { proyectoId: v.proyectoId, titulo: nombre });
  return { ruta: enlace("proyecto", v.proyectoId), mensaje: fallo || (g.previsto && !v.previsto ? "Guardado como previsto: la fecha es futura." : "Guardado."), malo: Boolean(fallo), atras: true };
}

export function borrarGasto(id) {
  const g = uno("gastos", id);
  archivosDe("gastos", id).forEach((a) => borrar("archivos", a.id, { callado: true }));
  borrar("gastos", id);
  return enlace("proyecto", g.proyectoId);
}

/* ---------- SplitGastos ---------- */

export function fGrupo(id) {
  const g = id === "nuevo" ? null : uno("grupos", id);
  if (id !== "nuevo" && !g) return null;
  if (!F || F.tipo !== "grupo" || F.clave !== (g ? g.id : "nuevo")) {
    iniciar("grupo", g ? g.id : "nuevo", { nombre: g ? g.nombre : "", proyectoId: g ? g.proyectoId || "" : "" });
    F.personas = g ? g.personas.map((p) => ({ ...p })) : [{ id: nuevoId(), nombre: "", yo: true }, { id: nuevoId(), nombre: "" }];
    F.personas.forEach((p) => { F.v[`p-${p.id}`] = p.nombre; });
  }
  const v = F.v;
  return pantalla(g ? "Editar grupo" : "Nuevo grupo", g ? enlace("grupo", g.id) : "#/split", `
    ${campo("Nombre", texto("nombre", v.nombre, 'maxlength="60" placeholder="Viaje con amigos"'))}
    <fieldset><legend class="rotulo">Personas</legend><div style="display:flex;flex-direction:column;gap:10px">${F.personas.map((p) => `<div style="display:flex;gap:6px;align-items:center"><label class="campo" style="flex:1"><span class="oculto">${p.yo ? "Tú" : "Nombre"}</span>${texto(`p-${p.id}`, v[`p-${p.id}`] || "", `maxlength="40" placeholder="${p.yo ? "Tú (tu nombre, para el resumen)" : "Nombre"}"`)}</label>${p.yo ? '<span class="redondo"></span>' : `<button type="button" class="redondo" data-accion="quitar-persona" data-id="${esc(p.id)}" aria-label="Quitar">${ic("cerrar", 20)}</button>`}</div>`).join("")}</div>
      <button type="button" class="texto-azul" data-accion="anadir-persona">${ic("mas", 20)}Añadir persona</button></fieldset>
    ${campo("Proyecto", selector("proyectoId", [["", "Sin proyecto"], ...lista("proyectos").map((p) => [p.id, p.nombre])], v.proyectoId), "Al proyecto solo pasa tu parte. Puedes cambiarlo cuando quieras.")}
    ${g ? `<button type="button" class="texto-rojo" data-accion="borrar-grupo" data-id="${esc(g.id)}">${ic("papelera", 20)}Borrar grupo</button>` : ""}`, { menu: "split" });
}

export function anadirPersona() { recoger(); F.personas.push({ id: nuevoId(), nombre: "" }); }
export function quitarPersona(id) {
  recoger();
  const usada = F.clave !== "nuevo" && (lista("gastosGrupo", (x) => x.grupoId === F.clave).some((x) => (x.pagadores || []).some((p) => p.p === id && p.c) || L.repartir(x, F.personas)[id]) || lista("liquidaciones", (l) => l.grupoId === F.clave && (l.de === id || l.a === id)).length);
  if (usada) return "Esta persona tiene gastos en el grupo. Cámbialos antes de quitarla.";
  F.personas = F.personas.filter((p) => p.id !== id);
  return "";
}

async function guardarGrupo() {
  const v = F.v;
  const nombre = recortar(v.nombre, 60);
  if (!nombre) throw new Falta("Ponle un nombre al grupo.", "nombre");
  const personas = F.personas.map((p) => ({ id: p.id, nombre: recortar(v[`p-${p.id}`], 40), ...(p.yo ? { yo: true } : {}) })).filter((p) => p.yo || p.nombre);
  if (personas.length < 2) throw new Falta("Añade al menos a otra persona.", `p-${(F.personas[1] || F.personas[0]).id}`);
  const nuevo = F.clave === "nuevo";
  /* Al entrar alguien nuevo, los gastos "entre todos" de antes se quedan entre los que estaban. */
  if (!nuevo) {
    const antes = uno("grupos", F.clave).personas;
    if (personas.some((p) => !antes.some((a) => a.id === p.id))) lista("gastosGrupo", (x) => x.grupoId === F.clave && (!x.reparto || (x.reparto.modo === "igual" && !Object.keys(x.reparto.valores || {}).length))).forEach((x) => poner("gastosGrupo", { id: x.id, reparto: { modo: "igual", valores: Object.fromEntries(antes.map((a) => [a.id, 1])) } }, { callado: true }));
  }
  const g = poner("grupos", { id: nuevo ? nuevoId() : F.clave, nombre, personas, proyectoId: v.proyectoId || null, ...(nuevo ? { creado: new Date().toISOString() } : {}) });
  return { ruta: enlace("grupo", g.id), mensaje: "Guardado.", atras: !nuevo };
}

export function borrarGrupo(id) {
  borrarCon("grupos", id, [["gastosGrupo", (x) => x.grupoId === id], ["liquidaciones", (x) => x.grupoId === id], ["archivos", (x) => x.grupoId === id]]);
  return "#/split";
}

const MODOS = [["igual", "A partes iguales"], ["partes", "Por partes"], ["porcentaje", "Por porcentaje"], ["cantidades", "Con importes exactos"]];

export function fGastoGrupo(id, q) {
  const x = id === "nuevo" ? null : uno("gastosGrupo", id);
  const g = uno("grupos", x ? x.grupoId : q.grupo || "");
  if (!g) return null;
  const clave = x ? x.id : `nuevo-${g.id}`;
  if (!F || F.tipo !== "gastoGrupo" || F.clave !== clave) {
    const pagan = x ? (x.pagadores || []).filter((p) => p.c) : [];
    const yo = g.personas.find((p) => p.yo) || g.personas[0];
    const v = { grupoId: g.id, nombre: x ? x.nombre : "", importe: x ? L.importeCampo(x.importe) : "", fecha: x ? x.fecha : hoy(), paga: x ? (pagan.length === 1 ? pagan[0].p : "varios") : yo.id, modo: x && x.reparto ? x.reparto.modo : "igual" };
    const valores = (x && x.reparto && x.reparto.valores) || {};
    g.personas.forEach((p) => {
      v[`paga-${p.id}`] = L.importeCampo(pagan.length > 1 ? (pagan.find((y) => y.p === p.id) || { c: null }).c : null);
      v[`en-${p.id}`] = v.modo !== "igual" || !Object.keys(valores).length || Boolean(valores[p.id]);
      v[`v-${p.id}`] = v.modo === "cantidades" ? L.importeCampo(valores[p.id] ?? 0) : v.modo === "igual" ? "" : String(valores[p.id] ?? "").replace(".", ",");
    });
    iniciar("gastoGrupo", clave, v);
  }
  const v = F.v;
  const total = L.leerImporte(v.importe) || 0;
  const reparto = leerReparto(g);
  const partes = L.repartir({ importe: total, reparto }, g.personas);
  const fila = (p, control) => `<div class="reparto-fila"><label for="v-${esc(p.id)}">${esc(persona(g, p.id))}</label>${control}</div>`;
  let lista_ = "";
  if (v.modo === "igual") lista_ = g.personas.map((p) => `<label class="opcion"><span class="crece"><b>${esc(persona(g, p.id))}</b></span><output style="font-weight:700">${esc(v[`en-${p.id}`] ? L.euros(partes[p.id]) : "")}</output><input type="checkbox" name="en-${esc(p.id)}" ${v[`en-${p.id}`] ? "checked" : ""} ${REFRESCA}></label>`).join("");
  else lista_ = g.personas.map((p) => fila(p, `<input id="v-${esc(p.id)}" name="v-${esc(p.id)}" inputmode="decimal" autocomplete="off" value="${esc(v[`v-${p.id}`] || "")}" placeholder="${v.modo === "partes" ? "1" : "0"}" ${REFRESCA}>`)).join("");
  const suma = g.personas.reduce((s, p) => s + (v.modo === "cantidades" ? L.leerImporte(v[`v-${p.id}`]) || 0 : Number(String(v[`v-${p.id}`] || "0").replace(",", ".")) || 0), 0);
  const pista = v.modo === "porcentaje" ? `Suman ${String(Math.round(suma * 100) / 100).replace(".", ",")} % de 100 %.` : v.modo === "cantidades" ? `Suman ${L.euros(suma)} de ${L.euros(total)}.` : v.modo === "partes" ? `${g.personas.map((p) => `${persona(g, p.id)}: ${L.euros(partes[p.id])}`).join(", ")}.` : "";
  return pantalla(x ? "Editar gasto" : "Añadir gasto", enlace("grupo", g.id), `
    ${campo("Concepto", texto("nombre", v.nombre, 'maxlength="80" placeholder="Cena"'))}
    <div class="pareja">${campo("Importe (€)", dinero("importe", v.importe, REFRESCA))}${campo("Fecha", fecha("fecha", v.fecha))}</div>
    ${campo("¿Quién pagó?", selector("paga", [...g.personas.map((p) => [p.id, persona(g, p.id)]), ["varios", "Varios"]], v.paga, REFRESCA))}
    ${v.paga === "varios" ? `<div>${g.personas.map((p) => `<div class="reparto-fila"><label for="paga-${esc(p.id)}">${esc(persona(g, p.id))} puso</label><input id="paga-${esc(p.id)}" name="paga-${esc(p.id)}" inputmode="decimal" autocomplete="off" value="${esc(v[`paga-${p.id}`] || "")}" placeholder="0"></div>`).join("")}</div>` : ""}
    ${campo("Se reparte", selector("modo", MODOS, v.modo, REFRESCA))}
    <div class="opciones">${lista_}</div>
    ${pista ? `<p class="nota">${esc(pista)}</p>` : ""}
    ${x ? `<button type="button" class="texto-rojo" data-accion="borrar-gasto-grupo" data-id="${esc(x.id)}">${ic("papelera", 20)}Borrar gasto</button>` : ""}`, { menu: "split", sub: g.nombre });
}

function leerReparto(g) {
  const v = F.v;
  if (v.modo === "igual") {
    const dentro = g.personas.filter((p) => v[`en-${p.id}`]);
    return { modo: "igual", valores: dentro.length === g.personas.length ? {} : dentro.length ? Object.fromEntries(dentro.map((p) => [p.id, 1])) : { nadie: 1 } };
  }
  return { modo: v.modo, valores: Object.fromEntries(g.personas.map((p) => [p.id, v.modo === "cantidades" ? L.leerImporte(v[`v-${p.id}`]) || 0 : Number(String(v[`v-${p.id}`] || "0").replace(",", ".")) || 0])) };
}

async function guardarGastoGrupo() {
  const v = F.v;
  const g = uno("grupos", v.grupoId);
  const nombre = recortar(v.nombre, 80);
  if (!nombre) throw new Falta("¿Qué es? Pon un nombre corto.", "nombre");
  const importe = importeDe("importe", { obligatorio: true });
  if (!importe) throw new Falta("El importe tiene que ser mayor que cero.", "importe");
  const f = fechaDe("fecha");
  let pagadores;
  if (v.paga === "varios") {
    pagadores = g.personas.map((p) => ({ p: p.id, c: importeDe(`paga-${p.id}`) || 0 })).filter((p) => p.c);
    const s = pagadores.reduce((t, p) => t + p.c, 0);
    if (s !== importe) throw new Falta(`Lo que puso cada uno suma ${L.euros(s)}, pero el gasto es de ${L.euros(importe)}.`, `paga-${g.personas[0].id}`);
  } else pagadores = [{ p: v.paga, c: importe }];
  if (v.modo === "cantidades") g.personas.forEach((p) => importeDe(`v-${p.id}`));
  const reparto = leerReparto(g);
  const valores = Object.values(reparto.valores);
  if (v.modo === "igual" && reparto.valores.nadie) throw new Falta("Marca al menos a una persona.", `en-${g.personas[0].id}`);
  if (valores.some((n) => !(n >= 0))) throw new Falta("Revisa los números del reparto.", `v-${g.personas[0].id}`);
  const suma = valores.reduce((s, n) => s + n, 0);
  if (v.modo === "porcentaje" && Math.abs(suma - 100) > 0.005) throw new Falta(`Los porcentajes suman ${String(Math.round(suma * 100) / 100).replace(".", ",")} %. Tienen que sumar 100 %.`, `v-${g.personas[0].id}`);
  if (v.modo === "cantidades" && suma !== importe) throw new Falta(`Las partes suman ${L.euros(suma)}, pero el gasto es de ${L.euros(importe)}.`, `v-${g.personas[0].id}`);
  if (v.modo === "partes" && !suma) throw new Falta("Pon cuántas partes le tocan a cada uno.", `v-${g.personas[0].id}`);
  poner("gastosGrupo", { id: F.clave.startsWith("nuevo-") ? nuevoId() : F.clave, grupoId: g.id, nombre, importe, fecha: f, pagadores, reparto });
  return { ruta: enlace("grupo", g.id), mensaje: "Guardado.", atras: true };
}

/* ============================================================ */

export const GUARDAR = { nuevo: guardarNuevo, pago: guardarPago, concepto: guardarConcepto, bien: guardarBien, proyecto: guardarProyecto, gasto: guardarGasto, grupo: guardarGrupo, gastoGrupo: guardarGastoGrupo };

/* Repinta el formulario con lo que llevas escrito. Devuelve la pantalla nueva. */
export function refrescar(nombre) {
  recoger();
  if (F.tipo === "nuevo") {
    if (nombre === "bienId") F.v.conceptoId = "";
    if (nombre === "tipo") F.v.conceptoId = "";
    prepararNuevo(nombre === "tipo" || nombre === "bienId");
  }
  if (F.tipo === "gastoGrupo" && nombre === "modo") repartoInicial();
}

/* Al cambiar la forma de repartir se empieza a partes iguales, para retocar solo lo que haga falta. */
function repartoInicial() {
  const v = F.v;
  const personas = uno("grupos", v.grupoId).personas;
  const iguales = L.prorratear(v.modo === "porcentaje" ? 10000 : L.leerImporte(v.importe) || 0, personas.map(() => 1));
  personas.forEach((p, i) => {
    v[`en-${p.id}`] = true;
    v[`v-${p.id}`] = v.modo === "partes" ? "1" : v.modo === "igual" ? "" : L.importeCampo(iguales[i]);
  });
}
export function tocarProxima() { recoger(); F.tocada = true; }
export function tocarSalda() { recoger(); F.saldaTocada = true; F.tocada = false; prepararNuevo(false); }
