/* ============================================================
   Importar el historial desde un Excel. Primero se enseña lo que se ha
   entendido y no se guarda nada hasta que tú lo confirmas.
   ============================================================ */

import * as L from "./logica.js";
import { ic } from "./dibujos.js";
import { E, uno, lista, poner, nuevoId, hoy, marcar } from "./estado.js";
import { esc, cabecera, bloque } from "./piezas.js";
import { bienesDe } from "./vistas.js";
import { leerExcel, entenderExcel, tipoPorNombre } from "./excel.js";

let I = null;
export const olvidarImportacion = () => { I = null; };

const huella = (t) => { let a = 0xdeadbeef; let b = 0x41c6ce57; for (const c of t) { a = Math.imul(a ^ c.codePointAt(0), 2654435761); b = Math.imul(b ^ c.codePointAt(0), 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const normal = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const partes = (grupo) => { const m = grupo.match(/^(.*?)\s*\(([^)]+)\)\s*$/); return m ? { nombre: m[1].trim(), matricula: m[2].trim() } : { nombre: grupo.trim(), matricula: "" }; };
const bonito = (t) => { const s = t.replace(/\s*\((no )?domic[^)]*\)?/i, "").trim(); return s === s.toUpperCase() ? s.split(" ").map((p, i) => (p.length <= 3 && /^[A-ZÑ]+$/.test(p) && !["DE", "LA", "EL", "DEL", "LOS", "LAS", "Y"].includes(p) || ["IVTM", "IRPF"].includes(p) ? p : i ? p.toLowerCase() : p.charAt(0) + p.slice(1).toLowerCase())).join(" ") : s; };
const DE_PERSONAL = ["renta", "licencia"];

export async function abrirExcel(archivo) {
  const filas = entenderExcel(await leerExcel(archivo));
  if (!filas.length) throw new Error("No he encontrado tablas con un año en cada columna. Mira que la primera fila de la tabla tenga los años.");
  filas.forEach((f) => {
    f.si = true;
    const { nombre, matricula } = partes(f.grupo);
    const conocido = lista("bienes").find((b) => (matricula && normal(b.matricula) === normal(matricula)) || (nombre && normal(b.nombre) === normal(nombre)));
    const casa = bienesDe("casa")[0];
    const personal = bienesDe("personal")[0];
    const vida = /vida|salud|dental|licencia|permiso/.test(normal(`${f.grupo} ${f.nombre}`));
    f.destino = conocido ? conocido.id : f.dosColumnas ? `nuevo:flota:${f.grupo}` : (DE_PERSONAL.includes(f.tipo) || vida) && personal ? personal.id : casa ? casa.id : `nuevo:casa:${f.grupo || "Casa"}`;
    const mismo = normal(f.nombre) === normal(L.tipoDe(f.tipo).nombre) || normal(f.nombre) === "ivtm";
    f.titulo = f.facturas ? "Luz" : mismo ? L.tipoDe(f.tipo).nombre : !f.dosColumnas && tipoPorNombre(f.grupo) && !tipoPorNombre(f.nombre) ? `${bonito(f.grupo)} ${bonito(f.nombre)}` : bonito(f.nombre);
  });
  I = { nombre: archivo.name, filas };
}

const opcionesDestino = () => {
  const nuevos = [...new Set(I.filas.filter((f) => f.grupo).map((f) => f.grupo))];
  return { existentes: ["flota", "casa", "personal"].flatMap((m) => bienesDe(m).concat(bienesDe(m, true)).map((b) => [b.id, `${b.nombre}`])), nuevos: nuevos.flatMap((g) => [[`nuevo:flota:${g}`, `Nuevo: ${partes(g).nombre}`], [`nuevo:casa:${g}`, `Nueva casa: ${partes(g).nombre}`]]) };
};

const resumen = (f) => {
  const n = f.valores.length;
  const suma = f.valores.reduce((s, v) => s + v.importe, 0);
  const est = f.valores.filter((v) => v.estimado).length;
  const conDia = f.valores.filter((v) => v.prec === "dia").length;
  return [n ? `${L.plural(n, "pago", "pagos")}, ${f.valores[0].anio === f.valores[n - 1].anio ? f.valores[0].anio : `${Math.min(...f.valores.map((v) => v.anio))} a ${Math.max(...f.valores.map((v) => v.anio))}`}, ${L.euros(suma)}` : "Sin importes", est ? L.plural(est, "estimado", "estimados") : "", n && conDia < n ? `${conDia} con día exacto` : "", f.mensual ? "cuota mensual" : "", f.proximo && !f.mensual ? `próximo en ${L.fechaCorta(f.proximo.fecha, "mes", hoy())}` : "", f.vendido ? "vendido" : "", f.caducado === L.anioDe(hoy()) ? "caducada: ponle la fecha después" : ""].filter(Boolean).join(" · ");
};

export function vImportar() {
  if (!I) {
    return {
      titulo: "Importar desde Excel", menu: "ajustes", sinBarra: true,
      html: `${cabecera("Importar desde Excel", { clara: true, volver: "#/ajustes" })}<div class="cuerpo"><div class="formulario">
        <p>Elige tu Excel con <b>un concepto en cada fila y un año en cada columna</b>. También entiendo las listas de facturas de la luz.</p>
        <ul class="lista"><li class="fila">${ic("bien")}<span class="crece"><span>Los importes en gris entran como <b style="display:inline;font-size:inherit">estimados</b>.</span></span></li><li class="fila">${ic("bien")}<span class="crece"><span>De los comentarios saco la <b style="display:inline;font-size:inherit">fecha de pago</b> y si está <b style="display:inline;font-size:inherit">domiciliado</b>.</span></span></li><li class="fila">${ic("bien")}<span class="crece"><span>Antes de guardar nada, te enseño lo que he entendido.</span></span></li></ul>
        <label class="boton">${ic("documento", 22)}Elegir Excel<input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-entrada="excel"></label>
        <p class="nota">El archivo se lee en tu dispositivo y no se envía a ningún sitio.</p></div></div>`
    };
  }
  const o = opcionesDestino();
  const hojas = [...new Set(I.filas.map((f) => f.hoja))];
  const marcadas = I.filas.filter((f) => f.si);
  return {
    titulo: "Revisar el Excel", menu: "ajustes", sinBarra: true,
    html: `${cabecera("Esto es lo que he entendido", { clara: true, volver: "#/ajustes", sub: esc(I.nombre) })}<div class="cuerpo"><div class="formulario">
      <p>Revisa <b>a qué pertenece</b> cada fila y su <b>tipo</b>. Desmarca lo que no quieras.</p>
      ${hojas.map((h) => bloque(esc(h), "", `<ul class="lista">${I.filas.map((f, i) => (f.hoja !== h ? "" : `<li style="padding:14px 0"><label class="opcion" style="padding:0 0 10px;min-height:0"><span class="crece"><b>${esc(f.titulo)}${f.grupo && f.dosColumnas ? `, ${esc(f.grupo)}` : ""}</b><span>${esc(resumen(f))}</span></span><input type="checkbox" ${f.si ? "checked" : ""} data-entrada="importar-si" data-i="${i}" aria-label="Importar ${esc(f.titulo)}"></label>
        ${f.si ? `<div class="pareja" style="grid-template-columns:3fr 2fr;gap:8px"><label class="campo"><span class="oculto">Pertenece a</span><select data-entrada="importar-destino" data-i="${i}"><optgroup label="Ya los tienes">${o.existentes.map(([v, t]) => `<option value="${esc(v)}" ${v === f.destino ? "selected" : ""}>${esc(t)}</option>`).join("")}</optgroup>${o.nuevos.length ? `<optgroup label="Crear">${o.nuevos.map(([v, t]) => `<option value="${esc(v)}" ${v === f.destino ? "selected" : ""}>${esc(t)}</option>`).join("")}</optgroup>` : ""}</select></label><label class="campo"><span class="oculto">Tipo</span><select data-entrada="importar-tipo" data-i="${i}">${Object.entries(L.TIPOS).map(([k, t]) => `<option value="${k}" ${k === f.tipo ? "selected" : ""}>${t.nombre}</option>`).join("")}</select></label></div>` : ""}</li>`)).join("")}</ul>`)).join("")}
      <div class="pie"><div class="botones"><button type="button" class="boton" data-accion="importar" ${marcadas.length ? "" : "disabled"}>Importar ${L.plural(marcadas.length, "fila", "filas")}</button><button type="button" class="boton borde" data-accion="importar-otro">Otro archivo</button></div></div></div></div>`
  };
}

export function cambiarFila(i, que, valor) {
  const f = I.filas[i];
  if (que === "si") f.si = valor;
  if (que === "destino") f.destino = valor;
  if (que === "tipo") f.tipo = valor;
}

/* Los identificadores salen del propio Excel: si lo importas dos veces, no se duplica nada. */
export function importar() {
  const creados = {};
  let nuevos = 0;
  let repetidos = 0;
  I.filas.filter((f) => f.si).forEach((f) => {
    let bienId = f.destino;
    if (bienId.startsWith("nuevo:")) {
      const [, modulo, ...resto] = bienId.split(":");
      const clave = resto.join(":");
      const p = partes(clave);
      if (!creados[f.destino]) {
        const id = `xls-${huella(`${modulo}|${normal(clave)}`)}`;
        if (!uno("bienes", id)) poner("bienes", { id, modulo, nombre: p.nombre || "Sin nombre", matricula: modulo === "flota" ? p.matricula : "", dibujo: modulo === "casa" ? "casa" : /moto|scooter/i.test(p.nombre) ? "moto" : /furgo/i.test(p.nombre) ? "furgoneta" : /4x4|todoterreno/i.test(p.nombre) ? "todoterreno" : "coche", orden: 10 + lista("bienes", (b) => b.modulo === modulo).length, estado: "activo" }, { callado: true });
        creados[f.destino] = id;
      }
      bienId = creados[f.destino];
    }
    if (f.vendido && !uno("bienes", bienId).vendidoEl && uno("bienes", bienId).estado !== "vendido" && I.filas.filter((x) => x.destino === f.destino).some((x) => x.vendido)) poner("bienes", { id: bienId, estado: "vendido" }, { callado: true });

    const tipo = L.tipoDe(f.tipo);
    const base = huella(`${normal(f.grupo)}|${normal(f.nombre)}|${f.facturas ? "facturas" : ""}`);
    const cid = `xls-${base}`;
    const cada = f.facturas || f.mensual ? 1 : tipo.cada && tipo.cada !== 1 ? tipo.cada : 12;
    const orden = [...f.valores].sort((a, b) => a.fecha.localeCompare(b.fecha));
    const ultimo = orden[orden.length - 1];
    const domiciliado = f.mensual || f.facturas ? true : f.domiciliado;
    if (!E.D.conceptos[cid]) {
      let proximo = f.proximo ? f.proximo.fecha : null;
      let prec = "mes";
      const exacta = [...orden].reverse().find((v) => v.prec === "dia");
      if (f.mensual) proximo = L.sumarMeses(hoy().slice(0, 7) + "-01", 1);
      else if (f.facturas) proximo = ultimo && L.diasEntre(ultimo.fecha, hoy()) < 120 ? L.sumarMeses(hoy().slice(0, 7) + "-01", 1) : null;
      else if (proximo && exacta && exacta.fecha.slice(5, 7) === proximo.slice(5, 7)) { proximo = `${proximo.slice(0, 7)}-${exacta.fecha.slice(8)}`; if (L.esFecha(proximo)) prec = "dia"; else proximo = f.proximo.fecha; }
      else if (!proximo && exacta && L.anioDe(exacta.fecha) >= L.anioDe(hoy()) - 1 && !f.caducado) { proximo = L.sumarMeses(exacta.fecha, cada); prec = "dia"; }
      /* La renta se presenta cada año hasta finales de junio. */
      if (!proximo && f.tipo === "renta" && ultimo && ultimo.anio >= L.anioDe(hoy()) - 1) { proximo = `${ultimo.anio + 1}-06-01`; prec = "mes"; }
      poner("conceptos", { id: cid, bienId, tipo: f.tipo, nombre: f.titulo, cada, proximo, prec, dia: proximo && prec === "dia" ? Number(proximo.slice(8)) : null, importe: ultimo && !tipo.noSuma ? ultimo.cuota ?? ultimo.importe : null, estimado: true, domiciliado, noSuma: Boolean(tipo.noSuma), fin: Boolean(f.vendido), notas: "" }, { callado: true });
    }
    f.valores.forEach((v) => {
      const id = `xls-${base}-${f.facturas ? v.fecha : v.anio}`;
      if (E.D.pagos[id]) { repetidos += 1; return; }
      poner("pagos", { id, bienId, conceptoId: cid, tipo: f.tipo, nombre: v.cuota ? `${f.titulo}, 12 cuotas de ${L.euros(v.cuota)}` : f.titulo, fecha: v.fecha, prec: v.prec, importe: v.importe, estimado: Boolean(v.estimado), auto: false, domiciliado: domiciliado ?? null, noSuma: Boolean(tipo.noSuma), kwh: v.kwh || null, notas: String(v.nota || "").slice(0, 1000) }, { callado: true });
      nuevos += 1;
    });
  });
  marcar();
  I = null;
  return { nuevos, repetidos };
}
