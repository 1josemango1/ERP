/* ============================================================
   Excel sin librerías: escribe y lee archivos .xlsx dentro del navegador.
   El archivo no sale del dispositivo.
   ============================================================ */

import * as L from "./logica.js";
import { E, lista, hoy } from "./estado.js";

/* ---------- ZIP ---------- */

const TABLA = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i += 1) { let c = i; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i += 1) c = TABLA[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function hacerZip(archivos) {
  const partes = [];
  const indice = [];
  let posicion = 0;
  const cab = (n) => { const b = new Uint8Array(n); return [b, new DataView(b.buffer)]; };
  archivos.forEach(([nombre, contenido]) => {
    const n = new TextEncoder().encode(nombre);
    const d = new TextEncoder().encode(contenido);
    const crc = crc32(d);
    const [l, lv] = cab(30);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x800, true); lv.setUint16(12, 0x21, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, d.length, true); lv.setUint32(22, d.length, true); lv.setUint16(26, n.length, true);
    const [c, cv] = cab(46);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x800, true); cv.setUint16(14, 0x21, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, d.length, true); cv.setUint32(24, d.length, true); cv.setUint16(28, n.length, true); cv.setUint32(42, posicion, true);
    partes.push(l, n, d);
    indice.push(c, n);
    posicion += 30 + n.length + d.length;
  });
  const largo = indice.reduce((s, b) => s + b.length, 0);
  const [f, fv] = cab(22);
  fv.setUint32(0, 0x06054b50, true); fv.setUint16(8, archivos.length, true); fv.setUint16(10, archivos.length, true); fv.setUint32(12, largo, true); fv.setUint32(16, posicion, true);
  return new Blob([...partes, ...indice, f], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

async function abrirZip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let fin = bytes.length - 22;
  while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin -= 1;
  if (fin < 0) throw new Error("Este archivo no es un Excel (.xlsx). Ábrelo en Excel y guárdalo como .xlsx.");
  const mapa = new Map();
  let p = v.getUint32(fin + 16, true);
  for (let i = 0; i < v.getUint16(fin + 10, true); i += 1) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const [nl, el, cl] = [v.getUint16(p + 28, true), v.getUint16(p + 30, true), v.getUint16(p + 32, true)];
    mapa.set(new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nl)), { metodo: v.getUint16(p + 10, true), tam: v.getUint32(p + 20, true), real: v.getUint32(p + 24, true), en: v.getUint32(p + 42, true) });
    p += 46 + nl + el + cl;
  }
  return async (nombre) => {
    const a = mapa.get(nombre);
    if (!a) return null;
    if (a.real > 60e6) throw new Error("El Excel es demasiado grande.");
    const inicio = a.en + 30 + v.getUint16(a.en + 26, true) + v.getUint16(a.en + 28, true);
    const datos = bytes.subarray(inicio, inicio + a.tam);
    if (a.metodo === 0) return new TextDecoder().decode(datos);
    if (a.metodo !== 8 || typeof DecompressionStream !== "function") throw new Error("Este navegador no puede leer Excel. Actualízalo o prueba en el ordenador.");
    return new Response(new Blob([datos]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  };
}

/* ---------- Escribir ---------- */

const xml = (t) => String(t ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const letra = (n) => { let s = ""; for (let i = n + 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
const serie = (clave) => L.diasEntre("1899-12-30", clave);

/* Celdas: texto, {n: número}, {e: céntimos}, {f: fecha}. */
function hoja(filas, anchos) {
  const celda = (c, x, y) => {
    const r = `${letra(x)}${y + 1}`;
    if (c === null || c === undefined || c === "") return "";
    if (typeof c === "object") {
      if ("e" in c) return c.e === null || c.e === undefined ? "" : `<c r="${r}" s="2"><v>${c.e / 100}</v></c>`;
      if ("f" in c) return L.esFecha(c.f) ? `<c r="${r}" s="3"><v>${serie(c.f)}</v></c>` : "";
      return c.n === null || c.n === undefined ? "" : `<c r="${r}"><v>${Number(c.n)}</v></c>`;
    }
    return `<c r="${r}" t="inlineStr" ${y === 0 ? 's="1"' : ""}><is><t xml:space="preserve">${xml(c)}</t></is></c>`;
  };
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${anchos.map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`).join("")}</cols><sheetData>${filas.map((f, y) => `<row r="${y + 1}">${f.map((c, x) => celda(c, x, y)).join("")}</row>`).join("")}</sheetData>${filas.length > 1 ? `<autoFilter ref="A1:${letra(filas[0].length - 1)}${filas.length}"/>` : ""}</worksheet>`;
}

export function exportarExcel() {
  const D = E.D;
  const h = hoy();
  const si = (x) => (x === true ? "Sí" : x === false ? "No" : "");
  const precision = { dia: "", mes: "Solo el mes", anio: "Solo el año" };
  const pagos = [["Módulo", "De qué", "Tipo", "Nombre", "Fecha", "Exactitud", "Importe", "Estimado", "Domiciliado", "Cuenta en totales", "Km", "kWh", "Notas"], ...L.pagosDe(D).sort((a, b) => a.fecha.localeCompare(b.fecha)).map((p) => { const b = D.bienes[p.bienId]; return [L.MODULOS[b.modulo].nombre, b.nombre, L.tipoDe(p.tipo).nombre, p.nombre, { f: p.fecha }, precision[p.prec] || "", { e: p.importe }, si(Boolean(p.estimado)), si(p.domiciliado), si(!p.noSuma), { n: p.km || null }, { n: p.kwh || null }, p.notas]; })];
  const avisos = [["Módulo", "De qué", "Tipo", "Nombre", "Próxima fecha", "Importe previsto", "Cada (meses)", "Domiciliado", "Compañía", "Póliza", "Teléfono", "Notas"], ...L.vencimientos(D, h).map(({ concepto: c, bien: b }) => [L.MODULOS[b.modulo].nombre, b.nombre, L.tipoDe(c.tipo).nombre, L.nombreConcepto(c), { f: c.proximo }, { e: c.importe }, { n: c.cada || 0 }, si(c.domiciliado), c.compania, c.poliza, c.telefono, c.notas])];
  const proyectos = [["Proyecto", "Concepto", "Fecha", "Importe", "Tu parte", "Previsto", "Notas"]];
  lista("proyectos").forEach((p) => L.resumenProyecto(D, p, h).filas.forEach((f) => {
    if (f.gasto) proyectos.push([p.nombre, f.gasto.nombre, { f: f.gasto.fecha }, { e: f.gasto.importe }, { e: f.gasto.importe }, si(Boolean(f.gasto.previsto)), f.gasto.notas]);
    else if (f.compartido) proyectos.push([p.nombre, f.compartido.nombre, { f: f.compartido.fecha }, { e: f.compartido.importe }, { e: f.importe }, "No", `SplitGastos: ${f.grupo.nombre}`]);
  }));
  const split = [["Grupo", "Fecha", "Concepto", "Importe", "Quién pagó", "Reparto"]];
  lista("grupos").forEach((g) => {
    const n = (id) => { const p = g.personas.find((x) => x.id === id); return p ? p.nombre || (p.yo ? "Yo" : "?") : "?"; };
    const r = L.resumenGrupo(D, g);
    r.gastos.forEach((x) => split.push([g.nombre, { f: x.fecha }, x.nombre, { e: x.importe }, (x.pagadores || []).filter((p) => p.c).map((p) => `${n(p.p)} ${L.euros(p.c)}`).join(", "), Object.entries(L.repartir(x, g.personas)).filter(([, c]) => c).map(([id, c]) => `${n(id)} ${L.euros(c)}`).join(", ")]));
    r.liquidaciones.forEach((l) => split.push([g.nombre, { f: l.fecha }, `${n(l.de)} paga a ${n(l.a)}`, { e: l.importe }, n(l.de), "Cuentas saldadas"]));
  });
  const hojas = [["Pagos", pagos, [11, 22, 20, 24, 12, 13, 12, 10, 12, 12, 10, 9, 40]], ["Vencimientos", avisos, [11, 22, 20, 24, 14, 14, 10, 12, 20, 20, 16, 40]], ["Proyectos", proyectos, [26, 28, 12, 12, 12, 10, 40]], ["SplitGastos", split, [24, 12, 28, 12, 34, 50]]];
  const tipo = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  return hacerZip([
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipo}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipo}.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${tipo}.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${hojas.map(([n], i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>'],
    ...hojas.map(([, f, a], i) => [`xl/worksheets/sheet${i + 1}.xml`, hoja(f, a)])
  ]);
}

/* ---------- Leer ---------- */

const PERSONALIZADO = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const nodos = (padre, nombre) => [...padre.getElementsByTagNameNS("*", nombre)];
const leerXML = (t) => new DOMParser().parseFromString(t, "application/xml");
const columna = (ref) => [...ref.replace(/\d/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const resolver = (base, destino) => { if (destino.startsWith("/")) return destino.slice(1); const p = base.split("/").slice(0, -1); destino.split("/").forEach((x) => { if (x === "..") p.pop(); else if (x !== ".") p.push(x); }); return p.join("/"); };

/* Un gris claro en la letra significa "importe estimado" en muchas hojas. */
function esGris(color) {
  if (!color) return false;
  const rgb = color.getAttribute("rgb");
  if (rgb) { const [r, g, b] = [2, 4, 6].map((i) => parseInt(rgb.slice(i, i + 2), 16)); return Math.max(r, g, b) - Math.min(r, g, b) < 24 && r > 100 && r < 240; }
  const tema = color.getAttribute("theme");
  const tinte = Number(color.getAttribute("tint") || 0);
  return (tema === "0" && tinte < -0.1) || (tema === "1" && tinte > 0.3);
}

export async function leerExcel(archivo) {
  const leer = await abrirZip(new Uint8Array(await archivo.arrayBuffer()));
  const libroTexto = await leer("xl/workbook.xml");
  if (!libroTexto) throw new Error("No he podido leer ese Excel. Guárdalo como .xlsx y prueba otra vez.");
  const libro = leerXML(libroTexto);
  const relaciones = async (ruta) => { const t = await leer(ruta.replace(/([^/]+)$/, "_rels/$1.rels")); return t ? nodos(leerXML(t), "Relationship").map((r) => ({ id: r.getAttribute("Id"), tipo: r.getAttribute("Type"), destino: resolver(ruta, r.getAttribute("Target")) })) : []; };
  const compartidos = await leer("xl/sharedStrings.xml");
  const textos = compartidos ? nodos(leerXML(compartidos), "si").map((s) => nodos(s, "t").filter((t) => t.parentNode.localName !== "rPh").map((t) => t.textContent).join("")) : [];
  const estilosTexto = await leer("xl/styles.xml");
  const estilos = [];
  if (estilosTexto) {
    const x = leerXML(estilosTexto);
    const formatos = Object.fromEntries(nodos(x, "numFmt").map((f) => [f.getAttribute("numFmtId"), f.getAttribute("formatCode")]));
    const letras = nodos(nodos(x, "fonts")[0] || x, "font").map((f) => esGris(nodos(f, "color")[0]));
    nodos(nodos(x, "cellXfs")[0] || x, "xf").forEach((f) => { const n = f.getAttribute("numFmtId"); const c = formatos[n] || ""; estilos.push({ gris: letras[Number(f.getAttribute("fontId"))] || false, fecha: (n >= 14 && n <= 22) || /(^|[^"\\])[dy]/i.test(c.replace(/"[^"]*"|\[[^\]]*\]/g, "")), mensual: /mes/i.test(c) }); });
  }
  const rel = await relaciones("xl/workbook.xml");
  const hojas = [];
  for (const s of nodos(libro, "sheet")) {
    const r = rel.find((x) => x.id === (s.getAttributeNS(PERSONALIZADO, "id") || s.getAttribute("r:id")));
    const t = r && await leer(r.destino);
    if (!t) continue;
    const celdas = new Map();
    let filas = 0;
    nodos(leerXML(t), "c").forEach((c) => {
      const ref = c.getAttribute("r");
      const tipo = c.getAttribute("t");
      const v = nodos(c, "v")[0];
      const est = estilos[Number(c.getAttribute("s") || 0)] || {};
      let valor = tipo === "inlineStr" ? nodos(c, "t").map((x) => x.textContent).join("") : v ? v.textContent : "";
      if (tipo === "s") valor = textos[Number(valor)] ?? "";
      else if (tipo !== "str" && tipo !== "inlineStr" && tipo !== "e" && tipo !== "b" && valor !== "") valor = Number(valor);
      if (valor === "" || tipo === "e") return;
      const y = Number(ref.replace(/\D/g, "")) - 1;
      filas = Math.max(filas, y + 1);
      celdas.set(`${columna(ref)},${y}`, { v: typeof valor === "string" ? valor.trim() : valor, gris: est.gris, mensual: est.mensual, fecha: est.fecha && typeof valor === "number" ? L.sumarDias("1899-12-30", Math.floor(valor)) : null });
    });
    for (const x of await relaciones(r.destino)) {
      if (!/comments|threadedComment/i.test(x.tipo)) continue;
      const ct = await leer(x.destino);
      if (ct) [...nodos(leerXML(ct), "comment"), ...nodos(leerXML(ct), "threadedComment")].forEach((n) => {
        const ref = n.getAttribute("ref") || "";
        const k = `${columna(ref)},${Number(ref.replace(/\D/g, "")) - 1}`;
        const c = celdas.get(k);
        const nota = nodos(n, "t").map((y) => y.textContent).join("") || n.textContent || "";
        if (c && !/\[Threaded comment\]/i.test(nota)) c.nota = [c.nota, nota.trim()].filter(Boolean).join("\n");
      });
    }
    hojas.push({ nombre: s.getAttribute("name"), filas, celda: (x, y) => celdas.get(`${x},${y}`), columnas: 1 + Math.max(0, ...[...celdas.keys()].map((k) => Number(k.split(",")[0]))) });
  }
  return hojas;
}

/* ---------- Entender las hojas "un concepto por fila, un año por columna" ---------- */

const MES = (t) => { const s = String(t).toLowerCase().replace(/\./g, "").trim(); const i = L.MESES.findIndex((m) => m === s || (s.length >= 3 && m.startsWith(s))); return i >= 0 && s.length >= 3 ? i + 1 : 0; };
const dos = (n) => String(n).padStart(2, "0");

/* Busca una fecha en una nota: "17/11/2026", "3-2-26", "14.11.19" o "3 de febrero". */
export function fechaEnTexto(t, anio) {
  const todas = fechasEnTexto(String(t || ""), anio);
  return todas.find((f) => L.anioDe(f) === anio) || todas[0] || null;
}

function fechasEnTexto(s, anio) {
  const hay = [];
  for (const m of s.matchAll(/(\d{1,2})\s*[/.-]\s*(\d{1,2})(?:\s*[/.-]\s*(\d{4}|\d{2}))?(?!\d)/g)) {
    const a = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : anio;
    const f = `${a}-${dos(m[2])}-${dos(m[1])}`;
    if (L.esFecha(f) && Math.abs(a - anio) <= 1) hay.push(f);
  }
  for (const m of s.toLowerCase().matchAll(/(\d{1,2})\s*(?:de\s+)?([a-zñ]{3,10})\.?(?:\s*(?:de\s+)?(\d{4}))?/g)) {
    const mes = MES(m[2]);
    const a = m[3] ? Number(m[3]) : anio;
    const f = `${a}-${dos(mes)}-${dos(m[1])}`;
    if (mes && L.esFecha(f) && Math.abs(a - anio) <= 1) hay.push(f);
  }
  return hay;
}

export function tipoPorNombre(t) {
  const s = ` ${String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")} `;
  const reglas = [[/\bitv\b/, "itv"], [/\bivtm\b|circulacion/, "impuesto"], [/zona ser|\bser\b/, "ser"], [/hipoteca/, "hipoteca"], [/\bibi\b/, "ibi"], [/basura/, "basuras"], [/seguro|poliza/, "seguro"], [/irpf|renta/, "renta"], [/licencia|permiso|carne/, "licencia"], [/comunidad/, "comunidad"], [/\bluz\b|electric|\bgas\b|agua|internet|kwh/, "suministro"], [/revision|aceite|mantenim|caldera/, "revision"], [/averia|arreglo|repar|neumatic|bateria/, "averia"], [/garantia/, "garantia"]];
  return (reglas.find(([r]) => r.test(s)) || [0, ""])[1];
}

export function entenderExcel(hojas) {
  const filas = [];
  hojas.forEach((h, nh) => {
    let cab = null;
    for (let y = 0; y < h.filas; y += 1) {
      const anios = [];
      for (let x = 0; x < h.columnas; x += 1) { const c = h.celda(x, y); const n = c && Number(c.v); if (c && !c.fecha && Number.isInteger(n) && n >= 1980 && n <= 2099) anios.push([x, n]); }
      const consecutivos = anios.length >= 3 && anios.every(([, a], i) => !i || a > anios[i - 1][1]);
      const textosCab = []; for (let x = 0; x < h.columnas; x += 1) { const c = h.celda(x, y); if (c && typeof c.v === "string") textosCab.push([x, c.v.toLowerCase()]); }
      if (consecutivos) {
        const titulo = []; for (let x = 0; x < anios[0][0]; x += 1) { const c = h.celda(x, y); if (c) titulo.push(String(c.v)); }
        cab = { anios, titulo };
        continue;
      }
      const col = (r) => (textosCab.find(([, t]) => r.test(t)) || [-1])[0];
      if (col(/importe/) >= 0 && col(/^fecha/) >= 0) {
        const [ci, cf, ck] = [col(/importe/), col(/^fecha/), col(/kwh|consumo/)];
        const valores = [];
        let z = y + 1;
        for (; z < h.filas; z += 1) {
          const imp = h.celda(ci, z); const f = h.celda(cf, z);
          if (!imp && !f) break;
          const fecha = f && (f.fecha || fechaEnTexto(f.v, Number((String(f.v).match(/\d{4}/) || [L.anioDe(hoy())])[0])));
          const centimos = imp && (typeof imp.v === "number" ? Math.round(imp.v * 100) : L.leerImporte(imp.v));
          const k = ck >= 0 && h.celda(ck, z);
          if (fecha && Number.isInteger(centimos)) valores.push({ anio: L.anioDe(fecha), fecha, prec: "dia", importe: centimos, kwh: k && Number(k.v) ? Number(k.v) : null });
        }
        if (valores.length) filas.push({ clave: `${nh}-${y}`, hoja: h.nombre, grupo: "", nombre: "Luz", facturas: true, tipo: "suministro", valores, proximo: null, vendido: false, domiciliado: null });
        y = z - 1;
        cab = null;
        continue;
      }
      if (!cab) continue;
      const rotulos = []; for (let x = 0; x < cab.anios[0][0]; x += 1) { const c = h.celda(x, y); if (c && String(c.v).trim()) rotulos.push(String(c.v).trim()); }
      if (!rotulos.length || /^total/i.test(rotulos[0])) continue;
      const f = { clave: `${nh}-${y}`, hoja: h.nombre, grupo: rotulos.length > 1 ? rotulos[0] : cab.titulo.join(" "), nombre: rotulos[rotulos.length - 1], dosColumnas: rotulos.length > 1, valores: [], proximo: null, vendido: false, mensual: false, domiciliado: /no domic/i.test(rotulos.join(" ")) ? false : /domic/i.test(rotulos.join(" ")) ? true : null };
      cab.anios.forEach(([x, anio]) => {
        const c = h.celda(x, y);
        if (!c) return;
        const nota = c.nota || "";
        const mes = typeof c.v === "string" ? MES(c.v) : 0;
        if (mes) { if (!f.proximo) f.proximo = { fecha: `${anio}-${dos(mes)}-01`, prec: "mes" }; return; }
        if (typeof c.v === "string" && /vendid/i.test(c.v)) { f.vendido = f.vendido || anio; return; }
        if (typeof c.v === "string" && /caducad/i.test(c.v)) { f.caducado = anio; return; }
        const mensual = c.mensual || /mes/i.test(String(c.v));
        const limpio = typeof c.v === "string" ? c.v.replace(/\/?\s*mes(es)?/i, "").replace(/^[<>~≈]\s*/, "") : c.v;
        const importe = typeof limpio === "number" ? Math.round(limpio * 100) : L.leerImporte(limpio);
        if (!Number.isInteger(importe)) return;
        if (importe === 0) return; // Un 0 no es un pago: exento o sin dato.
        const fecha = fechaEnTexto(nota, anio);
        if (/domicili/i.test(nota)) f.domiciliado = !/no (est[aá] )?domicili/i.test(nota);
        if (mensual) f.mensual = true;
        f.valores.push({ anio, fecha: fecha || `${anio}-12-31`, prec: fecha ? "dia" : "anio", importe: mensual ? importe * 12 : importe, cuota: mensual ? importe : null, estimado: Boolean(c.gris), nota });
      });
      f.tipo = tipoPorNombre(f.nombre) || tipoPorNombre(f.grupo) || "otro";
      if (f.valores.length || f.proximo) filas.push(f);
    }
  });
  return filas;
}
