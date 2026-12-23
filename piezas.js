/* ============================================================
   Piezas que se repiten en las pantallas.
   Todo texto que venga de tus datos pasa por esc() antes de pintarse.
   ============================================================ */

import * as L from "./logica.js";
import { ic, dibujo, marca } from "./dibujos.js";
import { E, uno, lista, hoy } from "./estado.js";

const CAMBIOS = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => CAMBIOS[c]);
export const enlace = (...partes) => "#/" + partes.map((p) => encodeURIComponent(p)).join("/");

/* Resalta el «ATT» dentro de un texto que ya ha pasado por esc(). */
export const conAtt = (t) => t.replace(L.ATT, `<em class="atento">${L.ATT}</em>`);
export const punto = (nivel) => `<i class="punto ${nivel || ""}" aria-hidden="true"></i>`;
const NIVELES = { rojo: "caducado", naranja: "se acerca", verde: "al día", gris: "sin fecha" };
export const nivelTexto = (nivel) => `<span class="oculto">${NIVELES[nivel] || ""}: </span>`;

export function cabecera(titulo, o = {}) {
  return `<header class="cab ${o.clara ? "clara" : ""}">
    ${o.volver || o.derecha || o.izquierda ? `<div class="cab-arriba">${o.volver ? `<a class="redondo volver" href="${o.volver}" data-accion="volver" aria-label="Volver">${ic("volver")}</a>` : o.izquierda || "<span></span>"}<span class="fin" ${o.enlace ? 'style="margin-right:0"' : ""}>${o.derecha || ""}</span></div>` : ""}
    <h1 tabindex="-1">${titulo}</h1>
    ${o.sub ? `<p class="sub">${o.sub}</p>` : ""}
    ${o.extra || ""}
  </header>`;
}

export const bloque = (titulo, derecha, contenido) => `<section class="bloque"><div class="titulo-fila"><h2 class="titulo2">${titulo}</h2><span>${derecha || ""}</span></div>${contenido}</section>`;

/* Foto si la hay; si no, el dibujo. Las fotos se cargan después, descifradas. */
export function imagenDe(bien, ancho) {
  const foto = bien.foto && uno("archivos", bien.foto);
  return foto
    ? `<div class="${ancho ? "portada con-foto" : "imagen con-foto"}" data-foto="${esc(foto.id)}"></div>`
    : `<div class="${ancho ? "portada" : "imagen"}">${dibujo(bien.dibujo, ancho)}</div>`;
}

export function barras(columnas, o = {}) {
  const mayor = Math.max(1, ...columnas.map((c) => c.v || 0));
  return `<div class="barras ${o.finas ? "finas" : ""}" role="img" aria-label="${esc(o.titulo || "")}: ${esc(columnas.map((c) => `${c.nombre || c.t} ${L.euros(c.v)}`).join(", "))}">${columnas.map((c) => `<span class="col ${c.ahora ? "ahora" : ""}">${o.cifras ? `<span>${esc(L.euros(c.v, { redondo: true }).replace(/\s€/, ""))}</span>` : ""}<i style="height:${Math.round(((Math.max(0, c.v) || 0) / mayor) * (o.alto || 56))}px"></i><span>${esc(c.t)}</span></span>`).join("")}</div>`;
}

export const medidor = (titulo, valor, parte, o = {}) => `<div class="medidor ${o.pasado ? "pasado" : ""}"><span><span>${titulo}</span><span>${valor}</span></span><i><i style="width:${Math.max(0, Math.min(100, Math.round(parte * 100)))}%"></i></i></div>`;

/* ---------- Calendarios ---------- */

/* Una cosa del calendario: pagada (con su marca), caducada, que se acerca o que va con tiempo. */
export function hito(x, o = {}) {
  const c = x.concepto;
  const nivel = x.clase || x.estado.nivel;
  const titulo = x.titulo || L.nombreConcepto(c);
  const hecho = nivel === "hecho";
  const importe = x.importe === undefined ? (c ? c.importe ?? null : null) : x.importe;
  const dia = x.prec === "dia" ? `${Number(x.fecha.slice(8))} ${L.MESES_CORTOS[Number(x.fecha.slice(5, 7)) - 1]}` : "";
  const cuando = o.conAnio ? `${L.MESES_CORTOS[Number(x.fecha.slice(5, 7)) - 1]} ${L.anioDe(x.fecha)}` : dia;
  const cuanto = importe === null ? (hecho ? "sin importe" : "") : L.euros(importe);
  const lineas = hecho ? [cuanto] : o.sinImporte ? [cuando] : [cuando, cuanto];
  /* Lo que no se paga solo lleva su marca, para estar atento. */
  const att = !hecho && c && L.pideAtencion(c);
  const completo = [titulo, hecho ? "pagado" : NIVELES[nivel], att ? L.ATT : "", x.prec === "anio" ? String(L.anioDe(x.fecha)) : x.prec === "mes" ? `${L.MESES[Number(x.fecha.slice(5, 7)) - 1]} de ${L.anioDe(x.fecha)}` : L.fechaLarga(x.fecha), importe === null ? "" : `${x.pago && x.pago.estimado ? "unos " : ""}${L.euros(importe)}`].filter(Boolean).join(", ");
  return `<a class="hito ${nivel}" href="${hecho ? enlace("pago", x.pago.id) : enlace("concepto", c.id)}" title="${esc(completo)}" aria-label="${esc(completo)}"><b>${hecho ? ic("bien", 14) : ""}${esc(titulo)}</b>${att ? `<i class="att" aria-hidden="true">!</i>` : ""}<span>${lineas.filter(Boolean).map((t) => `<span>${esc(t)}</span>`).join("")}</span></a>`;
}

export const leyenda = (conHecho) => `<p class="leyenda">${conHecho ? '<span><i class="hecho"></i>Pagado</span>' : ""}<span><i class="rojo"></i>Caducado</span><span><i class="naranja"></i>Se acerca</span><span><i class="verde"></i>Con tiempo</span><span><i class="att">!</i>${L.ATT}</span></p>`;

/* Los meses de izquierda a derecha y una fila por vehículo o casa. "grupos": [[título, bienes]]. */
export function calendarioMeses(grupos) {
  const h = hoy();
  const cal = L.calendarioMeses(E.D, h, grupos.flatMap(([, b]) => b));
  const mesHoy = h.slice(0, 7);
  const nombre = (m) => L.MESES_CORTOS[Number(m.slice(5)) - 1];
  const columnas = cal.meses.length + (cal.hayLuego ? 1 : 0);
  const fila = ({ bien, celdas, seguidos, luego }) => {
    const nada = !luego.length && !seguidos.length && Object.values(celdas).every((l) => !l.length);
    const cabeza = `<th scope="row" ${seguidos.length ? 'rowspan="2"' : ""}><a href="${enlace("bien", bien.id)}">${imagenDe(bien)}<span>${esc(bien.nombre)}</span></a></th>`;
    if (nada) return `<tr>${cabeza}<td colspan="${columnas}"><a class="sin-nada" href="#/nuevo?bien=${encodeURIComponent(bien.id)}">Sin fechas todavía. Añadir</a></td></tr>`;
    return `<tr>${cabeza}${cal.meses.map((m) => `<td class="${m === mesHoy ? "ahora" : ""}">${celdas[m].map((x) => hito(x, { sinImporte: true, conAnio: m !== x.fecha.slice(0, 7) })).join("")}</td>`).join("")}${cal.hayLuego ? `<td class="luego">${luego.map((x) => hito(x, { sinImporte: true, conAnio: true })).join("")}</td>` : ""}</tr>${seguidos.length ? `<tr class="seguido"><td colspan="${columnas}">${seguidos.map((c) => `<a class="franja" href="${enlace("concepto", c.id)}"><span>${esc(L.nombreConcepto(c))}, ${c.cada === 1 ? "cada mes" : "cada 2 meses"}</span></a>`).join("")}</td></tr>` : ""}`;
  };
  let i = 0;
  return `<div class="meses-caja" tabindex="0" role="region" aria-label="Calendario de vencimientos por meses"><table class="meses" style="--columnas:${columnas}">
    <colgroup><col class="nombre">${cal.meses.map(() => "<col>").join("")}${cal.hayLuego ? "<col>" : ""}</colgroup>
    <thead><tr><th><span class="oculto">Nombre</span></th>${cal.meses.map((m, n) => `<th scope="col" class="${m === mesHoy ? "ahora" : ""}"><span>${nombre(m)}</span><small>${m === mesHoy ? `hoy, ${Number(h.slice(8))}` : n === 0 || m.endsWith("-01") ? m.slice(0, 4) : ""}</small></th>`).join("")}${cal.hayLuego ? '<th scope="col"><span>luego</span><small></small></th>' : ""}</tr></thead>
    ${grupos.map(([titulo, bienes]) => { const suyas = cal.filas.slice(i, i + bienes.length); i += bienes.length; return `<tbody>${titulo ? `<tr class="grupo"><th colspan="${columnas + 1}" scope="rowgroup"><span>${titulo}</span></th></tr>` : ""}${suyas.map(fila).join("")}</tbody>`; }).join("")}
  </table></div>${leyenda()}`;
}

/* El año en doce casillas, como un calendario de pared. */
export function calendarioAnio(bien, anio) {
  const h = hoy();
  const cal = L.calendarioAnio(E.D, bien.id, anio, h);
  const mesHoy = anio === L.anioDe(h) ? Number(h.slice(5, 7)) - 1 : -1;
  const luego = L.vencimientos(E.D, h, (c) => c.bienId === bien.id).filter((v) => L.anioDe(v.concepto.proximo) > Math.max(anio, L.anioDe(h) + 1) && anio >= L.anioDe(h));
  return `<ol class="anio">${cal.meses.map((l, i) => `<li class="mes ${i === mesHoy ? "ahora" : ""} ${l.length ? "" : "libre"}"><h3><span aria-hidden="true">${L.MESES_CORTOS[i]}</span><span class="oculto">${L.MESES[i]}</span>${i === mesHoy ? `<small>hoy, ${Number(h.slice(8))}</small>` : ""}</h3>${l.map((x) => hito(x)).join("")}</li>`).join("")}</ol>
    ${cal.sinMes.length ? `<div class="aparte"><b>Sin mes</b>${cal.sinMes.map((x) => hito(x)).join("")}</div>` : ""}
    ${luego.length ? `<div class="aparte"><b>Más adelante</b>${luego.map((v) => hito({ concepto: v.concepto, fecha: v.concepto.proximo, prec: v.concepto.prec || "dia", estado: v.estado }, { conAnio: true, sinImporte: true })).join("")}</div>` : ""}
    ${leyenda(true)}`;
}

/* La línea de tiempo de proyectos y SplitGastos: pasado arriba, hoy en medio y lo próximo abajo. */
export function linea(filas) {
  return `<ol class="linea">${filas.map((f) => {
    if (f.clase === "hoy") return `<li class="hoy"><span class="cuando">Hoy</span><span class="via"><i></i></span><span class="que cosa">${esc(L.fechaLarga(f.fecha).replace(/ de \d+$/, ""))}</span></li>`;
    const sub = f.sub;
    let destino = "";
    if (f.gasto) destino = enlace("gasto", f.gasto.id);
    else if (f.compartido) destino = enlace("gasto-grupo", f.compartido.id);
    else if (f.grupo) destino = enlace("grupo", f.grupo.id);
    const etiqueta = destino ? "a" : "span";
    const cuanto = f.sinImporte ? "" : f.importe === null || f.importe === undefined ? (f.clase === "hecho" ? "<small>sin importe</small>" : "") : esc(L.euros(f.importe));
    return `<li class="${f.clase}"><span class="cuando">${esc(f.fecha ? L.fechaLinea(f.fecha, f.prec) : "")}${f.fecha && f.anioFuera ? `<br>${L.anioDe(f.fecha)}` : ""}</span><span class="via"><i></i></span><${etiqueta} class="cosa" ${destino ? `href="${destino}"` : ""}><span class="que"><b>${NIVELES[f.clase] && f.clase !== "verde" ? nivelTexto(f.clase) : ""}${esc(f.titulo)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</span><span class="cuanto">${cuanto}</span></${etiqueta}></li>`;
  }).join("")}</ol>`;
}

export function filaArchivo(a) {
  return `<li><button type="button" class="fila" data-accion="ver-archivo" data-id="${esc(a.id)}"><span class="icono">${ic(a.mime === "application/pdf" ? "documento" : "imagen")}</span><span class="crece"><b>${esc(a.titulo || a.nombre)}</b><span>${esc(L.fechaCorta(a.fecha, "dia", hoy()))}, ${a.mime === "application/pdf" ? "PDF" : "foto"}${a.subido || E.demo ? "" : ", pendiente de subir"}</span></span>${ic("siguiente", 20)}</button></li>`;
}

const PESTANAS = [["inicio", "Inicio", "inicio"], ["avisos", "Avisos", "campana"], ["archivos", "Archivos", "documento"], ["totales", "Totales (€)", "totales"]];
const MENU = [["flota", "Flota", "coche"], ["casa", "Casa", "casa"], ["personal", "Personal", "persona"], ["proyectos", "Proyectos", "carpeta"], ["split", "SplitGastos", "repartir"]];

export const nivelesDe = (modulo, todos) => {
  const v = L.vencimientos(E.D, hoy(), (c) => E.D.bienes[c.bienId].modulo === modulo);
  const malos = v.map((x) => x.estado.nivel).filter((n) => n === "rojo" || n === "naranja");
  return malos.length ? malos.slice(0, todos ? undefined : 4) : v.length ? ["verde"] : [];
};
export const puntos = (niveles) => (niveles.length ? `<span class="puntos">${niveles.map(punto).join("")}</span>` : "");

export function marco(vista) {
  const actual = (c) => (vista.barra === c ? 'aria-current="page"' : "");
  const anadir = vista.anadir || "#/nuevo";
  return `<div class="app">
    ${E.demo ? '<div class="demo"><span>Datos de ejemplo: nada se guarda</span>' + (E.soloEjemplo ? "" : '<button type="button" data-accion="salir-demo">Salir</button>') + "</div>" : ""}
    <nav class="lateral" aria-label="Menú">
      <a href="#/inicio" aria-label="Inicio">${marca()}</a>
      ${[...PESTANAS.slice(0, 2), ["calendario", "Calendario", "calendario"], ...PESTANAS.slice(2)].map(([c, t, i]) => `<a class="punto-menu" href="#/${c}" ${vista.menu ? "" : actual(c)}>${ic(i, 22)}<span class="crece">${t}</span></a>`).join("")}
      <hr>
      ${MENU.map(([c, t, i]) => `<a class="punto-menu" href="#/${c}" ${vista.menu === c ? 'aria-current="page"' : ""}>${ic(i, 22)}<span class="crece">${t}</span>${["flota", "casa", "personal"].includes(c) ? puntos(nivelesDe(c).filter((n) => n !== "verde")) : ""}</a>`).join("")}
      <hr>
      <a class="punto-menu" href="#/ajustes" ${vista.menu === "ajustes" ? 'aria-current="page"' : ""}>${ic("ajustes", 22)}<span class="crece">Ajustes</span></a>
      ${E.demo ? "" : `<button type="button" class="punto-menu texto-azul" style="padding:0 12px" data-accion="bloquear">${ic("candado", 22)}Bloquear</button>`}
      <a class="boton" href="${anadir}">${ic("mas", 20)}Añadir</a>
    </nav>
    <div class="contenido"><main class="pantalla ${vista.sinBarra ? "sin-barra" : ""}">${vista.html}</main></div>
    ${vista.sinBarra ? "" : `<nav class="barra" aria-label="Secciones">${PESTANAS.map(([c, t]) => `<a href="#/${c}" ${actual(c)}>${t}</a>`).join("")}<a class="anadir" href="${anadir}" aria-label="Añadir">${ic("mas", 26)}</a></nav>`}
  </div>`;
}
