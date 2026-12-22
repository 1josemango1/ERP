/* ============================================================
   Datos de ejemplo, inventados. Se calculan a partir de hoy para que
   siempre haya algo caducado, algo que se acerca y algo al día.
   ============================================================ */

import * as L from "./logica.js";

export function datosEjemplo(hoy) {
  const d = L.datosVacios();
  const m = "2020-01-01T00:00:00.000Z";
  let n = 0;
  const add = (c, x) => { n += 1; const r = { id: x.id || `ej-${n}`, m, ...x }; d[c][r.id] = r; return r; };
  const anio = L.anioDe(hoy);
  const dentro = (dias) => L.sumarDias(hoy, dias);

  add("bienes", { id: "coche", modulo: "flota", nombre: "Utilitario", dibujo: "coche", matricula: "0000 XXX", km: 84300, orden: 1 });
  add("bienes", { id: "furgo", modulo: "flota", nombre: "Furgoneta", dibujo: "furgoneta", matricula: "0000 YYY", km: 126500, orden: 2 });
  add("bienes", { id: "moto", modulo: "flota", nombre: "Moto", dibujo: "moto", matricula: "0000 ZZZ", km: 31200, orden: 3 });
  add("bienes", { id: "ciudad", modulo: "casa", nombre: "Casa ciudad", dibujo: "edificio", detalle: "Piso y plaza de garaje", orden: 1 });
  add("bienes", { id: "pueblo", modulo: "casa", nombre: "Casa pueblo", dibujo: "casa", detalle: "Casa y parcela", orden: 2 });
  add("bienes", { id: "personal", modulo: "personal", nombre: "Personal", dibujo: "documento", orden: 1 });

  /* Un concepto con su próxima fecha y los importes de los últimos años, del más reciente al más antiguo. */
  const serie = (bienId, tipo, nombre, proximo, importes, o = {}) => {
    const c = add("conceptos", { bienId, tipo, nombre, cada: 12, proximo, prec: "dia", dia: Number(proximo.slice(8)), importe: o.previsto ?? importes[0] * 100, estimado: true, domiciliado: o.dom ?? true, compania: o.compania || "", noSuma: Boolean(L.tipoDe(tipo).noSuma) });
    importes.forEach((e, i) => {
      if (e === null) return;
      const f = L.sumarMeses(proximo, -12 * (i + 1));
      if (f <= hoy) add("pagos", { bienId, conceptoId: c.id, tipo, nombre, fecha: f, prec: "dia", importe: e * 100, estimado: i > 3, domiciliado: o.dom ?? true, noSuma: Boolean(L.tipoDe(tipo).noSuma) });
    });
    return c;
  };
  const suelto = (bienId, tipo, nombre, dias, importe, o = {}) => add("pagos", { bienId, conceptoId: null, tipo, nombre, fecha: dentro(-dias), prec: "dia", importe: importe * 100, estimado: false, domiciliado: false, ...o });

  serie("coche", "seguro", "Seguro", dentro(43), [296, 311, 284, 271, 262], { previsto: 31800, compania: "Aseguradora de ejemplo" });
  serie("coche", "impuesto", "Impuesto", dentro(113), [64, 64, 62, 61, 61], { dom: false });
  const itv = serie("coche", "itv", "ITV", dentro(527), [], { dom: false, previsto: 4800 });
  itv.cada = 24;
  add("pagos", { bienId: "coche", conceptoId: itv.id, tipo: "itv", nombre: "ITV", fecha: dentro(-203), prec: "dia", importe: 4600, domiciliado: false, km: 81200 });
  suelto("coche", "revision", "Revisión y aceite", 96, 214, { km: 82900 });
  suelto("coche", "revision", "Revisión", 461, 268, { km: 71400 });
  serie("furgo", "seguro", "Seguro", dentro(209), [340, 331, 318, 310]);
  serie("furgo", "impuesto", "Impuesto", dentro(113), [50, 50, 49, 49], { dom: false });
  serie("furgo", "itv", "ITV", dentro(24), [48, 47, 46], { dom: false });
  suelto("furgo", "averia", "Neumáticos", 74, 352, { km: 125100 });
  serie("moto", "seguro", "Seguro", dentro(167), [98, 96, 95]);
  serie("moto", "impuesto", "Impuesto", dentro(113), [25, 25, 25], { dom: false });
  serie("moto", "itv", "ITV", dentro(-22), [null, 41], { dom: false, previsto: 4300 }).cada = 24;
  suelto("moto", "averia", "Batería y revisión", 122, 155);

  serie("ciudad", "seguro", "Seguro de hogar", dentro(17), [212, 205, 198, 190], { compania: "Aseguradora de ejemplo" });
  serie("ciudad", "ibi", "IBI", dentro(287), [486, 502, 511, 520]);
  serie("ciudad", "basuras", "Basuras", dentro(302), [98, 92]);
  const luz = add("conceptos", { bienId: "ciudad", tipo: "suministro", nombre: "Luz", cada: 1, proximo: dentro(12), prec: "dia", importe: 4600, estimado: true, domiciliado: true, aviso: 0 });
  const consumo = [[46, 137], [42, 121], [40, 109], [42, 118], [66, 238], [68, 249], [46, 141], [38, 104], [44, 126], [50, 152], [58, 187], [72, 241], [45, 133], [41, 117], [39, 106], [43, 120], [70, 255], [71, 262]];
  consumo.forEach(([e, k], i) => add("pagos", { bienId: "ciudad", conceptoId: luz.id, tipo: "suministro", nombre: "Luz", fecha: L.sumarMeses(dentro(12), -(i + 1)), prec: "dia", importe: e * 100, kwh: k, domiciliado: true }));
  serie("pueblo", "seguro", "Seguro de hogar", dentro(113), [192, 187, 183, 180]);
  serie("pueblo", "ibi", "IBI", dentro(262), [74, 72, 72, 70], { dom: false });
  suelto("pueblo", "averia", "Arreglo del tejado", 279, 238);

  serie("personal", "seguro", "Seguro de vida", dentro(88), [165, 158, 151]);
  serie("personal", "seguro", "Seguro de salud", dentro(344), [528, 512, 498]);
  serie("personal", "licencia", "Licencia de pesca", dentro(198), [41, 41, 40], { dom: false });
  const renta = serie("personal", "renta", "Renta", dentro(170), [-310, 85, -142], { dom: false });
  renta.importe = null;

  const viaje = add("proyectos", { nombre: "Escapada a la costa", clase: "viaje", inicio: dentro(-17), fin: dentro(-14), prec: "dia", presupuesto: 25000, estado: "abierto", bienId: null });
  add("gastos", { proyectoId: viaje.id, nombre: "Gasolina", importe: 6200, fecha: dentro(-17), prec: "dia" });
  add("gastos", { proyectoId: viaje.id, nombre: "Museo", importe: 1800, fecha: dentro(-15), prec: "dia" });
  const bano = add("proyectos", { nombre: "Reforma del baño", clase: "reforma", inicio: dentro(-80), prec: "dia", presupuesto: 350000, estado: "abierto", bienId: "pueblo" });
  [["Señal al albañil", 80000, -80], ["Azulejos y grifería", 94000, -63], ["Segundo pago", 100000, -38]].forEach(([nombre, importe, dias]) => add("gastos", { proyectoId: bano.id, nombre, importe, fecha: dentro(dias), prec: "dia" }));
  add("gastos", { proyectoId: bano.id, nombre: "Pago final", importe: 76000, fecha: dentro(20), prec: "dia", previsto: true });
  const ventanas = add("proyectos", { nombre: "Cambio de ventanas", clase: "reforma", inicio: `${anio - 2}-01-01`, prec: "anio", estado: "terminado", bienId: "ciudad" });
  add("gastos", { proyectoId: ventanas.id, nombre: "Total", importe: 410000, fecha: `${anio - 2}-12-31`, prec: "anio" });

  const g = add("grupos", { nombre: "Escapada a la costa", proyectoId: viaje.id, creado: m, personas: [{ id: "yo", nombre: "", yo: true }, { id: "ana", nombre: "Ana" }, { id: "luis", nombre: "Luis" }, { id: "marta", nombre: "Marta" }] });
  [["Casa rural", 20400, "yo", -17], ["Cena del sábado", 9600, "ana", -17], ["Supermercado", 6400, "luis", -16], ["Excursión en barco", 11600, "marta", -15]].forEach(([nombre, importe, p, dias]) => add("gastosGrupo", { grupoId: g.id, nombre, importe, fecha: dentro(dias), pagadores: [{ p, c: importe }], reparto: { modo: "igual", valores: {} } }));

  [["coche", "Factura de la revisión", 96], ["coche", "Informe de la ITV", 203], ["coche", "Póliza del seguro", 322], ["ciudad", "Recibo del IBI", 78], ["ciudad", "Póliza de hogar", 348]].forEach(([bienId, titulo, dias]) => add("archivos", { bienId, ref: "bienes", refId: bienId, titulo, nombre: titulo + ".jpg", mime: "image/jpeg", fecha: dentro(-dias), subido: true }));
  return d;
}
