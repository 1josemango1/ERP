/* ============================================================
   Pantallas de consulta. Cada función devuelve lo que hay que pintar.
   ============================================================ */

import * as L from "./logica.js";
import { ic, marca, matrioska, letras, grande } from "./dibujos.js";
import { E, uno, lista, archivosDe, hoy } from "./estado.js";
import { anioPendiente } from "./informe.js";
import { esc, enlace, punto, conAtt, nivelTexto, cabecera, bloque, imagenDe, barras, medidor, linea, filaArchivo, nivelesDe, calendarioMeses, calendarioAnio } from "./piezas.js";

/* "Seguro de Casa ciudad", pero solo "Renta" en la ficha personal. */
export const tituloAviso = (c, bien) => (bien.modulo === "personal" ? L.nombreConcepto(c) : `${L.nombreConcepto(c)} de ${bien.nombre}`);
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const porNombre = (a, b) => (a.orden || 99) - (b.orden || 99) || a.nombre.localeCompare(b.nombre, "es");
export const bienesDe = (modulo, vendidos) => lista("bienes", (b) => b.modulo === modulo && (b.estado === "vendido") === Boolean(vendidos)).sort(porNombre);
const noExiste = () => ({ titulo: "No encontrado", barra: "inicio", html: `${cabecera("Esto ya no está", { volver: "#/inicio" })}<div class="cuerpo"><p>Puede que lo hayas borrado, aquí o en tu otro móvil.</p><a class="boton" href="#/inicio">Ir al inicio</a></div>` });

/* Lo que está activo pero no puede avisar porque no tiene fecha. */
const sinFecha = (bienId) => lista("conceptos", (c) => !c.fin && !c.proximo && L.bienActivo(E.D.bienes[c.bienId]) && (!bienId || c.bienId === bienId));
const filaSinFecha = (c, conBien) => `<li><a class="fila" href="${enlace("editar-concepto", c.id)}">${punto("")}<span class="crece"><b>${esc(conBien ? tituloAviso(c, E.D.bienes[c.bienId]) : L.nombreConcepto(c))}</b><span>Ponle fecha para que te avise</span></span>${ic("siguiente", 20)}</a></li>`;

/* ---------- Inicio ---------- */

export function fraseAvisos(rojos, naranjas) {
  if (rojos && naranjas) return `${L.plural(rojos, "caducado", "caducados")} y ${naranjas} que se ${naranjas === 1 ? "acerca" : "acercan"}`;
  if (rojos) return `${L.plural(rojos, "caducado", "caducados")}`;
  if (naranjas) return `${L.plural(naranjas, "aviso que se acerca", "avisos que se acercan")}`;
  if (sinFecha().length) return `${sinFecha().length === 1 ? "Falta" : "Faltan"} ${L.plural(sinFecha().length, "fecha", "fechas")} por poner`;
  return lista("conceptos").length ? "Todo al día" : "Empieza añadiendo tu primer gasto";
}

function estadoNube() {
  const n = E.nube;
  if (E.demo) return "";
  if (n.estado === "error") return `<a class="caja rojo" href="#/ajustes">${ic("alerta")}<span class="crece"><b>OneDrive no se ha podido actualizar.</b> ${esc(n.mensaje)}</span></a>`;
  if (n.estado === "reconectar") return `<button type="button" class="caja" data-accion="conectar">${ic("nube")}<span class="crece">${E.local.pendiente ? "<b>Tienes cambios sin subir.</b> " : ""}Toca para volver a conectar OneDrive.</span>${ic("siguiente", 20)}</button>`;
  if (n.estado === "desconectada") return `<a class="caja" href="#/ajustes">${ic("nube")}<span class="crece"><b>Tus datos solo están en este dispositivo.</b> Conecta OneDrive para tener copia y verlos en otro móvil.</span>${ic("siguiente", 20)}</a>`;
  return "";
}

export function vInicio() {
  const h = hoy();
  const v = L.vencimientos(E.D, h).filter((x) => x.estado.nivel === "rojo" || x.estado.nivel === "naranja");
  const rojos = v.filter((x) => x.estado.nivel === "rojo").length;
  const tarjetas = v.slice(0, 2).map(({ concepto: c, bien, estado }) => {
    const domiciliado = c.domiciliado === true;
    return `<div class="aviso-tarjeta">${punto(estado.nivel)}<a class="crece" href="${enlace("concepto", c.id)}"><b>${nivelTexto(estado.nivel)}${esc(tituloAviso(c, bien))}</b><span>${conAtt(esc(L.detalleAviso(c, estado, h)))}</span></a><a class="boton suave pequeno" href="${domiciliado ? enlace("concepto", c.id) : `#/nuevo?concepto=${encodeURIComponent(c.id)}`}">${domiciliado ? "Ver" : L.tipoDe(c.tipo).fem ? "Hecha" : "Hecho"}</a></div>`;
  }).join("");
  const saldo = lista("grupos").reduce((t, g) => t + L.resumenGrupo(E.D, g).miSaldo, 0);
  /* El globo del icono: cuántas cosas hay caducadas (rojo) y cuántas se acercan (naranja). */
  const globos = (m) => {
    const n = nivelesDe(m, true);
    const de = (nivel, uno, varios) => { const k = n.filter((x) => x === nivel).length; return k ? `<i class="${nivel}">${k}<span class="oculto"> ${k === 1 ? uno : varios}</span></i>` : ""; };
    const todo = de("rojo", "caducado", "caducados") + de("naranja", "se acerca", "se acercan");
    return todo ? `<span class="globos">${todo}</span>` : "";
  };
  const app = (ruta, titulo, extra = "") => `<li><a class="app-icono" href="#/${ruta}"><span class="figura">${grande(ruta)}${extra}</span><b>${titulo}</b></a></li>`;
  const candado = E.demo ? "" : `<button type="button" class="redondo" data-accion="bloquear" aria-label="Bloquear la app">${ic("candado", 21)}</button>`;
  return {
    titulo: "Inicio", barra: "inicio",
    html: `<header class="cab"><div class="cab-arriba solo-movil" style="margin-bottom:14px">${marca()}<span class="fin"><a class="redondo" href="#/ajustes" aria-label="Ajustes">${ic("ajustes", 22)}</a>${candado}</span></div>
      <h1 tabindex="-1">${fraseAvisos(rojos, v.length - rojos)}</h1>
      ${tarjetas ? `<div class="tarjetas-inicio" style="margin-top:18px">${tarjetas}</div>` : ""}
      ${v.length > 2 ? `<a class="enlace" style="margin-bottom:-14px" href="#/avisos">Ver los ${v.length} avisos ${ic("siguiente", 18)}</a>` : !v.length && sinFecha().length ? `<a class="enlace" style="margin-bottom:-14px" href="#/avisos">Ver cuáles ${ic("siguiente", 18)}</a>` : ""}
    </header>
    <div class="cuerpo inicio">
      ${E.aviso ? `<div class="caja naranja">${ic("alerta")}<span class="crece">${esc(E.aviso)}</span><button type="button" class="redondo" style="margin:-8px" data-accion="cerrar-aviso" aria-label="Entendido">${ic("cerrar", 20)}</button></div>` : ""}
      ${estadoNube()}
      <ul class="rejilla">
        ${app("flota", "Flota", globos("flota"))}
        ${app("casa", "Casa", globos("casa"))}
        ${app("personal", "Personal", globos("personal"))}
        ${app("proyectos", "Proyectos")}
        ${app("split", "SplitGastos", saldo ? `<span class="globos"><i class="${saldo > 0 ? "azul" : "oscuro"}"><span class="oculto">${saldo > 0 ? "Te deben" : "Debes"} </span>${esc(L.euros(saldo, { signo: true, redondo: Math.abs(saldo) >= 100 }))}</i></span>` : "")}
        ${app("calendario", "Calendario")}
      </ul>
      ${anioPendiente() ? `<div class="caja">${ic("documento")}<a class="crece" href="#/informe/${anioPendiente()}"><b>Ya puedes enviar el informe de ${anioPendiente()}</b></a><button type="button" class="redondo" style="margin:-8px" data-accion="informe-callar" data-anio="${anioPendiente()}" aria-label="Ahora no">${ic("cerrar", 20)}</button></div>` : ""}
    </div>`
  };
}

/* ---------- Avisos ---------- */

const FILTROS = { todos: ["Todos", () => true], seguros: ["Seguros", (c) => c.tipo === "seguro"], impuestos: ["Impuestos", (c) => ["impuesto", "ibi", "basuras", "ser", "renta"].includes(c.tipo)], itv: ["ITV", (c) => c.tipo === "itv"], otros: ["Otros", (c) => !["seguro", "impuesto", "ibi", "basuras", "ser", "renta", "itv"].includes(c.tipo)] };

export function filaVencimiento({ concepto: c, bien, estado }, conBien = true) {
  const h = hoy();
  const color = estado.nivel === "rojo" ? "t-rojo" : estado.nivel === "naranja" ? "t-naranja" : "";
  return `<li><a class="fila" href="${enlace("concepto", c.id)}">${punto(estado.nivel)}<span class="crece"><b>${esc(conBien ? tituloAviso(c, bien) : L.nombreConcepto(c))}</b><span>${conAtt(esc([L.detalleAviso(c, estado, h, true), c.importe !== null && c.importe !== undefined ? `${c.estimado ? "unos " : ""}${L.euros(c.importe)}` : ""].filter(Boolean).join(", ").replace(/^./, (x) => x.toUpperCase())))}</span></span><span class="dcha"><b class="${color}">${esc(estado.nivel === "verde" ? mayus(L.textoPlazo(c, estado, h)) : L.textoPlazo(c, estado, h))}</b></span></a></li>`;
}

export function vAvisos(filtro = "todos") {
  const f = FILTROS[filtro] ? filtro : "todos";
  const v = L.vencimientos(E.D, hoy(), FILTROS[f][1]);
  const de = (n) => v.filter((x) => x.estado.nivel === n);
  const sueltos = sinFecha().filter(FILTROS[f][1]);
  const seccion = (t, l) => (l.length ? bloque(t, String(l.length), `<ul class="lista">${l.map((x) => filaVencimiento(x)).join("")}</ul>`) : "");
  return {
    titulo: "Avisos", barra: "avisos",
    html: `${cabecera("Avisos", { extra: `<div class="chips desliza" style="margin-top:16px" role="group" aria-label="Filtrar">${Object.entries(FILTROS).map(([k, [t]]) => `<a class="chip" role="button" href="#/avisos/${k}" aria-pressed="${k === f}">${t}</a>`).join("")}</div>` })}
      <div class="cuerpo">${v.length || sueltos.length ? seccion("Caducado", de("rojo")) + seccion("Se acerca", de("naranja")) + (sueltos.length ? bloque("Sin fecha", String(sueltos.length), `<ul class="lista">${sueltos.map((c) => filaSinFecha(c, true)).join("")}</ul>`) : "") + seccion("Más adelante", de("verde")) + `<a class="boton borde" href="#/movil">${ic("campana", 22)}Avisos en el móvil</a>` : `<div class="vacio"><b>No hay nada pendiente aquí</b><span>Cuando añadas un seguro, un impuesto o una ITV, te avisaré antes de que venza.</span><a class="boton" href="#/nuevo">Añadir</a></div>`}</div>`
  };
}

/* ---------- Calendario de todo ---------- */

export function vCalendario() {
  const grupos = Object.entries(L.MODULOS).map(([m, { nombre }]) => [nombre, bienesDe(m)]).filter(([, b]) => b.length);
  return {
    titulo: "Calendario", barra: "calendario",
    html: `${cabecera("Calendario", { volver: "#/inicio", sub: "Lo que toca en los próximos 12 meses" })}<div class="cuerpo"><section>${calendarioMeses(grupos)}</section><a class="boton borde" href="#/movil">${ic("campana", 22)}Avisos en el móvil</a></div>`
  };
}

/* ---------- Totales (€) ---------- */

function selectorAnio(anio, lista_, ruta) {
  const i = lista_.indexOf(anio);
  const b = (n, girado, t) => (n === undefined ? `<span class="redondo" style="opacity:.25">${girado ? `<span class="girado">${ic("siguiente", 20)}</span>` : ic("siguiente", 20)}</span>` : `<a class="redondo ${girado ? "girado" : ""}" href="${ruta(n)}" data-accion="reemplazar" aria-label="${t}">${ic("siguiente", 20)}</a>`);
  return `<span class="anios">${b(lista_[i - 1], true, "Año anterior")}<b>${anio}</b>${b(lista_[i + 1], false, "Año siguiente")}</span>`;
}

function comparar(anio, t) {
  const antes = L.totales(E.D, anio - 1);
  if (!antes.n) return "";
  const h = hoy();
  if (anio === L.anioDe(h) && !antes.sinMes) {
    const mismo = L.totales(E.D, anio - 1, `${anio - 1}${h.slice(4) === "-02-29" ? "-02-28" : h.slice(4)}`).total;
    const d = t.total - mismo;
    return d === 0 ? `Lo mismo que a estas alturas de ${anio - 1}` : `${L.euros(Math.abs(d), { redondo: true })} ${d > 0 ? "más" : "menos"} que a estas alturas de ${anio - 1}`;
  }
  const d = t.total - antes.total;
  return d === 0 ? `Lo mismo que en ${anio - 1}` : `${L.euros(Math.abs(d), { redondo: true })} ${d > 0 ? "más" : "menos"} que en ${anio - 1}`;
}

export function vTotales(anioTexto) {
  const h = hoy();
  const todos = L.anios(E.D, h);
  const anio = todos.includes(Number(anioTexto)) ? Number(anioTexto) : L.anioDe(h);
  const t = L.totales(E.D, anio);
  const base = Math.max(1, t.total);
  const proyectos = L.totalProyectos(E.D, anio);
  const grupos = Object.entries(t.grupos).filter(([, v]) => v).sort((a, b) => b[1] - a[1]);
  const mesActual = anio === L.anioDe(h) ? Number(h.slice(5, 7)) - 1 : -1;
  return {
    titulo: "Totales (€)", barra: "totales", suave: true,
    html: `<header class="cab"><div class="cab-arriba"><h1 tabindex="-1" style="font-size:19px;letter-spacing:0">Totales (€)</h1>${selectorAnio(anio, todos, (n) => `#/totales/${n}`)}</div>
      <b class="cifra" style="margin-top:6px">${esc(L.euros(t.total))}</b><p class="sub">${esc(comparar(anio, t) || (t.n ? `en ${L.plural(t.n, "pago", "pagos")}` : `Sin pagos en ${anio}`))}</p>
      ${t.n ? `<div style="margin-top:10px">${barras(t.meses.map((v, i) => ({ v, t: "EFMAMJJASOND"[i], nombre: L.MESES[i], ahora: i === mesActual })), { finas: true, alto: 100, titulo: `Pagos por mes en ${anio}` })}</div>` : ""}
    </header>
    <div class="cuerpo">${t.n || proyectos ? `<a class="boton" href="#/informe/${anio}">${ic("enviar", 20)}Enviar informe de ${anio}</a>` : ""}${t.n ? `<div class="dos"><div>
      <section class="tarjeta"><h2 class="titulo2">Por módulo</h2>${Object.entries(t.modulos).map(([m, v]) => medidor(L.MODULOS[m].nombre, esc(L.euros(v)), v / base)).join("")}</section>
      ${proyectos ? `<a class="tarjeta" style="flex-direction:row;justify-content:space-between" href="#/proyectos"><b>Proyectos, aparte</b><b>${esc(L.euros(proyectos))}</b></a>` : ""}</div><div>
      <section class="tarjeta"><h2 class="titulo2">Por tipo</h2>${grupos.map(([g, v]) => medidor(L.GRUPOS_TIPO[g], esc(L.euros(v)), v / base)).join("")}</section>
      ${t.estimado || t.sinMes || t.sinImporte ? `<p class="nota" style="padding:0 4px">${esc([t.estimado ? `${L.euros(t.estimado)} son importes estimados.` : "", t.sinMes ? `${L.euros(t.sinMes)} no tienen mes y no salen en el gráfico.` : "", t.sinImporte ? `${L.plural(t.sinImporte, "pago", "pagos")} sin importe.` : ""].filter(Boolean).join(" "))}</p>` : ""}
      <a class="tarjeta" style="flex-direction:row;justify-content:space-between;align-items:center" href="#/pagos/${anio}"><b>Ver los ${L.plural(t.n, "pago", "pagos")}</b>${ic("siguiente", 20)}</a></div></div>` : `<div class="vacio" style="background:#fff"><b>Todavía no hay pagos en ${anio}</b><span>Aquí verás cuánto gastas por mes, por módulo y por tipo.</span><a class="boton" href="#/nuevo">Añadir un pago</a>${proyectos ? `<a class="texto-azul" href="#/proyectos">Proyectos: ${esc(L.euros(proyectos))}</a>` : ""}</div>`}</div>`
  };
}

export function vPagos(anioTexto) {
  const anio = Number(anioTexto) || L.anioDe(hoy());
  const pagos = L.pagosDe(E.D, (p) => L.anioDe(p.fecha) === anio).sort((a, b) => b.fecha.localeCompare(a.fecha));
  return {
    titulo: `Pagos de ${anio}`, barra: "totales",
    html: `${cabecera(`Pagos de ${anio}`, { volver: `#/totales/${anio}`, sub: L.plural(pagos.length, "pago", "pagos") })}<div class="cuerpo"><ul class="lista">${pagos.map((p) => `<li><a class="fila" href="${enlace("pago", p.id)}"><span class="crece"><b>${esc(p.nombre || L.tipoDe(p.tipo).nombre)}</b><span>${esc(E.D.bienes[p.bienId].nombre)}, ${esc(L.fechaCorta(p.fecha, p.prec, hoy()))}${p.noSuma ? ", no suma" : ""}${p.estimado ? ", estimado" : ""}</span></span><span class="dcha"><b>${esc(L.euros(p.importe))}</b></span></a></li>`).join("")}</ul></div>`
  };
}

/* ---------- Archivos ---------- */

export function listaArchivos(busqueda = "") {
  const q = busqueda.trim().toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const grupos = new Map();
  lista("archivos", (a) => !a.foto).sort((a, b) => b.fecha.localeCompare(a.fecha)).forEach((a) => {
    const dueno = uno("bienes", a.bienId || "") || uno("proyectos", a.proyectoId || "") || uno("grupos", a.grupoId || "");
    const nombre = dueno ? dueno.nombre : "Otros";
    const texto = `${nombre} ${a.titulo || ""} ${a.nombre} ${a.fecha}`.toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (q && !q.split(/\s+/).every((p) => texto.includes(p))) return;
    grupos.set(nombre, [...(grupos.get(nombre) || []), a]);
  });
  if (!grupos.size) return `<div class="vacio"><b>${q ? "No he encontrado nada" : "Todavía no hay archivos"}</b><span>${q ? "Prueba con otra palabra: el coche, la casa o el año." : "Añade la póliza, el recibo o la factura al apuntar un pago y los tendrás aquí."}</span></div>`;
  return [...grupos].sort((a, b) => a[0].localeCompare(b[0], "es")).map(([n, l]) => bloque(esc(n), L.plural(l.length, "archivo", "archivos"), `<ul class="lista">${l.map(filaArchivo).join("")}</ul>`)).join("");
}

export function vArchivos() {
  const donde = E.demo ? "Son datos de ejemplo." : ["bien", "lista", "sincronizando"].includes(E.nube.estado) ? "Todo se guarda en tu OneDrive, en la carpeta de la app." : "De momento solo están en este dispositivo. Conecta OneDrive en Ajustes para tener copia.";
  return {
    titulo: "Archivos", barra: "archivos",
    html: `<header class="cab"><h1 tabindex="-1">Archivos</h1><label class="campo" style="margin-top:16px"><span class="oculto">Buscar archivos</span><input id="buscar" type="search" placeholder="Buscar póliza, recibo, factura" autocomplete="off" data-entrada="buscar" style="border:0;border-radius:26px;padding:0 20px"></label></header>
      <div class="cuerpo"><div id="resultados" style="display:flex;flex-direction:column;gap:22px">${listaArchivos()}</div><p class="nota">${donde}</p></div>`
  };
}

/* ---------- Flota y Casa ---------- */

/* Lo primero que quieres saber de cada uno. */
const PRINCIPALES = { flota: ["seguro", "impuesto", "itv"], casa: ["seguro", "ibi", "basuras"] };

function lineaEstado(bien) {
  const v = L.vencimientos(E.D, hoy(), (c) => c.bienId === bien.id);
  const falta = sinFecha(bien.id)[0];
  if (falta && !v.some((x) => ["rojo", "naranja"].includes(x.estado.nivel))) return { nivel: "", texto: `${L.nombreConcepto(falta)}: falta la fecha` };
  if (!v.length) return { nivel: "", texto: "Sin vencimientos" };
  const x = v.find((y) => y.estado.nivel === "rojo") || v.find((y) => y.estado.nivel === "naranja") || v[0];
  if (x.estado.nivel === "verde") return { nivel: "verde", texto: "Al día" };
  const n = L.nombreConcepto(x.concepto);
  if (x.estado.nivel === "rojo") return { nivel: "rojo", texto: `${n} ${L.textoVencido(x.concepto).toLowerCase()}` };
  const p = L.textoPlazo(x.concepto, x.estado, hoy());
  return { nivel: "naranja", texto: `${n} ${/^\d/.test(p) ? "en " : ""}${p}` };
}

function teja(bien) {
  const e = lineaEstado(bien);
  return `<a class="teja ${e.nivel === "rojo" ? "rojo" : ""}" href="${enlace("bien", bien.id)}">${imagenDe(bien)}<span class="texto"><b>${esc(bien.nombre)}</b><span class="${e.nivel === "rojo" ? "t-rojo" : ""}">${punto(e.nivel)}${esc(e.texto)}</span></span></a>`;
}

export function vModulo(modulo) {
  const m = L.MODULOS[modulo];
  const activos = bienesDe(modulo);
  const vendidos = bienesDe(modulo, true);
  const h = hoy();
  const anio = L.anioDe(h);
  const total = L.totales(E.D, anio).modulos[modulo];
  const suministros = lista("conceptos", (c) => c.tipo === "suministro" && activos.some((b) => b.id === c.bienId)).map((c) => {
    const pagos = L.pagosDe(E.D, (p) => p.conceptoId === c.id && L.anioDe(p.fecha) === anio && p.importe !== null && p.prec !== "anio");
    if (pagos.length < 2) return "";
    const meses = Array(12).fill(0);
    pagos.forEach((p) => { meses[Number(p.fecha.slice(5, 7)) - 1] += p.importe; });
    const suma = pagos.reduce((s, p) => s + p.importe, 0);
    const kwh = pagos.filter((p) => p.kwh);
    return bloque(`${esc(L.nombreConcepto(c))} de ${esc(E.D.bienes[c.bienId].nombre)}`, `${esc(L.euros(suma))} en ${anio}`, `<a href="${enlace("concepto", c.id)}" style="display:block">${barras(meses.map((v, i) => ({ v, t: "EFMAMJJASOND"[i], nombre: L.MESES[i], ahora: v > 0 && v >= 1.3 * (suma / pagos.length) })), { finas: true, alto: 80, titulo: "Recibos por mes" })}<p class="nota" style="margin-top:8px">Media de ${esc(L.euros(Math.round(suma / pagos.length)))}${kwh.length ? ` y ${Math.round(kwh.reduce((s, p) => s + Number(p.kwh), 0) / kwh.length)} kWh` : ""} por recibo</p></a>`);
  }).join("");
  return {
    titulo: m.nombre, barra: "inicio", menu: modulo,
    html: `${cabecera(m.nombre, { volver: "#/inicio", sub: `${esc(L.euros(total))} este año` })}
      <div class="cuerpo"><div class="tejas">${activos.map(teja).join("")}<a class="teja nueva" href="#/editar-bien/nuevo/${modulo}">${ic("mas", 28)}Añadir ${m.uno}</a></div>
      ${activos.length ? `<section class="bloque"><h2 class="titulo2">Calendario</h2>${calendarioMeses([["", activos]])}</section>` : ""}
      ${suministros}
      ${vendidos.length ? bloque(modulo === "casa" ? "Vendidas" : "Vendidos", "", `<ul class="lista">${vendidos.map((b) => `<li><a class="fila" href="${enlace("bien", b.id)}"><span class="crece"><b>${esc(b.nombre)}</b><span>${b.vendidoEl ? `Desde ${esc(L.fechaCorta(b.vendidoEl, "dia", h))}` : "Sin avisos"}</span></span>${ic("siguiente", 20)}</a></li>`).join("")}</ul>`) : ""}</div>`
  };
}

/* ---------- Ficha de un vehículo, una casa o lo personal ---------- */

function tresEstados(bien) {
  const v = L.vencimientos(E.D, hoy(), (c) => c.bienId === bien.id);
  const orden = PRINCIPALES[bien.modulo] || [];
  const elegidos = orden.map((t) => v.find((x) => x.concepto.tipo === t)).filter(Boolean);
  v.forEach((x) => { if (elegidos.length < 3 && !elegidos.includes(x)) elegidos.push(x); });
  /* Si algo urge y no está entre los tres, ocupa el sitio de uno que vaya con tiempo. */
  v.filter((x) => x.estado.nivel === "rojo" || x.estado.nivel === "naranja").forEach((x) => {
    if (elegidos.includes(x)) return;
    for (let i = elegidos.length - 1; i >= 0; i -= 1) if (elegidos[i].estado.nivel === "verde") { elegidos[i] = x; return; }
  });
  return elegidos.slice(0, 3).map(({ concepto: c, estado }) => `<a class="estado ${estado.nivel}" href="${enlace("concepto", c.id)}"><span>${punto(estado.nivel)}<span>${esc(L.nombreConcepto(c))}</span></span><b>${esc(estado.nivel === "rojo" ? L.textoVencido(c) : mayus(L.textoPlazo(c, estado, hoy())))}</b></a>`).join("");
}

function graficoAnios(filtro, titulo) {
  const mapa = L.porAnio(E.D, filtro);
  if (!mapa.size) return "";
  const este = L.anioDe(hoy());
  const ultimo = Math.max(este, ...mapa.keys());
  const primero = Math.max(Math.min(...mapa.keys()), ultimo - 5);
  const col = [];
  for (let a = primero; a <= ultimo; a += 1) col.push({ v: mapa.get(a) || 0, t: String(a), ahora: a === este });
  const antes = mapa.get(este - 1);
  return bloque(mapa.get(este) ? `${esc(L.euros(mapa.get(este)))} este año` : "Gasto por año", antes ? `${esc(L.euros(antes, { redondo: true }))} en ${este - 1}` : "", col.length > 1 ? barras(col, { cifras: true, titulo }) : "");
}

export function vBien(id, anioTexto) {
  const bien = uno("bienes", id);
  if (!bien) return noExiste();
  const h = hoy();
  const aniosBien = L.aniosFicha(E.D, bien, h);
  const anio = aniosBien.includes(Number(anioTexto)) ? Number(anioTexto) : aniosBien.includes(L.anioDe(h)) ? L.anioDe(h) : aniosBien[aniosBien.length - 1];
  const conAviso = L.vencimientos(E.D, h, (c) => c.bienId === id).filter((v) => ["rojo", "naranja"].includes(v.estado.nivel));
  const pestana = (a) => {
    const peor = conAviso.filter((v) => L.anioDe(v.concepto.proximo) === a).map((v) => v.estado.nivel).sort().pop();
    return `<a class="chip" role="button" href="${enlace("bien", id, a)}" data-accion="reemplazar" aria-pressed="${a === anio}">${a}${peor && a !== anio ? punto(peor) + nivelTexto(peor).replace(": ", "") : ""}</a>`;
  };
  const estados = bien.estado === "vendido" ? "" : tresEstados(bien);
  const sueltos = sinFecha(id);
  const archivos = lista("archivos", (a) => a.bienId === id && !a.foto).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const proyectos = lista("proyectos", (p) => p.bienId === id);
  const datos = [bien.matricula, bien.km ? `${Number(bien.km).toLocaleString("es-ES")} km` : "", bien.detalle, bien.desde ? `desde ${bien.desde}` : "", bien.estado === "vendido" ? "vendido" : ""].filter(Boolean).join(", ");
  const volver = bien.modulo === "personal" && bienesDe("personal").length < 2 ? "#/inicio" : `#/${bien.modulo}`;
  return {
    titulo: bien.nombre, barra: "inicio", menu: bien.modulo, anadir: `#/nuevo?bien=${encodeURIComponent(id)}`,
    html: `${cabecera(esc(bien.nombre), { clara: true, volver, enlace: true, derecha: `<a class="enlace" href="${enlace("editar-bien", id)}">Editar</a>`, sub: esc(datos || (bien.modulo === "personal" ? "Seguros, licencias y renta" : "")), extra: imagenDe(bien, true) })}
      <div class="cuerpo">
        ${estados ? `<div class="estados">${estados}</div>` : ""}
        ${sueltos.length ? bloque("Sin fecha", "", `<ul class="lista">${sueltos.map((c) => filaSinFecha(c)).join("")}</ul>`) : ""}
        <section class="bloque"><div class="titulo-fila calendario-titulo"><h2 class="titulo2">Calendario</h2>${aniosBien.length > 1 ? `<div class="chips desliza" role="group" aria-label="Año">${aniosBien.map(pestana).join("")}</div>` : `<span>${anio}</span>`}</div>
        ${calendarioAnio(bien, anio)}</section>
        ${bien.estado === "vendido" ? "" : `<div class="botones uno"><a class="boton" href="#/nuevo?bien=${encodeURIComponent(id)}">${ic("mas", 20)}Añadir pago</a></div>`}
        <div class="dos"><div>${graficoAnios((p) => p.bienId === id, `Gasto por año de ${bien.nombre}`)}</div><div>
      ${proyectos.length ? bloque("Proyectos", "", `<ul class="lista">${proyectos.map((p) => `<li><a class="fila" href="${enlace("proyecto", p.id)}"><span class="icono">${ic("carpeta")}</span><span class="crece"><b>${esc(p.nombre)}</b><span>${p.estado === "terminado" ? "Terminado" : "Abierto"}</span></span><span class="dcha"><b>${esc(L.euros(L.resumenProyecto(E.D, p, h).total))}</b></span></a></li>`).join("")}</ul>`) : ""}
      ${archivos.length ? bloque("Archivos", String(archivos.length), `<ul class="lista">${archivos.slice(0, 5).map(filaArchivo).join("")}</ul>${archivos.length > 5 ? '<a class="texto-azul" href="#/archivos">Ver todos</a>' : ""}`) : ""}</div></div></div>`
  };
}

export function vPersonal() {
  const fichas = bienesDe("personal");
  if (fichas.length === 1) return vBien(fichas[0].id);
  return { titulo: "Personal", barra: "inicio", menu: "personal", html: `${cabecera("Personal", { volver: "#/inicio" })}<div class="cuerpo"><div class="tejas">${fichas.map(teja).join("")}<a class="teja nueva" href="#/editar-bien/nuevo/personal">${ic("mas", 28)}Añadir ficha</a></div></div>` };
}

/* ---------- Un vencimiento (seguro, IBI, ITV…) y su historia ---------- */

export function vConcepto(id) {
  const c = uno("conceptos", id);
  const bien = c && uno("bienes", c.bienId);
  if (!bien) return noExiste();
  const h = hoy();
  const e = L.estado(c, h, L.ajustesDe(E.D).avisos);
  const pagos = L.pagosDe(E.D, (p) => p.conceptoId === id).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const ultimo = pagos.find((p) => p.importe !== null && p.importe !== undefined);
  const sube = ultimo && c.importe !== null && c.importe !== undefined && c.cada >= 12 ? c.importe - ultimo.importe : 0;
  const limite = L.limiteCancelar(c, h);
  const ficha = [["Compañía", c.compania], ["Nº de póliza o referencia", c.poliza], ["Se repite", (L.PERIODOS.find(([n]) => n === c.cada) || [0, c.cada ? `Cada ${c.cada} meses` : "No se repite"])[1]], ["Pago", L.textoPago(c)], ["Notas", c.notas]].filter(([, v]) => v);
  const archivos = [...archivosDe("conceptos", id), ...pagos.flatMap((p) => archivosDe("pagos", p.id))];
  const conKwh = pagos.filter((p) => p.kwh && p.importe);
  const mostrar = pagos.slice(0, 24);
  return {
    titulo: L.nombreConcepto(c), barra: "inicio", menu: bien.modulo, anadir: `#/nuevo?concepto=${encodeURIComponent(id)}`,
    html: `${cabecera(esc(L.nombreConcepto(c)), { clara: true, volver: enlace("bien", bien.id), enlace: true, derecha: `<a class="enlace" href="${enlace("editar-concepto", id)}">Editar</a>`, sub: esc(bien.nombre) })}
      <div class="cuerpo"><div class="dos"><div>
        ${c.fin ? `<div class="caja">${ic("bien")}<span class="crece">Ya no está activo. Conserva su historial.</span></div>` : `<div class="estado ${e.nivel === "gris" ? "" : e.nivel}" style="padding:16px"><span>${punto(e.nivel)}<span>${conAtt(esc(e.nivel === "gris" ? "Sin fecha" : e.soloMes && e.nivel === "verde" ? L.detalleAviso(c, e, h, true) || "Próxima vez" : L.detalleAviso(c, e, h)))}</span></span><b style="font-size:26px">${esc(e.nivel === "gris" ? "¿Cuándo toca?" : mayus(e.nivel === "rojo" ? L.textoPlazo(c, e, h) : e.dias > 1 && !(e.soloMes && e.nivel === "verde") ? `En ${L.plural(e.dias, "día", "días")}` : L.textoPlazo(c, e, h)))}</b>${c.importe !== null && c.importe !== undefined ? `<span style="font-size:15px;margin-top:6px">${c.estimado ? "Unos " : ""}${esc(L.euros(c.importe))}${sube ? `, ${esc(L.euros(Math.abs(sube)))} ${sube > 0 ? "más" : "menos"} que la última vez` : ""}</span>` : ""}</div>`}
        ${limite && e.nivel !== "rojo" && !c.fin ? `<div class="caja">${ic("alerta")}<span class="crece">Si no quieres renovarlo, avisa a la aseguradora antes del <b>${esc(L.fechaCorta(limite, "dia", h))}</b>. Confírmalo en tu póliza.</span></div>` : ""}
        ${c.fin ? "" : `<div class="botones"><a class="boton" href="#/nuevo?concepto=${encodeURIComponent(id)}">${ic("bien", 20)}${c.domiciliado === true ? "Añadir recibo" : c.tipo === "itv" ? "ITV pasada" : "Pagado"}</a>${c.proximo && e.nivel !== "rojo" ? `<button type="button" class="boton borde" data-accion="calendario" data-id="${esc(id)}">${ic("calendario", 20)}Calendario</button>` : ""}</div>`}
        ${c.telefono ? `<a class="boton suave" href="tel:${esc(String(c.telefono).replace(/[^\d+]/g, ""))}">${ic("telefono", 20)}Llamar al ${esc(c.telefono)}</a>` : ""}
        ${ficha.length ? `<section class="bloque"><h2 class="oculto">Datos</h2><ul class="lista">${ficha.map(([t, v]) => `<li class="fila" style="min-height:48px"><span class="crece"><span>${t}</span><b style="font-size:16px;white-space:pre-line">${conAtt(esc(v))}</b></span></li>`).join("")}</ul></section>` : ""}
      </div><div>
        ${graficoAnios((p) => p.conceptoId === id, "Gasto por año")}
        ${conKwh.length > 1 ? `<p class="nota">Pagas ${esc((conKwh.reduce((s, p) => s + p.importe, 0) / 100 / conKwh.reduce((s, p) => s + Number(p.kwh), 0)).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 3 }))} € por kWh de media, con ${Math.round(conKwh.reduce((s, p) => s + Number(p.kwh), 0) / conKwh.length)} kWh por recibo.</p>` : ""}
        ${bloque("Pagos", pagos.length ? String(pagos.length) : "", pagos.length ? `<ul class="lista">${mostrar.map((p, i) => {
          const previo = pagos.slice(i + 1).find((x) => x.importe !== null && x.importe !== undefined);
          const d = previo && !c.noSuma && p.importe !== null && p.importe !== undefined && c.cada >= 12 ? p.importe - previo.importe : 0;
          return `<li><a class="fila" href="${enlace("pago", p.id)}"><span class="crece"><b>${esc(mayus(L.fechaCorta(p.fecha, p.prec, h)))}</b><span>${conAtt(esc([p.nombre && p.nombre !== L.nombreConcepto(c) ? p.nombre : "", L.textoPago(p), p.kwh ? `${p.kwh} kWh` : "", p.estimado ? "estimado" : ""].filter(Boolean).join(", ")))}</span></span><span class="dcha"><b>${esc(L.euros(p.importe))}</b>${d ? `<span class="${d > 0 ? "t-rojo" : ""}">${d > 0 ? "▲" : "▼"} ${esc(L.euros(Math.abs(d)))}</span>` : ""}</span></a></li>`;
        }).join("")}</ul>${pagos.length > mostrar.length ? `<p class="nota">Y ${pagos.length - mostrar.length} más antiguos, en el calendario de cada año.</p>` : ""}` : '<p class="nota" style="margin-top:6px">Todavía no hay ninguno.</p>')}
        ${archivos.length ? bloque("Archivos", String(archivos.length), `<ul class="lista">${archivos.map(filaArchivo).join("")}</ul>`) : ""}
      </div></div></div>`
  };
}

/* ---------- Proyectos ---------- */

export function vProyectos() {
  const h = hoy();
  const todos = lista("proyectos").map((p) => ({ p, r: L.resumenProyecto(E.D, p, h) })).sort((a, b) => (b.p.inicio || "").localeCompare(a.p.inicio || ""));
  const abiertos = todos.filter((x) => x.p.estado !== "terminado");
  const hechos = todos.filter((x) => x.p.estado === "terminado");
  const sub = (p) => [p.bienId && uno("bienes", p.bienId) ? uno("bienes", p.bienId).nombre : L.CLASES_PROYECTO[p.clase] || "", p.inicio ? L.anioDe(p.inicio) : ""].filter(Boolean).join(", ");
  return {
    titulo: "Proyectos", barra: "inicio", menu: "proyectos", anadir: "#/editar-proyecto/nuevo",
    html: `${cabecera("Proyectos", { volver: "#/inicio", sub: "Viajes, reformas y compras grandes" })}<div class="cuerpo">
      ${todos.length ? "" : `<div class="vacio"><b>Apunta lo que cuesta cada cosa</b><span>Una reforma, un viaje o una compra grande. Para algo antiguo bastan el nombre, el año y el importe.</span></div>`}
      ${abiertos.length ? bloque("Abiertos", "", `<div class="tejas" style="grid-template-columns:repeat(auto-fill,minmax(280px,1fr));margin-top:10px">${abiertos.map(({ p, r }) => {
        const resto = p.presupuesto ? p.presupuesto - r.total : null;
        return `<a class="tarjeta" style="background:var(--azul-claro)" href="${enlace("proyecto", p.id)}"><span class="titulo-fila"><span style="text-align:left;color:var(--gris-2)"><b style="display:block;font-size:19px;color:var(--tinta)">${esc(p.nombre)}</b>${esc(sub(p))}</span><b style="font-size:22px;white-space:nowrap">${esc(L.euros(r.total))}</b></span>${p.presupuesto ? `<span class="medidor ${resto < 0 ? "pasado" : ""}"><span class="oculto">Presupuesto</span><i style="background:#fff"><i style="width:${Math.min(100, Math.round((r.total / p.presupuesto) * 100))}%"></i></i></span><span style="font-size:14px;color:var(--gris-2)">${resto >= 0 ? `Quedan ${esc(L.euros(resto))} de ${esc(L.euros(p.presupuesto))}` : `Te has pasado ${esc(L.euros(-resto))} de los ${esc(L.euros(p.presupuesto))}`}</span>` : ""}</a>`;
      }).join("")}</div>`) : ""}
      ${hechos.length ? bloque("Terminados", "", `<ul class="lista">${hechos.map(({ p, r }) => `<li><a class="fila" href="${enlace("proyecto", p.id)}"><span class="crece"><b>${esc(p.nombre)}</b><span>${esc(sub(p))}</span></span><span class="dcha"><b>${esc(L.euros(r.total))}</b></span></a></li>`).join("")}</ul>`) : ""}
      <a class="boton" href="#/editar-proyecto/nuevo">${ic("mas", 20)}Nuevo proyecto</a></div>`
  };
}

export function vProyecto(id) {
  const p = uno("proyectos", id);
  if (!p) return noExiste();
  const h = hoy();
  const r = L.resumenProyecto(E.D, p, h);
  r.filas.forEach((f) => { if (f.fecha && f.clase !== "hoy" && p.inicio && L.anioDe(f.fecha) !== L.anioDe(p.inicio)) f.anioFuera = true; });
  const bien = p.bienId && uno("bienes", p.bienId);
  const archivos = lista("archivos", (a) => a.proyectoId === id);
  const cuando = p.inicio ? (p.prec === "anio" ? String(L.anioDe(p.inicio)) : p.fin ? `Del ${L.fechaCorta(p.inicio, "dia", h)} al ${L.fechaCorta(p.fin, "dia", h)}` : `Desde el ${L.fechaCorta(p.inicio, "dia", h)}`) : "";
  return {
    titulo: p.nombre, barra: "inicio", menu: "proyectos", anadir: `#/gasto/nuevo?proyecto=${encodeURIComponent(id)}`,
    html: `${cabecera(esc(p.nombre), { volver: "#/proyectos", enlace: true, derecha: `<a class="enlace" href="${enlace("editar-proyecto", id)}">Editar</a>`, sub: esc([bien && bien.nombre, cuando.toLowerCase(), p.estado === "terminado" ? "terminado" : ""].filter(Boolean).join(", ").replace(/^./, (x) => x.toUpperCase())) })}
      <div class="cuerpo"><div class="dos"><div>
        <div class="titulo-fila" style="align-items:flex-end"><div><p class="nota" style="font-size:15px">Te ha costado</p><b class="cifra" style="font-size:44px">${esc(L.euros(r.total))}</b></div>${p.presupuesto ? `<span style="font-size:15px">de ${esc(L.euros(p.presupuesto))}<br>previstos</span>` : ""}</div>
        ${p.presupuesto ? `<div class="medidor ${r.total > p.presupuesto ? "pasado" : ""}"><span class="oculto">Presupuesto</span><i><i style="width:${Math.min(100, Math.round((r.total / p.presupuesto) * 100))}%"></i></i></div>` : ""}
        ${r.grupos.map((g) => `<a class="boton" style="border-radius:18px;min-height:64px;justify-content:flex-start;text-align:left" href="${enlace("grupo", g.grupo.id)}">${ic("repartir")}<span style="flex:1"><span style="display:block">${esc(g.grupo.nombre)}</span><span style="font-size:14px;font-weight:400">Tu parte en SplitGastos</span></span><span style="font-size:20px">${esc(L.euros(g.miParte))}</span>${ic("siguiente", 20)}</a>`).join("")}
        ${bien ? `<a class="caja" href="${enlace("bien", bien.id)}">${ic(bien.modulo === "flota" ? "coche" : bien.modulo === "casa" ? "casa" : "persona")}<span class="crece">Vinculado a <b>${esc(bien.nombre)}</b></span>${ic("siguiente", 20)}</a>` : ""}
        ${p.notas ? `<p style="white-space:pre-line">${esc(p.notas)}</p>` : ""}
      </div><div>
        ${bloque("Línea de tiempo", "", r.filas.length ? linea(r.filas) : `<div class="vacio" style="margin-top:12px"><b>Sin gastos todavía</b><span>Añade el primero. Si vas a repartirlo con otros, vincula un grupo de SplitGastos.</span></div>`)}
        <div class="botones"><a class="boton" href="#/gasto/nuevo?proyecto=${encodeURIComponent(id)}">Añadir gasto</a><button type="button" class="boton borde" data-accion="vincular" data-id="${esc(id)}">Vincular grupo</button></div>
      </div></div>
      ${archivos.length ? bloque("Archivos", String(archivos.length), `<ul class="lista">${archivos.map(filaArchivo).join("")}</ul>`) : ""}</div>`
  };
}

/* ---------- SplitGastos ---------- */

const COLORES = ["#c3cffb", "#bfe8f2", "#f6d9a8", "#cdebd3", "#f3cfe0", "#dcd3f7"];
export const inicial = (grupo, id) => {
  const i = grupo.personas.findIndex((p) => p.id === id);
  const p = grupo.personas[i];
  return `<span class="inicial" style="background:${COLORES[Math.max(0, i) % COLORES.length]}" aria-hidden="true">${p ? (p.yo ? "Tú" : esc([...p.nombre.trim()][0] || "?").toUpperCase()) : "?"}</span>`;
};
export const persona = (grupo, id) => { const p = grupo.personas.find((x) => x.id === id); return p ? (p.yo ? "Tú" : p.nombre) : "Alguien"; };

const textoSaldo = (s) => (s > 0 ? `Te deben ${L.euros(s)}` : s < 0 ? `Debes ${L.euros(-s)}` : "En paz");

export function vSplit() {
  const grupos = lista("grupos").map((g) => ({ g, r: L.resumenGrupo(E.D, g) })).sort((a, b) => (b.g.creado || "").localeCompare(a.g.creado || ""));
  const saldo = grupos.reduce((s, x) => s + x.r.miSaldo, 0);
  return {
    titulo: "SplitGastos", barra: "inicio", menu: "split", anadir: "#/editar-grupo/nuevo",
    html: `${cabecera("SplitGastos", { volver: "#/inicio", sub: grupos.length ? esc(saldo ? `En total, ${textoSaldo(saldo).replace(/^./, (c) => c.toLowerCase())}` : "Estás en paz con todos") : "Reparte gastos con otras personas" })}<div class="cuerpo">
      ${grupos.length ? `<ul class="lista">${grupos.map(({ g, r }) => `<li><a class="fila modulo" href="${enlace("grupo", g.id)}"><span class="icono">${ic("repartir")}</span><span class="crece"><b>${esc(g.nombre)}</b><span>${L.plural(g.personas.length, "persona", "personas")}, ${esc(L.euros(r.total))}</span></span><span class="dcha"><b style="${r.miSaldo ? "color:var(--azul)" : ""}">${esc(textoSaldo(r.miSaldo))}</b></span></a></li>`).join("")}</ul>` : `<div class="vacio"><b>Quién ha pagado y quién debe</b><span>Crea un grupo, apunta los gastos y te digo los pagos justos para quedar en paz.</span></div>`}
      <a class="boton" href="#/editar-grupo/nuevo">${ic("mas", 20)}Nuevo grupo</a></div>`
  };
}

export function vGrupo(id) {
  const g = uno("grupos", id);
  if (!g) return noExiste();
  const r = L.resumenGrupo(E.D, g);
  const h = hoy();
  const proyecto = g.proyectoId && uno("proyectos", g.proyectoId);
  const quien = (x) => { const n = (x.pagadores || []).filter((p) => p.c); return n.length === 1 ? (persona(g, n[0].p) === "Tú" ? "Pagaste tú" : `Pagó ${persona(g, n[0].p)}`) : `Pagaron ${n.map((p) => persona(g, p.p)).join(" y ")}`; };
  const entre = (x) => { const n = Object.values(L.repartir(x, g.personas)).filter((c) => c > 0).length; return n === 1 ? `para ${persona(g, Object.entries(L.repartir(x, g.personas)).find(([, c]) => c > 0)[0])}` : `entre ${n}`; };
  const filas = [
    ...r.gastos.map((x) => ({ clase: "hecho", fecha: x.fecha, titulo: x.nombre, compartido: x, importe: x.importe, sub: `${quien(x)}, ${entre(x)}` })),
    ...r.liquidaciones.map((l) => ({ clase: "hecho", fecha: l.fecha, titulo: persona(g, l.de) === "Tú" ? `Pagaste a ${persona(g, l.a)}` : persona(g, l.a) === "Tú" ? `${persona(g, l.de)} te pagó` : `${persona(g, l.de)} pagó a ${persona(g, l.a)}`, importe: l.importe, sub: "Cuentas saldadas" }))
  ].sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (r.pagos.length) filas.push({ clase: "hoy", fecha: h }, { clase: "naranja", fecha: "", titulo: "Quedar en paz", sub: r.pagos.length === 1 ? "Falta 1 pago" : `Faltan ${r.pagos.length} pagos`, importe: r.pagos.reduce((s, p) => s + p.importe, 0) });
  const reparto = r.gastos.length && g.personas.length ? `${L.euros(r.total)}, tu parte ${L.euros(r.miParte)}` : "";
  return {
    titulo: g.nombre, barra: "inicio", menu: "split", anadir: `#/gasto-grupo/nuevo?grupo=${encodeURIComponent(id)}`,
    html: `${cabecera(esc(r.gastos.length ? (r.miSaldo ? textoSaldo(r.miSaldo) : r.pagos.length ? "Tú estás en paz" : "Todos en paz") : g.nombre), { volver: "#/split", enlace: true, derecha: `<a class="enlace" href="${enlace("editar-grupo", id)}">Editar</a>`, sub: `${esc(g.nombre)}, ${L.plural(g.personas.length, "persona", "personas")}` })}
      <div class="cuerpo"><div class="dos"><div>
        ${r.pagos.length ? bloque("Para quedar en paz", "", `<ul class="lista">${r.pagos.map((p) => `<li class="fila">${inicial(g, persona(g, p.de) === "Tú" ? p.a : p.de)}<span class="crece"><b>${persona(g, p.de) === "Tú" ? `Pagas a ${esc(persona(g, p.a))}` : persona(g, p.a) === "Tú" ? `${esc(persona(g, p.de))} te paga` : `${esc(persona(g, p.de))} paga a ${esc(persona(g, p.a))}`}</b><span>${esc(L.euros(p.importe))}</span></span><button type="button" class="boton suave pequeno" data-accion="liquidar" data-id="${esc(id)}" data-de="${esc(p.de)}" data-a="${esc(p.a)}" data-importe="${p.importe}">Hecho</button></li>`).join("")}</ul>`) : r.gastos.length ? `<div class="caja">${ic("bien")}<span class="crece">Cuentas saldadas. Nadie debe nada.</span></div>` : ""}
        ${proyecto ? `<a class="caja" href="${enlace("proyecto", proyecto.id)}">${ic("carpeta")}<span class="crece">Vinculado al proyecto <b>${esc(proyecto.nombre)}</b></span>${ic("siguiente", 20)}</a>` : `<button type="button" class="caja" data-accion="vincular-proyecto" data-id="${esc(id)}">${ic("carpeta")}<span class="crece">Vincular con un proyecto, por ejemplo un viaje</span>${ic("siguiente", 20)}</button>`}
      </div><div>
        ${bloque("Línea de tiempo", esc(reparto), filas.length ? linea(filas) : `<div class="vacio" style="margin-top:12px"><b>Sin gastos todavía</b><span>Apunta quién ha pagado y entre quiénes se reparte.</span></div>`)}
        <div class="botones"><a class="boton" href="#/gasto-grupo/nuevo?grupo=${encodeURIComponent(id)}">Añadir gasto</a>${r.gastos.length ? `<button type="button" class="boton borde" data-accion="compartir-grupo" data-id="${esc(id)}">Enviar resumen</button>` : ""}</div>
      </div></div></div>`
  };
}

export function resumenTexto(id) {
  const g = uno("grupos", id);
  const r = L.resumenGrupo(E.D, g);
  const yo = r.yo ? r.yo.nombre || "Yo" : "";
  const n = (x) => { const p = g.personas.find((y) => y.id === x); return p ? (p.yo ? yo : p.nombre) : "?"; };
  return [`${g.nombre}: ${L.euros(r.total)} en total`, "", ...r.gastos.map((x) => `• ${L.fechaCorta(x.fecha, "dia", hoy())}: ${x.nombre}, ${L.euros(x.importe)} (${(x.pagadores || []).filter((p) => p.c).map((p) => n(p.p)).join(" y ")})`), "", r.pagos.length ? "Para quedar en paz:" : "Todo saldado.", ...r.pagos.map((p) => `• ${n(p.de)} paga ${L.euros(p.importe)} a ${n(p.a)}`)].join("\n");
}

/* ---------- Avisos en el móvil ---------- */

const outlook = () => {
  const cal = L.ajustesDe(E.D).calendario || {};
  if (!cal.activo) return { activo: false, texto: "Sin activar" };
  const e = E.nube.calendario;
  if (e === "permiso") return { activo: true, aqui: false, nivel: "verde", texto: "Lo mantiene al día tu otro dispositivo" };
  if (["reconectar", "desconectada"].includes(E.nube.estado)) return { activo: true, aqui: true, nivel: "naranja", texto: "Hay que volver a conectar la cuenta" };
  if (!e || e === "poniendo") return { activo: true, aqui: true, nivel: "", texto: "Poniéndolo al día…" };
  return e === "bien" ? { activo: true, aqui: true, nivel: "verde", texto: "Activado y al día" } : { activo: true, aqui: true, nivel: "rojo", texto: e };
};
const resumenAvisos = (extra) => [outlook().activo ? "Calendario de Outlook" : "", extra.avisos ? "avisos de la app" : ""].filter(Boolean).join(" y ").replace(/^./, (x) => x.toUpperCase()) || "Aunque no abras la app";

export function vMovil(extra = {}) {
  const o = outlook();
  const linea_ = (nivel, texto) => `<span class="estado-linea">${punto(nivel)}${esc(texto)}</span>`;
  const accion = (nombre, texto, clase = "") => `<button type="button" class="boton ${clase}" data-accion="${nombre}">${texto}</button>`;
  return {
    titulo: "Avisos en el móvil", barra: "avisos",
    html: `${cabecera("Avisos en el móvil", { volver: "#/avisos", sub: "Para enterarte sin abrir la app" })}<div class="cuerpo"><div class="pasos">
      <section class="tarjeta"><h2 class="titulo2">Calendario de Outlook</h2>
        <p><b>El más fiable.</b> La app crea un calendario aparte, «JMPS ERP», en la misma cuenta de Microsoft que OneDrive, y lo mantiene al día cuando cambias algo.</p>
        <p>Para que suene, ten la app de Outlook en el móvil con esa cuenta y sus notificaciones activadas.</p>
        ${E.demo ? "" : o.activo ? linea_(o.nivel, o.texto) : ""}
        <div class="botones">${o.activo ? (o.aqui ? accion("sincronizar", "Actualizar ahora") : accion("outlook", "Activar también aquí")) + accion("outlook-quitar", "Quitar", "borde") : accion("outlook", "Activar")}</div></section>
      <section class="tarjeta"><h2 class="titulo2">Avisos de la app</h2>
        <p>Salen como cualquier notificación. En <b>Android</b>, con la app instalada, el móvil la deja mirar de vez en cuando aunque esté cerrada, si la usas a menudo: pueden llegar con horas de retraso.</p>
        <p>En <b>iPhone</b> no puede avisar cerrada. Ahí, usa el calendario.</p>
        ${extra.avisos ? linea_(extra.avisosCerrada ? "verde" : "naranja", extra.avisosCerrada ? "Activados, también con la app cerrada" : "Activados, pero este dispositivo no la deja mirar cerrada") : ""}
        <div class="botones">${extra.avisos ? accion("avisos-probar", "Probar") + accion("avisos-quitar", "Quitar", "borde") : accion("avisos-poner", "Activar en este móvil")}</div></section>
      <section class="tarjeta"><h2 class="titulo2">Cuándo te avisa</h2>
        <ul style="list-style:disc;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:15px"><li>Cuando algo se pone en <b>naranja</b>. Los días los eliges en <a class="texto-azul" style="display:inline;min-height:0" href="#/ajustes">Ajustes</a>.</li><li>Tres días antes y el mismo día, si <b>no está domiciliado</b>.</li><li>El día del cobro, si está domiciliado.</li><li>En los seguros, una semana antes del último día para cancelar.</li><li>Al día siguiente si algo se pasa, solo en los avisos de la app.</li></ul></section>
      <section class="tarjeta"><h2 class="titulo2">Otro calendario</h2>
        <p>Para el de Google o el del iPhone hay un archivo que abres y añades. <b>Es una copia de hoy:</b> si luego cambias una fecha, no se entera.</p>
        <div class="botones">${accion("calendario", "Crear el archivo", "borde")}</div></section>
    </div></div>`
  };
}

/* ---------- Ajustes ---------- */

export function vAjustes(extra = {}) {
  const n = E.nube;
  const estados = { sincronizando: "Actualizando…", bien: "Al día", lista: "Conectado", sinred: "Sin conexión. Se subirá después.", error: esc(n.mensaje), reconectar: "Hay que volver a conectar" };
  const ultima = E.local.ultima ? new Date(E.local.ultima) : null;
  const cuando = ultima ? `Última actualización: ${L.fechaCorta(L.claveDia(ultima), "dia", hoy())}, ${String(ultima.getHours()).padStart(2, "0")}:${String(ultima.getMinutes()).padStart(2, "0")}` : "";
  const avisos = L.ajustesDe(E.D).avisos;
  const conectada = !["desconectada"].includes(n.estado);
  const boton = (accion, icono, titulo, sub) => `<li><button type="button" class="fila" data-accion="${accion}"><span class="icono">${ic(icono)}</span><span class="crece"><b>${titulo}</b><span>${sub}</span></span>${ic("siguiente", 20)}</button></li>`;
  return {
    titulo: "Ajustes", barra: "", menu: "ajustes",
    html: `${cabecera("Ajustes", { volver: "#/inicio" })}<div class="cuerpo"><div class="dos"><div>
      ${E.demo ? `<div class="caja">${ic("nube")}<span class="crece">Estás viendo datos de ejemplo. OneDrive, la contraseña y las copias funcionan cuando empieces con los tuyos.</span></div>` : bloque("OneDrive", "", `<div class="caja ${n.estado === "error" ? "rojo" : ""}" style="margin-top:10px">${ic("nube")}<span class="crece">${conectada ? `<b>${esc(n.cuenta || "Tu cuenta")}</b><br>${estados[n.estado] || ""}${cuando ? `<br><span style="font-size:14px">${cuando}</span>` : ""}` : extra.configurada ? "Guarda una copia en tu OneDrive y usa la app en varios dispositivos. Solo podrá ver su propia carpeta." : "Falta el Client ID de Microsoft en <b>config.js</b>. Los pasos están en el archivo LEEME.<br>La dirección que te pedirá Microsoft es:<br><b style=\"overflow-wrap:anywhere\">" + esc(extra.direccion || "") + "</b>"}</span></div>
        <div class="botones" style="margin-top:10px">${!conectada || n.estado === "reconectar" ? `<button type="button" class="boton" data-accion="conectar" ${extra.configurada ? "" : "disabled"}>${n.estado === "reconectar" ? "Volver a conectar" : "Conectar OneDrive"}</button>` : `<button type="button" class="boton" data-accion="sincronizar" ${n.estado === "sincronizando" ? "disabled" : ""}>Actualizar ahora</button>`}${conectada ? '<button type="button" class="boton borde" data-accion="desconectar">Desconectar</button>' : ""}</div>`)}
      ${E.demo ? "" : bloque("Seguridad", "", `<ul class="lista">${boton("cambiar-contrasena", "candado", "Cambiar la contraseña", "La de este dispositivo")}${extra.huella || E.boveda.huella ? boton(E.boveda.huella ? "quitar-huella" : "poner-huella", "huella", E.boveda.huella ? "Dejar de usar la huella" : "Entrar con huella o cara", E.boveda.huella ? "Volverás a escribir la contraseña" : "Si tu móvil lo permite") : ""}
        <li class="fila"><span class="icono">${ic("candado")}</span><label class="campo" style="flex:1"><span style="margin-bottom:5px">Bloquear si no la uso</span><select data-entrada="bloqueo" style="height:46px">${[[1, "1 minuto"], [5, "5 minutos"], [15, "15 minutos"], [30, "30 minutos"]].map(([v, t]) => `<option value="${v}" ${E.local.bloqueo === v ? "selected" : ""}>Después de ${t}</option>`).join("")}</select></label></li></ul>`)}
      ${bloque("Cuándo poner en naranja", "días antes", `<div class="pareja" style="margin-top:10px">${[["seguro", "Seguros"], ["impuesto", "Impuesto del vehículo"], ["ibi", "IBI"], ["itv", "ITV"]].map(([k, t]) => `<label class="campo"><span>${t}</span><input type="number" inputmode="numeric" min="0" max="365" value="${avisos[k] ?? L.TIPOS[k].aviso}" data-entrada="aviso" data-tipo="${k}"></label>`).join("")}</div>`)}
    </div><div>
      ${bloque("Avisos en el móvil", "", `<ul class="lista"><li><a class="fila" href="#/movil"><span class="icono">${ic("campana")}</span><span class="crece"><b>Que me avise el móvil</b><span>${esc(resumenAvisos(extra))}</span></span>${ic("siguiente", 20)}</a></li></ul>`)}
      ${bloque("Tus datos", "", `<ul class="lista">${boton("ir-importar", "totales", "Importar desde Excel", "Trae tu historial de otros años")}${boton("excel", "documento", "Exportar a Excel", "Sin cifrar: guárdalo con cuidado")}${E.demo ? "" : boton("copia", "compartir", "Guardar una copia completa", "Un archivo cifrado con contraseña")}${E.demo ? "" : boton("restaurar", "carpeta", "Restaurar una copia", "Se une a lo que ya tienes")}${E.demo ? "" : boton("limpiar", "imagen", "Liberar espacio", `Archivos guardados aquí: ${extra.peso || "…"}`)}</ul>`)}
      ${E.soloEjemplo ? "" : E.demo ? '<button type="button" class="boton" data-accion="salir-demo">Salir del ejemplo</button>' : `<button type="button" class="texto-rojo" data-accion="borrar-dispositivo">${ic("papelera", 20)}Borrar todo de este dispositivo</button>`}
      <p class="nota">JMPS ERP, versión ${extra.version || ""}. Los datos de este dispositivo están cifrados con tu contraseña.</p>
    </div></div></div>`
  };
}

/* ---------- Entrada ---------- */

const logo = () => `<div class="logo">${matrioska(130)}${letras(1.6)}</div>`;

export function vEntrar({ huella, mensaje, espera }) {
  return `<main class="entrada"><form class="entrada-dentro" data-formulario="entrar">${logo()}
    <h1 class="oculto">Entrar en JMPS ERP</h1>
    ${mensaje ? `<p class="aviso" role="alert">${esc(mensaje)}</p>` : ""}
    <label><span>Contraseña</span><input id="contrasena" name="contrasena" type="password" autocomplete="current-password" required ${espera ? "disabled" : ""}></label>
    <button class="boton oscuro" ${espera ? "disabled" : ""}><span id="textoEntrar">Entrar</span></button>
    ${huella ? `<button type="button" class="plano" data-accion="entrar-huella">${ic("huella")}Usar la huella</button>` : ""}
    <div class="abajo"><button type="button" class="plano" style="width:100%;font-size:15px" data-accion="olvidada">He olvidado la contraseña</button></div></form></main>`;
}

export function vCrear() {
  return `<main class="entrada"><form class="entrada-dentro" data-formulario="crear">${logo()}
    <h1>Crea tu contraseña</h1><p style="margin-bottom:6px">Protege los datos de este dispositivo. No se guarda en ningún sitio, así que apúntala donde no la pierdas.</p>
    <p class="aviso" role="alert" id="errorCrear" hidden></p>
    <label><span>Contraseña, 6 caracteres o más</span><input name="nueva" type="password" autocomplete="new-password" minlength="6" required></label>
    <label><span>Repítela</span><input name="repetida" type="password" autocomplete="new-password" minlength="6" required></label>
    <button class="boton oscuro" style="margin-top:6px"><span>Empezar</span></button>
    <div class="abajo"><p style="margin-bottom:10px">¿Ya la usas en otro móvil? Crea aquí una contraseña y luego conecta OneDrive en Ajustes: aparecerá todo.</p><button type="button" class="plano" style="width:100%;font-size:15px" data-accion="demo">Verla antes con datos de ejemplo</button></div></form></main>`;
}
