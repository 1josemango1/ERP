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

const conArchivo = (ref, id) => (lista("archivos", (a) => a.ref === ref && a.refId === id).length ? "con archivo" : "");

/* La línea de tiempo: pasado arriba, hoy en medio y lo próximo abajo. */
export function linea(filas) {
  return `<ol class="linea">${filas.map((f) => {
    if (f.clase === "hoy") return `<li class="hoy"><span class="cuando">Hoy</span><span class="via"><i></i></span><span class="que cosa">${esc(L.fechaLarga(f.fecha).replace(/ de \d+$/, ""))}</span></li>`;
    let sub = f.sub;
    let destino = "";
    if (f.pago) {
      const p = f.pago;
      destino = enlace("pago", p.id);
      sub = [p.noSuma ? "No suma al total" : p.domiciliado === true ? "Domiciliado" : p.domiciliado === false ? "Lo pagaste tú" : "", p.km ? `${Number(p.km).toLocaleString("es-ES")} km` : "", p.estimado ? "importe estimado" : "", conArchivo("pagos", p.id)].filter(Boolean).join(", ");
    } else if (f.concepto) {
      destino = enlace("concepto", f.concepto.id);
      if (f.resumen) sub = f.resumen;
      else {
        const limite = L.limiteCancelar(f.concepto, hoy());
        const plazo = f.clase === "rojo" ? `${L.textoVencido(f.concepto)} ${L.textoPlazo(f.concepto, f.estado, hoy())}` : f.clase === "naranja" ? (f.estado.dias === 0 ? (f.estado.soloMes ? "Este mes" : "Hoy") : `En ${L.plural(f.estado.dias, "día", "días")}`) : "";
        const como = f.concepto.domiciliado === true ? "domiciliado" : f.concepto.tipo === "itv" ? "pide cita" : f.concepto.domiciliado === false ? "lo pagas tú" : "";
        sub = [plazo, limite && f.clase !== "rojo" ? `cancela antes del ${L.fechaCorta(limite, "dia", hoy())}` : como].filter(Boolean).join(", ");
        sub = sub.charAt(0).toUpperCase() + sub.slice(1);
      }
    } else if (f.gasto) destino = enlace("gasto", f.gasto.id);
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

export const nivelesDe = (modulo) => {
  const v = L.vencimientos(E.D, hoy(), (c) => E.D.bienes[c.bienId].modulo === modulo);
  const malos = v.map((x) => x.estado.nivel).filter((n) => n === "rojo" || n === "naranja");
  return malos.length ? malos.slice(0, 4) : v.length ? ["verde"] : [];
};
export const puntos = (niveles) => (niveles.length ? `<span class="puntos">${niveles.map(punto).join("")}</span>` : "");

export function marco(vista) {
  const actual = (c) => (vista.barra === c ? 'aria-current="page"' : "");
  const anadir = vista.anadir || "#/nuevo";
  return `<div class="app">
    ${E.demo ? '<div class="demo"><span>Datos de ejemplo: nada se guarda</span>' + (E.soloEjemplo ? "" : '<button type="button" data-accion="salir-demo">Salir</button>') + "</div>" : ""}
    <nav class="lateral" aria-label="Menú">
      <a href="#/inicio" aria-label="Inicio">${marca()}</a>
      ${PESTANAS.map(([c, t, i]) => `<a class="punto-menu" href="#/${c}" ${vista.menu ? "" : actual(c)}>${ic(i, 22)}<span class="crece">${t}</span></a>`).join("")}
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
