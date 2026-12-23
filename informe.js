/* ============================================================
   Informe de gastos: se elige qué enseñar y sale el mismo informe en tres formas:
   en pantalla, como correo y como PDF.
   A quién se envía y qué se enseña lo pones tú en la app y se guarda con tus datos,
   nunca en este código.
   ============================================================ */

import * as L from "./logica.js";
import { crearPDF, HOJA } from "./pdf.js";
import { ic, trazosMatrioska } from "./dibujos.js";
import { E, lista, poner, hoy } from "./estado.js";
import { esc, cabecera, bloque } from "./piezas.js";

/* ---------- Lo que has elegido ---------- */

const DE_SERIE = { nombre: "", correo: "", mensaje: "", quita: [], detalle: true, comparar: true, proximos: true, enviados: [], callar: 0 };
export const opciones = () => ({ ...DE_SERIE, ...(L.ajustesDe(E.D).informe || {}) });
export const cambiar = (cambios) => poner("ajustes", { id: "ajustes", informe: { ...opciones(), ...cambios } });

export const correoValido = (t) => /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(t || "");

/* Marca o desmarca. Al volver a marcar un vehículo entero, vuelven también sus líneas. */
export function elegir(clave, si) {
  const o = opciones();
  let quita = o.quita.filter((k) => k !== clave);
  if (!si) quita.push(clave);
  else if (clave.startsWith("b:")) quita = quita.filter((k) => !k.startsWith(`l:${clave.slice(2)}|`));
  cambiar({ quita });
}

/* De diciembre a enero recuerda que ya se puede hacer el del año. */
export function anioPendiente() {
  const h = hoy();
  const mes = h.slice(5);
  const anio = mes >= "12-15" ? L.anioDe(h) : mes <= "01-31" ? L.anioDe(h) - 1 : 0;
  if (!anio) return 0;
  const o = opciones();
  const hayPagos = L.pagosDe(E.D, (p) => L.anioDe(p.fecha) === anio).length;
  return hayPagos && o.callar !== anio && !o.enviados.some((x) => x.clave === String(anio) && !x.prueba) ? anio : 0;
}

/* Junta periodo, elección y cuentas en lo que necesitan las tres formas. */
export function preparar(clave, q = {}) {
  const h = hoy();
  const periodo = L.periodoInforme(clave || String(h.slice(5) <= "01-31" ? L.anioDe(h) - 1 : L.anioDe(h)), h, q.d, q.h);
  const o = opciones();
  return { o, r: L.informe(E.D, h, periodo, o.quita), hoy: h };
}

const dinero = (c) => L.euros(c);
const dia = (f, prec, anio) => { const t = prec === "mes" ? L.MESES[Number(f.slice(5, 7)) - 1] : L.fechaLinea(f, prec); return prec !== "anio" && L.anioDe(f) !== anio ? `${t} ${L.anioDe(f)}` : t; };
export const asunto = (x) => `Informe de gastos ${x.r.periodo.titulo}`;
export const nombrePDF = (x) => `${asunto(x)}.pdf`;

/* El contenido, sin forma: secciones con filas. */
function contenido({ o, r, hoy: h }) {
  const anio = L.anioDe(r.periodo.desde);
  const conAntes = o.comparar && r.hayAntes;
  const secciones = [];
  r.modulos.forEach((m) => m.bienes.forEach((b) => {
    if (!b.visibles.length) return;
    const filas = b.visibles.map((l) => {
      const con = l.pagos.filter((p) => p.importe !== null && p.importe !== undefined);
      let sub = "";
      let detalle = [];
      if (l.pagos.length === 1) { const p = l.pagos[0]; sub = [p.nombre && p.nombre !== l.nombre ? p.nombre : "", dia(p.fecha, p.prec, anio), con.length ? "" : "sin importe"].filter(Boolean).join(", "); }
      else if (l.seguido) sub = `${L.plural(l.pagos.length, "recibo", "recibos")}${con.length > 1 ? `, ${L.euros(Math.round(l.total / con.length))} de media` : ""}`;
      else { sub = L.plural(l.pagos.length, "pago", "pagos"); detalle = l.pagos.map((p) => ({ texto: [p.nombre && p.nombre !== l.nombre ? p.nombre : "", dia(p.fecha, p.prec, anio)].filter(Boolean).join(", "), importe: p.importe === null || p.importe === undefined ? "sin importe" : dinero(p.importe) })); }
      if (l.noSuma) sub = [l.total < 0 ? "a favor" : "a pagar", sub, "no cuenta en el total"].filter(Boolean).join(", ");
      return { nombre: l.nombre, sub: o.detalle ? sub : l.noSuma ? "no cuenta en el total" : "", detalle: o.detalle ? detalle : [], importe: l.noSuma ? dinero(Math.abs(l.total)) : dinero(l.total), antes: conAntes && !l.noSuma ? (l.antes ? dinero(l.antes) : "—") : "" };
    });
    secciones.push({ titulo: b.bien.nombre, total: dinero(b.total), antes: conAntes ? (b.antes ? dinero(b.antes) : "—") : "", filas });
  }));
  const elegidos = r.proyectos.filter((p) => !p.quitado);
  elegidos.forEach((p) => secciones.push({ titulo: p.proyecto.nombre, etiqueta: "Proyecto", total: dinero(p.total), antes: "", filas: o.detalle ? p.lineas.map((l) => ({ nombre: l.nombre, sub: dia(l.fecha, l.prec, anio), detalle: [], importe: dinero(l.importe), antes: "" })) : [] }));

  const partes = r.modulos.filter((m) => m.total > 0).map((m) => [m.nombre, m.total]);
  if (r.totalProyectos) partes.push(["Proyectos", r.totalProyectos]);
  const d = r.totalFijo - r.antes;
  const comparacion = conAntes ? `${r.totalProyectos ? "Sin contar proyectos, " : ""}${d === 0 ? "lo mismo que" : `${L.euros(Math.abs(d), { redondo: Math.abs(d) >= 100 })} ${d > 0 ? "más" : "menos"} que`} ${r.textoAntes}`.replace(/^./, (l) => l.toUpperCase()) : "";
  const cosa = (x) => (x.bien.modulo === "personal" ? L.nombreConcepto(x.concepto) : `${L.nombreConcepto(x.concepto)} de ${x.bien.nombre}`);
  const proximos = o.proximos ? [
    ...r.proximos.map((x) => ({ cuando: x.prec === "mes" ? L.MESES_CORTOS[Number(x.fecha.slice(5, 7)) - 1] : L.fechaLinea(x.fecha), que: cosa(x), importe: x.importe === null ? "" : dinero(x.importe), nota: x.estado.nivel === "rojo" ? L.textoVencido(x.concepto).toLowerCase() : "", att: L.pideAtencion(x.concepto), rojo: x.estado.nivel === "rojo" })),
    ...r.seguidos.map((x) => ({ cuando: x.concepto.cada === 1 ? "cada mes" : "cada 2 meses", que: cosa(x), importe: x.importe ? dinero(x.importe) : "", nota: x.importe ? "en 12 meses" : "", att: L.pideAtencion(x.concepto) }))
  ] : [];
  const notas = [r.estimado ? `${dinero(r.estimado)} son importes estimados.` : "", r.sinImporte ? `${L.plural(r.sinImporte, "pago", "pagos")} sin importe apuntado.` : ""].filter(Boolean);
  const saludo = o.nombre ? `Hola, ${o.nombre}:` : "Hola:";
  const mensaje = o.mensaje.trim() || `Este es el resumen de gastos ${/^\d{4}$/.test(r.periodo.clave) ? `de ${r.periodo.clave}` : r.periodo.texto.replace(/^Del/, "del")}.`;
  return { saludo, mensaje, titulo: r.periodo.titulo, texto: r.periodo.texto, total: dinero(r.total), comparacion, partes, mayor: Math.max(1, ...partes.map(([, v]) => v)), secciones, rotuloAntes: conAntes ? r.rotuloAntes : "", rotuloAhora: /^\d{4}$/.test(r.periodo.clave) ? r.periodo.clave : "Ahora", proximos, previsto: r.previsto ? `Unos ${L.euros(r.previsto, { redondo: true })} en los próximos 12 meses` : "", notas, pie: `Hecho con JMPS ERP el ${L.fechaLarga(h)}` };
}

/* ---------- Como correo (y vista previa) ---------- */

/* Estilos en cada etiqueta: es lo que entienden todos los programas de correo. */
export function correoHTML(x) {
  const c = contenido(x);
  const p = (t, e = "") => `<p style="margin:0 0 10px;${e}">${t}</p>`;
  const celda = (t, e = "") => `<td style="padding:7px 0;border-top:1px solid #e3e7f4;vertical-align:top;${e}">${t}</td>`;
  const num = "text-align:right;white-space:nowrap;padding-left:12px;";
  const secciones = c.secciones.map((s) => `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;margin:22px 0 0">
    <tr><td style="padding:0 0 7px;font-size:18px;font-weight:bold;color:#1d3fe0">${s.etiqueta ? `<span style="font-size:12px;color:#565d78;font-weight:bold">${s.etiqueta}</span><br>` : ""}${esc(s.titulo)}</td>
      ${c.rotuloAntes && s.antes ? `<td style="${num}font-size:13px;color:#565d78;vertical-align:bottom;padding-bottom:7px">${esc(c.rotuloAntes)}<br><b>${esc(s.antes)}</b></td>` : ""}
      <td style="${num}font-size:18px;font-weight:bold;vertical-align:bottom;padding-bottom:7px">${s.antes ? `<span style="font-size:13px;color:#565d78;font-weight:normal">${esc(c.rotuloAhora)}</span><br>` : ""}${esc(s.total)}</td></tr>
    ${s.filas.map((f) => `<tr>${celda(`<b>${esc(f.nombre)}</b>${f.sub ? `<br><span style="font-size:13px;color:#565d78">${esc(f.sub)}</span>` : ""}${f.detalle.map((d) => `<br><span style="font-size:13px;color:#565d78">· ${esc(d.texto)}: ${esc(d.importe)}</span>`).join("")}`)}${s.antes ? celda(esc(f.antes), `${num}color:#565d78;`) : ""}${celda(esc(f.importe), num)}</tr>`).join("")}
  </table>`).join("");
  const barras = c.partes.length > 1 ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;margin:16px 0 0">${c.partes.map(([n, v]) => `<tr><td width="84" style="width:84px;padding:5px 0;font-size:14px;font-weight:bold">${esc(n)}</td><td style="padding:5px 0"><table role="presentation" width="${Math.max(2, Math.round((v / c.mayor) * 100))}%" cellspacing="0" cellpadding="0" style="width:${Math.max(2, Math.round((v / c.mayor) * 100))}%;border-collapse:collapse"><tr><td height="14" style="height:14px;line-height:14px;font-size:1px;background:#1d3fe0;border-radius:4px">&nbsp;</td></tr></table></td><td width="92" style="width:92px;${num}padding-top:5px;padding-bottom:5px;font-size:14px;font-weight:bold">${esc(dinero(v))}</td></tr>`).join("")}</table>` : "";
  const proximos = c.proximos.length ? `<h2 style="margin:28px 0 2px;font-size:18px;color:#1d3fe0">Lo que viene</h2>${c.previsto ? p(esc(c.previsto), "font-size:14px;color:#565d78;margin-bottom:8px;") : ""}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse">${c.proximos.map((f) => `<tr>${celda(esc(f.cuando), `width:76px;font-size:14px;${f.rojo ? "color:#b3231a;font-weight:bold;" : "color:#565d78;"}`)}${celda(`${esc(f.que)}${f.nota || f.att ? `<br><span style="font-size:13px;color:${f.rojo ? "#b3231a" : "#565d78"}">${esc(f.nota)}${f.nota && f.att ? ". " : ""}${f.att ? `<b style="color:#8a4b00">${L.ATT}</b>` : ""}</span>` : ""}`)}${celda(esc(f.importe), num)}</tr>`).join("")}</table>` : "";
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.45;color:#10152b;background:#ffffff;max-width:600px;margin:0 auto">
  <div style="background:#1d3fe0;color:#ffffff;padding:20px 22px;border-radius:16px 16px 0 0">
    <div style="font-size:13px;font-weight:bold">Informe de gastos</div>
    <div style="font-size:28px;font-weight:bold;line-height:1.15;margin-top:4px">${esc(c.titulo)}</div>
    <div style="font-size:14px;margin-top:4px">${esc(c.texto)}</div>
  </div>
  <div style="padding:20px 22px 22px;border:1px solid #d9deef;border-top:0;border-radius:0 0 16px 16px">
    ${p(esc(c.saludo))}${p(esc(c.mensaje).replace(/\n/g, "<br>"), "margin-bottom:18px;")}
    <div style="font-size:38px;font-weight:bold;line-height:1.05">${esc(c.total)}</div>
    ${c.comparacion ? `<div style="font-size:14px;color:#565d78;margin-top:5px">${esc(c.comparacion)}</div>` : ""}
    ${barras}${secciones || p("No hay nada elegido en estas fechas.", "margin-top:18px;color:#565d78;")}${proximos}
    <p style="margin:24px 0 0;font-size:13px;color:#565d78">${[...c.notas, `${c.pie}.`].map(esc).join("<br>")}</p>
  </div>
</div>`;
}

/* ---------- Como PDF ---------- */

export function informePDF(x) {
  const c = contenido(x);
  const pdf = crearPDF(asunto(x));
  const izq = 48;
  const der = HOJA.ancho - 48;
  const fin = HOJA.alto - 56;
  const GRIS = "#565d78";
  const AZUL = "#1d3fe0";
  let y = 0;
  const cabe = (alto) => { if (y + alto > fin) { pdf.hoja(); y = 52; } };
  const parrafo = (t, o, ancho = der - izq, x0 = izq) => pdf.partir(t, o.t, o.b, ancho).forEach((r) => { cabe(o.t * 1.4); y += o.t * 1.35; pdf.texto(x0, y, r, o); });
  /* El nombre ocupa hasta donde empiezan los importes. */
  const COL_ANTES = der - 92;

  pdf.caja(0, 0, HOJA.ancho, 126, AZUL);
  trazosMatrioska.forEach((d) => pdf.trazo(d, der - 48, 25, 76 / 734, 280, 145, "#ffffff"));
  pdf.texto(izq, 44, "Informe de gastos", { t: 11, b: true, c: "#ffffff" });
  pdf.texto(izq, 78, c.titulo, { t: c.titulo.length > 10 ? 22 : 32, b: true, c: "#ffffff" });
  pdf.texto(izq, 102, c.texto, { t: 11, c: "#ffffff" });
  y = 146;
  parrafo(c.saludo, { t: 11 });
  y += 4;
  parrafo(c.mensaje, { t: 11 });
  y += 48;
  pdf.texto(izq, y, c.total, { t: 34, b: true });
  if (c.comparacion) { y += 4; parrafo(c.comparacion, { t: 11, c: GRIS }); }
  y += 14;
  if (c.partes.length > 1) c.partes.forEach(([n, v]) => {
    cabe(22);
    y += 20;
    pdf.texto(izq, y, n, { t: 11, b: true });
    pdf.caja(izq + 78, y - 9, Math.max(3, (der - izq - 78 - 86) * (v / c.mayor)), 11, AZUL, 3);
    pdf.texto(der, y, dinero(v), { t: 11, b: true, a: "d" });
  });
  y += 14;

  if (!c.secciones.length) parrafo("No hay nada elegido en estas fechas.", { t: 11, c: GRIS });
  c.secciones.forEach((s) => {
    cabe(74);
    y += 30;
    if (s.antes) { pdf.texto(COL_ANTES, y - 15, c.rotuloAntes, { t: 9, c: GRIS, a: "d" }); pdf.texto(der, y - 15, c.rotuloAhora, { t: 9, c: GRIS, a: "d" }); } else if (s.etiqueta) pdf.texto(izq, y - 16, s.etiqueta, { t: 9, b: true, c: GRIS });
    const titulo = pdf.partir(s.titulo, 14, true, (s.antes ? COL_ANTES - 80 : der - 90) - izq);
    titulo.forEach((r, i) => { if (i) y += 17; pdf.texto(izq, y, r, { t: 14, b: true, c: AZUL }); });
    if (s.antes) pdf.texto(COL_ANTES, y, s.antes, { t: 11, c: GRIS, a: "d" });
    pdf.texto(der, y, s.total, { t: 14, b: true, a: "d" });
    y += 8;
    s.filas.forEach((f) => {
      const ancho = (s.antes ? COL_ANTES - 78 : der - 88) - izq;
      const nombre = pdf.partir(f.nombre, 10.5, true, ancho);
      const sub = [f.sub, ...f.detalle.map((d) => `· ${d.texto}: ${d.importe}`)].filter(Boolean).flatMap((t) => pdf.partir(t, 9, false, ancho));
      cabe(12 + nombre.length * 13 + Math.min(sub.length, 6) * 12);
      pdf.raya(izq, der, y);
      y += 15;
      if (f.antes) pdf.texto(COL_ANTES, y, f.antes, { t: 10.5, c: GRIS, a: "d" });
      pdf.texto(der, y, f.importe, { t: 10.5, a: "d" });
      nombre.forEach((r, i) => { if (i) y += 13; pdf.texto(izq, y, r, { t: 10.5, b: true }); });
      sub.forEach((r) => { cabe(12); y += 12; pdf.texto(izq, y, r, { t: 9, c: GRIS }); });
      y += 7;
    });
  });

  if (c.proximos.length) {
    cabe(90);
    y += 34;
    pdf.texto(izq, y, "Lo que viene", { t: 14, b: true, c: AZUL });
    if (c.previsto) { y += 15; pdf.texto(izq, y, c.previsto, { t: 10, c: GRIS }); }
    y += 9;
    c.proximos.forEach((f) => {
      const que = pdf.partir(f.que, 10.5, false, der - izq - 78 - 80);
      cabe(12 + que.length * 13 + (f.nota || f.att ? 12 : 0));
      pdf.raya(izq, der, y);
      y += 15;
      pdf.texto(izq, y, f.cuando, { t: 10, b: f.rojo, c: f.rojo ? "#b3231a" : GRIS });
      pdf.texto(der, y, f.importe, { t: 10.5, a: "d" });
      que.forEach((r, i) => { if (i) y += 13; pdf.texto(izq + 78, y, r, { t: 10.5 }); });
      if (f.nota || f.att) { y += 12; let x0 = izq + 78; if (f.nota) { const t = `${f.nota}${f.att ? ". " : ""}`; pdf.texto(x0, y, t, { t: 9, c: f.rojo ? "#b3231a" : GRIS }); x0 += pdf.ancho(t, 9); } if (f.att) pdf.texto(x0, y, L.ATT, { t: 9, b: true, c: "#8a4b00" }); }
      y += 7;
    });
  }
  if (c.notas.length) { y += 14; c.notas.forEach((t) => parrafo(t, { t: 9.5, c: GRIS })); }
  for (let i = 0; i < pdf.n; i += 1) { pdf.irA(i); pdf.texto(izq, HOJA.alto - 28, `${c.pie}. Página ${i + 1} de ${pdf.n}`, { t: 8.5, c: GRIS }); }
  return pdf.bytes();
}

/* ---------- Como texto, para tu programa de correo ---------- */

/* Corto a propósito: algunos programas cortan los correos largos que les llegan así. El detalle va en el PDF. */
export function correoTexto(x) {
  const c = contenido(x);
  const lineas = [c.saludo, "", c.mensaje, "", `Total: ${c.total}`, ...(c.comparacion ? [`${c.comparacion}.`] : []), "", ...c.secciones.slice(0, 12).map((s) => `${s.titulo}: ${s.total}`), ...(c.secciones.length > 12 ? [`Y ${c.secciones.length - 12} más.`] : []), ...(c.previsto ? ["", `${c.previsto}.`] : []), "", "El detalle va en el PDF adjunto."];
  return lineas.join("\n").replace(/\u00a0/g, " ").slice(0, 1500);
}
export const enlaceCorreo = (x) => `mailto:${encodeURIComponent(x.o.correo).replace(/%40/g, "@")}?subject=${encodeURIComponent(asunto(x))}&body=${encodeURIComponent(correoTexto(x).replace(/\n/g, "\r\n"))}`;
export const apuntar = (x, mas = {}) => cambiar({ enviados: [...x.o.enviados, { clave: x.r.periodo.clave, titulo: x.r.periodo.titulo, dia: hoy(), prueba: false, ...mas }].slice(-12) });
export const sePuedeCompartir = () => { try { return Boolean(navigator.canShare && navigator.canShare({ files: [new File(["%PDF"], "a.pdf", { type: "application/pdf" })] })); } catch (error) { return false; } };

/* ---------- Pantalla ---------- */

export function vInforme(clave, q = {}) {
  const x = preparar(clave, q);
  const { o, r, hoy: h } = x;
  const P = r.periodo;
  const anios = L.anios(E.D, h).reverse().slice(0, 3);
  const chip = (ruta, texto, si) => `<a class="chip" role="button" href="#/informe/${ruta}" data-accion="reemplazar" aria-pressed="${si}">${texto}</a>`;
  const casilla = (c, titulo, total, si, extra = "", nota = "") => `<label class="opcion ${extra}"><input type="checkbox" data-entrada="informe-elegir" data-clave="${esc(c)}" ${si ? "checked" : ""}><span class="crece"><b>${esc(titulo)}</b>${nota ? `<span>${esc(nota)}</span>` : ""}</span><span class="sin-corte">${total}</span></label>`;
  const elegibles = r.modulos.map((m) => `<h3 class="rotulo" style="margin:14px 0 0">${m.nombre}</h3>${m.bienes.map((b) => `${casilla(b.clave, b.bien.nombre, esc(dinero(b.quitado ? b.entero : b.total)), !b.quitado, "", b.lineas.length ? "" : "Sin pagos en estas fechas")}${!b.quitado && b.lineas.length > 1 ? `<details class="lineas" data-abre="${esc(b.clave)}"><summary>${b.lineas.some((l) => l.quitada) ? `Van ${b.lineas.filter((l) => !l.quitada).length} de ${b.lineas.length} cosas` : "Elegir qué cosas"}</summary>${b.lineas.map((l) => casilla(l.clave, l.nombre, esc(l.noSuma ? dinero(Math.abs(l.total)) : dinero(l.total)), !l.quitada, "chica", l.noSuma ? "No cuenta en el total" : "")).join("")}</details>` : ""}`).join("")}`).join("") + (r.proyectos.length ? `<h3 class="rotulo" style="margin:14px 0 0">Proyectos</h3>${r.proyectos.map((p) => casilla(p.clave, p.proyecto.nombre, esc(dinero(p.entero)), !p.quitado)).join("")}` : "");
  const interruptor = (campo, titulo, nota) => `<label class="opcion"><span class="crece"><b>${titulo}</b><span>${nota}</span></span><input type="checkbox" data-entrada="informe-opcion" data-campo="${campo}" ${o[campo] ? "checked" : ""}></label>`;
  const ultimo = o.enviados[o.enviados.length - 1];
  const a = o.nombre || "quien elijas";
  const enMano = sePuedeCompartir() && matchMedia("(pointer: coarse)").matches;
  const boton = (accion, texto, clase = "") => `<button type="button" class="boton ${clase}" data-accion="${accion}">${texto}</button>`;
  return {
    titulo: "Informe", barra: "totales", formularioVivo: true,
    html: `${cabecera("Enviar informe", { volver: "#/totales", sub: "Elige qué enseñas y a quién se lo mandas" })}<div class="cuerpo"><div class="dos informe"><div>
      <section class="bloque"><h2 class="titulo2">Fechas</h2><div class="chips" style="margin-top:10px">${anios.map((n) => chip(n, n, P.clave === String(n))).join("")}${chip("3m", "Últimos 3 meses", P.clave === "3m")}${chip(`fechas?d=${P.desde}&h=${P.hasta > h ? h : P.hasta}`, "Otras fechas", P.clave === "fechas")}</div>
        ${P.clave === "fechas" ? `<div class="pareja" style="margin-top:12px"><label class="campo"><span>Desde</span><input type="date" id="informeDesde" value="${P.desde}" data-entrada="informe-fechas"></label><label class="campo"><span>Hasta</span><input type="date" id="informeHasta" value="${P.hasta}" data-entrada="informe-fechas"></label></div>` : `<p class="nota" style="margin-top:8px">${esc(P.texto)}</p>`}</section>
      <section class="bloque"><div class="titulo-fila"><h2 class="titulo2">Qué incluye</h2><b>${esc(dinero(r.total))}</b></div>${elegibles || '<p class="nota" style="margin-top:8px">Todavía no hay nada que enseñar.</p>'}</section>
      <section class="bloque"><h2 class="titulo2">Cómo lo cuenta</h2><div class="opciones" style="margin-top:8px">${interruptor("detalle", "Pago a pago", "Con sus fechas, no solo el total")}${interruptor("comparar", "Comparar con el año anterior", "Una columna más")}${interruptor("proximos", "Lo que viene", "Los próximos 12 meses")}</div></section>
      <section class="bloque"><h2 class="titulo2">Para quién</h2><div class="formulario" style="margin-top:10px;gap:14px"><label class="campo"><span>Nombre</span><input id="informeNombre" value="${esc(o.nombre)}" autocomplete="off" maxlength="60" data-entrada="informe-texto" data-campo="nombre"></label>
        <label class="campo"><span>Correo</span><input id="informeCorreo" type="email" inputmode="email" value="${esc(o.correo)}" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="120" data-entrada="informe-texto" data-campo="correo"><small>Se guarda con tus datos, no en el código de la app.</small></label>
        <label class="campo"><span>Mensaje, si quieres</span><textarea id="informeMensaje" maxlength="1000" data-entrada="informe-texto" data-campo="mensaje">${esc(o.mensaje)}</textarea></label></div></section>
      <div class="acciones">${enMano ? `${boton("informe-compartir", `${ic("compartir", 20)}Compartir PDF`)}<div class="botones">${boton("informe-correo", "Abrir mi correo", "borde")}${boton("informe-guardar", "Guardar PDF", "borde")}</div>` : `${boton("informe-correo", `${ic("enviar", 20)}Abrir mi correo`)}<div class="botones">${boton("informe-guardar", "Guardar PDF", "borde")}${sePuedeCompartir() ? boton("informe-compartir", "Compartir PDF", "borde") : ""}</div>`}
        <p class="nota">${enMano ? "<b>Compartir PDF:</b> eliges WhatsApp, Gmail u Outlook, y va adjunto. " : ""}<b>Abrir mi correo:</b> te lo deja escrito${o.nombre ? ` para ${esc(o.nombre)}` : ""} y guarda el PDF en descargas. Solo tienes que adjuntarlo y enviar.</p>
        ${ultimo ? `<p class="nota">Último informe: ${esc(ultimo.titulo)}, ${ultimo.prueba ? "de prueba, " : ""}el ${esc(L.fechaCorta(ultimo.dia, "dia", h))}.</p>` : ""}
        <details class="directo"><summary>Envío directo desde la app</summary><p class="nota">Microsoft está rechazando estos correos en algunas cuentas personales: salen en Enviados, pero no llegan. Cuando lo arreglen, mándate aquí una prueba.</p>${boton("informe-enviar", "Enviar directo", "borde")}</details></div>
    </div><div class="previa-informe"><h2 class="titulo2">Así lo verá ${esc(a)}</h2><div class="hoja">${correoHTML(x)}</div></div></div></div>`
  };
}
