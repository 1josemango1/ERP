/* ============================================================
   Lógica pura: fechas, dinero, avisos, totales y repartos.
   Aquí no hay pantalla, red ni almacenamiento: por eso se puede probar sola.
   El dinero va siempre en céntimos (enteros) y las fechas como "AAAA-MM-DD".
   ============================================================ */

export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
const MESES_LINEA = ["Enero", "Feb.", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Sept.", "Oct.", "Nov.", "Dic."];

export const MODULOS = {
  flota: { nombre: "Flota", uno: "vehículo", varios: "vehículos" },
  casa: { nombre: "Casa", uno: "casa", varios: "casas" },
  personal: { nombre: "Personal", uno: "ficha", varios: "fichas" }
};

/*
  Tipos de gasto. "aviso": días antes en que se pone en naranja. "cada": meses entre
  uno y otro (0 = no se repite). "caduca": se habla de caducar, no de pagar.
*/
export const TIPOS = {
  seguro:     { nombre: "Seguro", grupo: "seguros", aviso: 60, cada: 12, caduca: true, modulos: ["flota", "casa", "personal"] },
  impuesto:   { nombre: "Impuesto", grupo: "impuestos", aviso: 30, cada: 12, modulos: ["flota"] },
  itv:        { nombre: "ITV", fem: true, grupo: "mantenimiento", aviso: 30, cada: 12, caduca: true, modulos: ["flota"] },
  ser:        { nombre: "Zona SER", fem: true, grupo: "impuestos", aviso: 30, cada: 12, caduca: true, modulos: ["flota"] },
  ibi:        { nombre: "IBI", grupo: "impuestos", aviso: 30, cada: 12, modulos: ["casa"] },
  basuras:    { nombre: "Basuras", grupo: "impuestos", aviso: 30, cada: 12, modulos: ["casa"] },
  suministro: { nombre: "Luz, agua o gas", grupo: "suministros", aviso: 5, cada: 1, modulos: ["casa"] },
  hipoteca:   { nombre: "Hipoteca", grupo: "hipoteca", aviso: 5, cada: 1, modulos: ["casa"] },
  comunidad:  { nombre: "Comunidad", grupo: "suministros", aviso: 5, cada: 1, modulos: ["casa"] },
  renta:      { nombre: "Renta", grupo: "renta", aviso: 60, cada: 12, noSuma: true, modulos: ["personal"] },
  licencia:   { nombre: "Licencia o carné", fem: true, grupo: "licencias", aviso: 60, cada: 12, caduca: true, modulos: ["personal"] },
  revision:   { nombre: "Revisión", grupo: "mantenimiento", aviso: 30, cada: 12, modulos: ["flota", "casa"] },
  averia:     { nombre: "Avería o arreglo", grupo: "mantenimiento", aviso: 30, cada: 0, modulos: ["flota", "casa"] },
  garantia:   { nombre: "Garantía", fem: true, grupo: "otros", aviso: 30, cada: 0, caduca: true, modulos: ["casa"] },
  otro:       { nombre: "Otro", grupo: "otros", aviso: 30, cada: 0, modulos: ["flota", "casa", "personal"] }
};

export const GRUPOS_TIPO = {
  seguros: "Seguros", impuestos: "Impuestos y tasas", mantenimiento: "ITV y mantenimiento",
  suministros: "Suministros y comunidad", hipoteca: "Hipoteca", licencias: "Licencias", renta: "Renta", otros: "Otros"
};

export const PERIODOS = [
  [0, "No se repite"], [1, "Cada mes"], [2, "Cada 2 meses"], [3, "Cada 3 meses"], [6, "Cada 6 meses"],
  [12, "Cada año"], [24, "Cada 2 años"], [48, "Cada 4 años"], [60, "Cada 5 años"], [120, "Cada 10 años"]
];

export const CLASES_PROYECTO = { viaje: "Viaje", reforma: "Reforma", compra: "Compra", otro: "Otro" };

export const tipoDe = (clave) => TIPOS[clave] || TIPOS.otro;

/* ---------- Fechas ---------- */

const dos = (n) => String(n).padStart(2, "0");

export function claveDia(fecha = new Date()) {
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

export function esFecha(clave) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(clave || ""))) return false;
  const [a, m, d] = clave.split("-").map(Number);
  return m >= 1 && m <= 12 && d >= 1 && d <= diasDelMes(a, m);
}

export function diasDelMes(anio, mes) {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

/* Días naturales de a hasta b. Con UTC no afectan los cambios de hora. */
export function diasEntre(a, b) {
  const n = (c) => { const [y, m, d] = c.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((n(b) - n(a)) / 86400000);
}

/* "ancla" es el día original: así un pago del 31 vuelve al 31 después de pasar por febrero. */
export function sumarMeses(clave, meses, ancla) {
  const [a, m, d] = clave.split("-").map(Number);
  const total = a * 12 + (m - 1) + meses;
  const anio = Math.floor(total / 12);
  const mes = total - anio * 12 + 1;
  return `${anio}-${dos(mes)}-${dos(Math.min(ancla || d, diasDelMes(anio, mes)))}`;
}

export function sumarDias(clave, dias) {
  const [a, m, d] = clave.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

export const finDeMes = (clave) => { const [a, m] = clave.split("-").map(Number); return `${a}-${dos(m)}-${dos(diasDelMes(a, m))}`; };
export const anioDe = (clave) => Number(String(clave).slice(0, 4));

/* "3 feb". Lleva el año si no es el actual ni cae en los próximos meses. prec: "dia", "mes" o "anio". */
export function fechaCorta(clave, prec = "dia", hoy = claveDia()) {
  if (!esFecha(clave)) return "";
  const [a, m, d] = clave.split("-").map(Number);
  if (prec === "anio") return String(a);
  const texto = prec === "mes" ? MESES[m - 1] : `${d} ${MESES_CORTOS[m - 1]}`;
  const faltan = diasEntre(hoy, clave);
  return a === anioDe(hoy) || (faltan >= 0 && faltan <= 330) ? texto : `${texto} ${a}`;
}

/* Versión para la columna estrecha de la línea de tiempo. */
export function fechaLinea(clave, prec = "dia") {
  if (!esFecha(clave)) return "";
  const [a, m, d] = clave.split("-").map(Number);
  if (prec === "anio") return String(a);
  return prec === "mes" ? MESES_LINEA[m - 1] : `${d} ${MESES_CORTOS[m - 1]}`;
}

export function fechaLarga(clave) {
  const [a, m, d] = clave.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

/* ---------- Dinero ---------- */

/* Lee "1.234,56", "318", "22,15 €" o "318.50". Devuelve céntimos, null si está vacío y NaN si no se entiende. */
export function leerImporte(texto) {
  let s = String(texto ?? "").replace(/[\s€]/g, "").replace(/[−–]/g, "-");
  if (!s) return null;
  if (!/^[-+]?[\d.,]+$/.test(s)) return NaN;
  const negativo = s[0] === "-";
  s = s.replace(/^[-+]/, "");
  const coma = s.lastIndexOf(",");
  const punto = s.lastIndexOf(".");
  let entero = s;
  let decimal = "";
  if (coma >= 0 && punto >= 0) {
    const corte = Math.max(coma, punto);
    entero = s.slice(0, corte);
    decimal = s.slice(corte + 1);
  } else if (coma >= 0) {
    if (s.indexOf(",") !== coma) return NaN;
    entero = s.slice(0, coma);
    decimal = s.slice(coma + 1);
  } else if (punto >= 0) {
    const partes = s.split(".");
    const deMiles = partes.slice(1).every((p) => p.length === 3) && partes[0].length >= 1 && partes[0].length <= 3;
    if (!deMiles) {
      if (partes.length > 2) return NaN;
      entero = partes[0];
      decimal = partes[1];
    }
  }
  entero = entero.replace(/[.,]/g, "") || "0";
  if (!/^\d+$/.test(entero) || !/^\d{0,2}$/.test(decimal)) return NaN;
  const centimos = Number(entero) * 100 + Number((decimal + "00").slice(0, 2));
  return negativo ? -centimos : centimos;
}

/* 428600 → "4.286 €" y 2215 → "22,15 €". */
export function euros(centimos, opciones = {}) {
  if (centimos === null || centimos === undefined || Number.isNaN(centimos)) return "—";
  const redondo = opciones.redondo ? Math.round(centimos / 100) * 100 : centimos;
  const abs = Math.abs(redondo);
  const entero = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const resto = abs % 100;
  const signo = redondo < 0 ? "−" : opciones.signo && redondo > 0 ? "+" : "";
  return `${signo}${entero}${resto ? "," + dos(resto) : ""}\u00a0€`;
}

/* Para rellenar un campo del formulario: "318" o "22,15". */
export function importeCampo(centimos) {
  if (centimos === null || centimos === undefined) return "";
  const abs = Math.abs(centimos);
  return `${centimos < 0 ? "-" : ""}${Math.floor(abs / 100)}${abs % 100 ? "," + dos(abs % 100) : ""}`;
}

export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/* ---------- Avisos (semáforo) ---------- */

const vivos = (tabla) => Object.values(tabla || {}).filter((x) => x && !x.del);

/*
  Estado de algo que vence:
  rojo = ya pasó · naranja = se acerca · verde = va con tiempo · gris = sin fecha.
*/
export function estado(concepto, hoy, avisos = {}) {
  if (!concepto || concepto.del || concepto.fin || !esFecha(concepto.proximo)) return { nivel: "gris", dias: null };
  const tipo = tipoDe(concepto.tipo);
  const soloMes = concepto.prec === "mes";
  const inicio = soloMes ? concepto.proximo.slice(0, 7) + "-01" : concepto.proximo;
  const final = soloMes ? finDeMes(concepto.proximo) : concepto.proximo;
  const dias = diasEntre(hoy, final);
  const hasta = diasEntre(hoy, inicio);
  const margen = concepto.aviso ?? avisos[concepto.tipo] ?? tipo.aviso;
  if (dias < 0) return { nivel: "rojo", dias: -dias, soloMes };
  return { nivel: hasta <= margen ? "naranja" : "verde", dias: Math.max(0, hasta), soloMes };
}

export function textoPlazo(concepto, est, hoy) {
  if (est.nivel === "gris") return "Sin fecha";
  if (est.nivel === "rojo") return `hace ${plural(est.dias, "día", "días")}`;
  if (est.soloMes) return est.dias === 0 ? "este mes" : est.nivel === "naranja" ? plural(est.dias, "día", "días") : fechaCorta(concepto.proximo, "mes", hoy);
  if (est.dias === 0) return "hoy";
  if (est.dias === 1) return "mañana";
  return est.nivel === "naranja" ? plural(est.dias, "día", "días") : fechaCorta(concepto.proximo, "dia", hoy);
}

/* Último día para avisar a la aseguradora de que no se renueva (un mes antes). */
export function limiteCancelar(concepto, hoy) {
  if (concepto.tipo !== "seguro" || concepto.sinPreaviso || concepto.prec === "mes" || !(concepto.cada >= 12) || !esFecha(concepto.proximo)) return null;
  const limite = sumarMeses(concepto.proximo, -1);
  return diasEntre(hoy, limite) >= 0 ? limite : null;
}

/* "Caducado", "Caducada" o "Sin pagar", según de qué se trate. */
export const textoVencido = (concepto) => { const t = tipoDe(concepto.tipo); return t.caduca ? (t.fem ? "Caducada" : "Caducado") : "Sin pagar"; };

export function detalleAviso(concepto, est, hoy, sinFecha) {
  const caduca = tipoDe(concepto.tipo).caduca;
  if (est.nivel === "gris") return "Sin fecha";
  if (sinFecha && est.nivel === "verde") return concepto.domiciliado === true ? "Domiciliado" : concepto.domiciliado === false && !caduca ? "Lo pagas tú" : "";
  const cuando = fechaCorta(concepto.proximo, concepto.prec, hoy);
  if (est.nivel === "rojo") return `${caduca ? "Caducó" : "Venció"} ${concepto.prec === "mes" ? "en" : "el"} ${cuando}`;
  const limite = limiteCancelar(concepto, hoy);
  if (limite && est.nivel === "naranja") return `${cuando}, cancela antes del ${fechaCorta(limite, "dia", hoy)}`;
  if (concepto.domiciliado === true) return `${cuando}, domiciliado`;
  if (concepto.tipo === "itv") return `${cuando}, pide cita`;
  return concepto.domiciliado === false ? `${cuando}, lo pagas tú` : cuando;
}

export const bienActivo = (bien) => Boolean(bien) && !bien.del && bien.estado !== "vendido";

/* Todo lo que tiene fecha, en orden: primero lo más antiguo. */
export function vencimientos(datos, hoy, filtro) {
  return vivos(datos.conceptos)
    .filter((c) => !c.fin && esFecha(c.proximo) && bienActivo(datos.bienes[c.bienId]) && (!filtro || filtro(c)))
    .map((c) => ({ concepto: c, bien: datos.bienes[c.bienId], estado: estado(c, hoy, ajustesDe(datos).avisos) }))
    .sort((a, b) => fechaOrden(a.concepto).localeCompare(fechaOrden(b.concepto)) || nombreConcepto(a.concepto).localeCompare(nombreConcepto(b.concepto)));
}

const fechaOrden = (c) => (c.prec === "mes" ? finDeMes(c.proximo) : c.proximo);
export const nombreConcepto = (c) => c.nombre || tipoDe(c.tipo).nombre;

export function ajustesDe(datos) {
  return { avisos: {}, ...((datos.ajustes || {}).ajustes || {}) };
}

export function siguienteFecha(concepto, desde = concepto.proximo) {
  return concepto.cada > 0 && esFecha(desde) ? sumarMeses(desde, concepto.cada, concepto.prec === "mes" ? 1 : concepto.dia) : null;
}

/*
  Si algo se paga tarde, el siguiente plazo se cuenta desde el vencimiento…
  salvo en la ITV, que cuenta desde el día en que se pasa.
*/
export function proximaTrasPagar(concepto, fechaPago) {
  if (!(concepto.cada > 0)) return null;
  if (!esFecha(concepto.proximo)) return sumarMeses(fechaPago, concepto.cada);
  const tarde = diasEntre(concepto.proximo, fechaPago) > 0;
  let proxima = concepto.tipo === "itv" && tarde ? sumarMeses(fechaPago, concepto.cada) : siguienteFecha(concepto);
  while (proxima && diasEntre(fechaPago, proxima) <= 0) proxima = sumarMeses(proxima, concepto.cada, concepto.dia);
  return proxima;
}

export const idPagoDe = (conceptoId, vencimiento) => `${conceptoId}@${vencimiento}`;

const masUnMs = (iso) => new Date((Date.parse(iso) || 0) + 1).toISOString();

/*
  Lo domiciliado se da por pagado solo cuando pasa su día, con importe estimado.
  El identificador es siempre el mismo para el mismo recibo, y la marca de tiempo es
  antigua a propósito: así dos móviles no lo duplican y lo que corrijas a mano siempre gana.
*/
export function procesarDomiciliados(datos, hoy) {
  const cambios = [];
  vivos(datos.conceptos).forEach((original) => {
    if (original.domiciliado !== true || original.fin || !esFecha(original.proximo) || !bienActivo(datos.bienes[original.bienId])) return;
    let c = original;
    for (let vueltas = 0; vueltas < 240; vueltas += 1) {
      const vence = c.prec === "mes" ? finDeMes(c.proximo) : c.proximo;
      if (diasEntre(vence, hoy) <= 0) break;
      const id = idPagoDe(c.id, c.proximo);
      if (!datos.pagos[id] && !cambios.some(([, r]) => r.id === id)) {
        cambios.push(["pagos", {
          id, bienId: c.bienId, conceptoId: c.id, tipo: c.tipo, nombre: nombreConcepto(c), fecha: c.proximo, prec: c.prec || "dia",
          vence: c.proximo, importe: c.importe ?? null, estimado: true, auto: true, domiciliado: true, noSuma: Boolean(c.noSuma), m: c.proximo + "T00:00:00.000Z"
        }]);
      }
      const proxima = siguienteFecha(c);
      c = { ...c, proximo: proxima, fin: proxima ? c.fin : true, m: masUnMs(c.m) };
      if (!proxima) break;
    }
    if (c !== original) cambios.push(["conceptos", c]);
  });
  return cambios;
}

/* ---------- Totales ---------- */

export function pagosDe(datos, filtro) {
  return vivos(datos.pagos).filter((p) => datos.bienes[p.bienId] && !datos.bienes[p.bienId].del && (!filtro || filtro(p)));
}

export function totales(datos, anio, hasta) {
  const r = { total: 0, estimado: 0, sinImporte: 0, sinMes: 0, n: 0, meses: Array(12).fill(0), modulos: { flota: 0, casa: 0, personal: 0 }, grupos: {} };
  pagosDe(datos, (p) => !p.noSuma && anioDe(p.fecha) === anio && (!hasta || p.fecha <= hasta)).forEach((p) => {
    r.n += 1;
    if (p.importe === null || p.importe === undefined) { r.sinImporte += 1; return; }
    r.total += p.importe;
    if (p.estimado) r.estimado += p.importe;
    if (p.prec === "anio") r.sinMes += p.importe;
    else r.meses[Number(p.fecha.slice(5, 7)) - 1] += p.importe;
    r.modulos[datos.bienes[p.bienId].modulo] += p.importe;
    const g = tipoDe(p.tipo).grupo;
    r.grupos[g] = (r.grupos[g] || 0) + p.importe;
  });
  return r;
}

export function porAnio(datos, filtro) {
  const mapa = new Map();
  pagosDe(datos, (p) => !p.noSuma && filtro(p)).forEach((p) => mapa.set(anioDe(p.fecha), (mapa.get(anioDe(p.fecha)) || 0) + (p.importe || 0)));
  return mapa;
}

export function anios(datos, hoy) {
  const lista = new Set([anioDe(hoy)]);
  pagosDe(datos).forEach((p) => lista.add(anioDe(p.fecha)));
  vivos(datos.gastos).forEach((g) => { if (esFecha(g.fecha) && g.fecha <= hoy) lista.add(anioDe(g.fecha)); });
  return [...lista].sort((a, b) => a - b);
}

/* ---------- Línea de tiempo de una ficha: pasado, hoy y próximo ---------- */

export function lineaDeTiempo(datos, bienId, anio, hoy) {
  const actual = anio === anioDe(hoy);
  const filas = [];
  const mensuales = new Map();

  pagosDe(datos, (p) => p.bienId === bienId && anioDe(p.fecha) === anio).forEach((p) => {
    const c = datos.conceptos[p.conceptoId];
    if (c && !c.del && c.cada === 1 && p.prec !== "anio") {
      mensuales.set(c.id, [...(mensuales.get(c.id) || []), p]);
      return;
    }
    filas.push({ clase: "hecho", fecha: p.fecha, prec: p.prec, titulo: p.nombre || tipoDe(p.tipo).nombre, pago: p, importe: p.importe });
  });

  /* Los recibos de cada mes se juntan en una sola fila. */
  mensuales.forEach((pagos, conceptoId) => {
    const orden = pagos.sort((a, b) => a.fecha.localeCompare(b.fecha));
    const con = orden.filter((p) => p.importe !== null && p.importe !== undefined);
    const suma = con.reduce((s, p) => s + p.importe, 0);
    filas.push({
      clase: "hecho", fecha: orden[orden.length - 1].fecha, prec: orden[orden.length - 1].prec, titulo: nombreConcepto(datos.conceptos[conceptoId]), importe: suma,
      concepto: datos.conceptos[conceptoId], resumen: `${plural(orden.length, "recibo", "recibos")}${con.length > 1 ? `, ${euros(Math.round(suma / con.length))} de media` : ""}`
    });
  });

  const orden = (f) => (f.prec === "anio" ? f.fecha.slice(0, 4) + "-00-00" : f.fecha);
  filas.sort((a, b) => orden(a).localeCompare(orden(b)));
  if (!actual) return filas;

  const pendientes = vencimientos(datos, hoy, (c) => c.bienId === bienId);
  const fila = (v, clase) => ({ clase, fecha: v.concepto.proximo, prec: v.concepto.prec, titulo: nombreConcepto(v.concepto), importe: v.concepto.importe ?? null, concepto: v.concepto, estado: v.estado });
  pendientes.filter((v) => v.estado.nivel === "rojo").forEach((v) => filas.push(fila(v, "rojo")));
  filas.push({ clase: "hoy", fecha: hoy });
  const limite = sumarMeses(hoy, 13);
  pendientes.filter((v) => v.estado.nivel !== "rojo" && v.concepto.proximo <= limite).forEach((v) => filas.push(fila(v, v.estado.nivel)));
  return filas;
}

/* ---------- SplitGastos ---------- */

/* Reparte un total en céntimos según unos pesos, sin perder ni inventar ninguno. */
export function prorratear(total, pesos) {
  const suma = pesos.reduce((s, p) => s + p, 0);
  if (!(suma > 0)) return pesos.map(() => 0);
  const partes = pesos.map((p, i) => ({ i, base: Math.floor((total * p) / suma), resto: ((total * p) / suma) % 1 }));
  let falta = total - partes.reduce((s, p) => s + p.base, 0);
  [...partes].sort((a, b) => b.resto - a.resto || a.i - b.i).forEach((p) => { if (falta > 0 && pesos[p.i] > 0) { p.base += 1; falta -= 1; } });
  return partes.map((p) => p.base);
}

/* Lo que le toca a cada uno de un gasto: { persona: céntimos }. */
export function repartir(gasto, personas) {
  const valores = (gasto.reparto && gasto.reparto.valores) || {};
  const modo = (gasto.reparto && gasto.reparto.modo) || "igual";
  const ids = personas.map((p) => p.id);
  if (modo === "cantidades") return Object.fromEntries(ids.map((id) => [id, Number(valores[id]) || 0]));
  const pesos = ids.map((id) => {
    if (modo === "igual") return Object.keys(valores).length === 0 || valores[id] ? 1 : 0;
    return Math.max(0, Number(valores[id]) || 0);
  });
  const partes = prorratear(gasto.importe, pesos);
  return Object.fromEntries(ids.map((id, i) => [id, partes[i]]));
}

/* Saldo de cada persona. Positivo: le deben. Negativo: debe. */
export function saldos(grupo, gastos, liquidaciones = []) {
  const s = Object.fromEntries(grupo.personas.map((p) => [p.id, 0]));
  gastos.forEach((g) => {
    (g.pagadores || []).forEach((p) => { if (p.p in s) s[p.p] += p.c; });
    Object.entries(repartir(g, grupo.personas)).forEach(([id, c]) => { s[id] -= c; });
  });
  liquidaciones.forEach((l) => { if (l.de in s) s[l.de] += l.importe; if (l.a in s) s[l.a] -= l.importe; });
  return s;
}

/* Los pagos justos para quedar en paz: como mucho, uno menos que personas. */
export function simplificar(saldosGrupo) {
  const deben = [];
  const reciben = [];
  Object.entries(saldosGrupo).forEach(([id, c]) => { if (c < 0) deben.push({ id, c: -c }); else if (c > 0) reciben.push({ id, c }); });
  const mayor = (a, b) => b.c - a.c || a.id.localeCompare(b.id);
  const pagos = [];
  while (deben.length && reciben.length) {
    deben.sort(mayor);
    reciben.sort(mayor);
    const c = Math.min(deben[0].c, reciben[0].c);
    pagos.push({ de: deben[0].id, a: reciben[0].id, importe: c });
    deben[0].c -= c;
    reciben[0].c -= c;
    if (!deben[0].c) deben.shift();
    if (!reciben[0].c) reciben.shift();
  }
  return pagos;
}

export function resumenGrupo(datos, grupo) {
  const gastos = vivos(datos.gastosGrupo).filter((g) => g.grupoId === grupo.id).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
  const liquidaciones = vivos(datos.liquidaciones).filter((l) => l.grupoId === grupo.id);
  const yo = grupo.personas.find((p) => p.yo);
  const s = saldos(grupo, gastos, liquidaciones);
  const total = gastos.reduce((t, g) => t + g.importe, 0);
  const miParte = yo ? gastos.reduce((t, g) => t + repartir(g, grupo.personas)[yo.id], 0) : 0;
  return { gastos, liquidaciones, saldos: s, pagos: simplificar(s), total, miParte, miSaldo: yo ? s[yo.id] : 0, yo };
}

/* ---------- Proyectos ---------- */

export function resumenProyecto(datos, proyecto, hoy) {
  const propios = vivos(datos.gastos).filter((g) => g.proyectoId === proyecto.id).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
  const hechos = propios.filter((g) => !g.previsto);
  const previstos = propios.filter((g) => g.previsto);
  const grupos = vivos(datos.grupos).filter((g) => g.proyectoId === proyecto.id).map((g) => ({ grupo: g, ...resumenGrupo(datos, g) }));
  const compartido = grupos.reduce((s, g) => s + g.miParte, 0);
  const propio = hechos.reduce((s, g) => s + g.importe, 0);
  const filas = hechos.map((g) => ({ clase: "hecho", fecha: g.fecha, prec: g.prec, titulo: g.nombre, gasto: g, importe: g.importe, sub: grupos.length ? "Solo tuyo" : g.notas || "" }));
  grupos.forEach((g) => g.gastos.forEach((x) => {
    const parte = repartir(x, g.grupo.personas)[g.yo ? g.yo.id : ""] || 0;
    if (parte) filas.push({ clase: "hecho", fecha: x.fecha, titulo: x.nombre, compartido: x, grupo: g.grupo, importe: parte, sub: `Tu parte de ${euros(x.importe)}` });
  }));
  const orden = (f) => (f.prec === "anio" ? f.fecha.slice(0, 4) + "-00-00" : f.fecha);
  filas.sort((a, b) => orden(a).localeCompare(orden(b)));
  if (proyecto.estado !== "terminado") {
    const pendiente = grupos.filter((g) => g.miSaldo !== 0);
    const atrasados = previstos.filter((g) => g.fecha < hoy);
    atrasados.forEach((g) => filas.push({ clase: "rojo", fecha: g.fecha, prec: g.prec, titulo: g.nombre, gasto: g, importe: g.importe, sub: "Previsto y sin marcar" }));
    if (filas.length || previstos.length || pendiente.length) filas.push({ clase: "hoy", fecha: hoy });
    previstos.filter((g) => g.fecha >= hoy).forEach((g) => filas.push({ clase: diasEntre(hoy, g.fecha) <= 30 ? "naranja" : "verde", fecha: g.fecha, prec: g.prec, titulo: g.nombre, gasto: g, importe: g.importe, sub: "Previsto" }));
    pendiente.forEach((g) => filas.push({ clase: "naranja", fecha: "", titulo: g.miSaldo > 0 ? `Te deben ${euros(g.miSaldo)}` : `Debes ${euros(-g.miSaldo)}`, grupo: g.grupo, importe: null, sinImporte: true, sub: "Pendiente en SplitGastos" }));
  }
  return { total: propio + compartido, propio, compartido, previsto: previstos.reduce((s, g) => s + g.importe, 0), grupos, filas, n: propios.length };
}

/* Lo gastado en proyectos en un año: lo tuyo más tu parte de lo compartido. */
export function totalProyectos(datos, anio) {
  const abiertos = new Set(vivos(datos.proyectos).map((p) => p.id));
  let total = vivos(datos.gastos).filter((g) => abiertos.has(g.proyectoId) && !g.previsto && anioDe(g.fecha) === anio).reduce((s, g) => s + g.importe, 0);
  vivos(datos.grupos).filter((g) => abiertos.has(g.proyectoId)).forEach((g) => {
    const yo = g.personas.find((p) => p.yo);
    vivos(datos.gastosGrupo).filter((x) => x.grupoId === g.id && anioDe(x.fecha) === anio).forEach((x) => { total += (yo && repartir(x, g.personas)[yo.id]) || 0; });
  });
  return total;
}

/* ---------- Unir los datos de dos dispositivos ---------- */

export const COLECCIONES = ["bienes", "conceptos", "pagos", "archivos", "proyectos", "gastos", "grupos", "gastosGrupo", "liquidaciones", "ajustes"];

export const datosVacios = () => ({ v: 1, ...Object.fromEntries(COLECCIONES.map((c) => [c, {}])) });

/* En cada ficha gana la modificada más tarde. Si empatan, siempre gana la misma en los dos lados. */
export function gana(a, b) {
  if (!a) return b;
  if (!b) return a;
  if ((a.m || "") !== (b.m || "")) return (a.m || "") > (b.m || "") ? a : b;
  return estable(a) >= estable(b) ? a : b;
}

const estable = (o) => JSON.stringify(o, (clave, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => (x < y ? -1 : 1))) : v));

export function fusionar(a, b) {
  const r = datosVacios();
  COLECCIONES.forEach((c) => {
    const A = (a && a[c]) || {};
    const B = (b && b[c]) || {};
    new Set([...Object.keys(A), ...Object.keys(B)]).forEach((id) => { r[c][id] = gana(A[id], B[id]); });
  });
  return r;
}

export function distintos(a, b) {
  return COLECCIONES.some((c) => {
    const A = (a && a[c]) || {};
    const B = (b && b[c]) || {};
    const ids = Object.keys(A);
    return ids.length !== Object.keys(B).length || ids.some((id) => !B[id] || A[id].m !== B[id].m);
  });
}

/* Comprueba que lo que llega de un archivo tiene la forma esperada antes de usarlo. */
export function datosValidos(d) {
  return Boolean(d) && typeof d === "object" && Number.isInteger(d.v) && COLECCIONES.every((c) => d[c] === undefined || (typeof d[c] === "object" && d[c] !== null && !Array.isArray(d[c]) && Object.entries(d[c]).every(([id, r]) => r && typeof r === "object" && r.id === id)));
}

/* ---------- Calendario (.ics) ---------- */

const icsTexto = (t) => String(t).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/* Las líneas de un .ics no pueden pasar de 75 bytes: el resto sigue en la línea de abajo. */
function plegar(linea) {
  const bytes = new TextEncoder();
  let salida = "";
  let actual = "";
  for (const letra of linea) {
    if (bytes.encode(actual + letra).length > 73) { salida += actual + "\r\n "; actual = ""; }
    actual += letra;
  }
  return salida + actual;
}

export function calendario(datos, hoy, soloId) {
  const lineas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//JMPS ERP//Avisos//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  const sello = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const evento = (uid, dia, titulo, nota, avisosDias) => {
    const f = (c) => c.replace(/-/g, "");
    lineas.push("BEGIN:VEVENT", `UID:${uid}@jmps-erp`, `DTSTAMP:${sello}`, `DTSTART;VALUE=DATE:${f(dia)}`, `DTEND;VALUE=DATE:${f(sumarDias(dia, 1))}`, `SUMMARY:${icsTexto(titulo)}`, `DESCRIPTION:${icsTexto(nota)}`, "TRANSP:TRANSPARENT");
    avisosDias.forEach((d) => lineas.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsTexto(titulo)}`, d === 0 ? "TRIGGER:PT9H" : `TRIGGER:-P${d - 1}DT15H`, "END:VALARM"));
    lineas.push("END:VEVENT");
  };
  let n = 0;
  vencimientos(datos, hoy, (c) => !soloId || c.id === soloId).filter((v) => v.estado.nivel !== "rojo").forEach(({ concepto: c, bien }) => {
    const titulo = bien.modulo === "personal" ? nombreConcepto(c) : `${nombreConcepto(c)} · ${bien.nombre}`;
    const importe = c.importe !== null && c.importe !== undefined ? euros(c.importe) : "";
    const dia = c.prec === "mes" ? c.proximo.slice(0, 7) + "-01" : c.proximo;
    n += 1;
    /* Domiciliado: un aviso informativo. Si lo pagas tú: con margen y otra vez al final. */
    evento(`${c.id}-${c.proximo}`, dia, c.domiciliado ? `${titulo} (te lo cobran)` : titulo, [importe, c.compania, c.domiciliado ? "Domiciliado" : "Lo pagas tú"].filter(Boolean).join(" · "), c.domiciliado ? [3] : [15, 3, 0]);
    const limite = limiteCancelar(c, hoy);
    if (limite) { n += 1; evento(`${c.id}-${c.proximo}-limite`, limite, `Último día para cancelar: ${titulo}`, `Se renueva el ${fechaLarga(c.proximo)}${importe ? ` por ${importe}` : ""}`, [15, 3, 0]); }
  });
  lineas.push("END:VCALENDAR");
  return { n, texto: lineas.map(plegar).join("\r\n") + "\r\n" };
}
