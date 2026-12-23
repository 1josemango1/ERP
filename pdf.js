/* ============================================================
   PDF sencillo hecho a mano: texto, cajas y trazos en hojas A4.
   Usa las letras que ya trae cualquier lector (Helvetica), así que pesa muy poco.
   Las medidas van en puntos y desde arriba a la izquierda.
   ============================================================ */

const ANCHOS = {
  normal: "278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584 350 556 350 222 556 333 1000 556 556 333 1000 667 333 1000 350 611 350 350 222 222 333 333 350 556 1000 333 1000 500 333 944 350 500 667 278 333 556 556 556 556 260 556 333 737 370 556 584 333 737 333 400 584 333 333 333 556 537 278 333 333 365 556 834 834 834 611 667 667 667 667 667 667 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 500 556 556 556 556 278 278 278 278 556 556 556 556 556 556 556 584 611 556 556 556 556 500 556 500".split(" ").map(Number),
  negrita: "278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584 350 556 350 278 556 500 1000 556 556 333 1000 667 333 1000 350 611 350 350 278 278 500 500 350 556 1000 333 1000 556 333 944 350 500 667 278 333 556 556 556 556 280 556 333 737 370 556 584 333 737 333 400 584 333 333 333 611 556 278 333 333 365 556 834 834 834 611 722 722 722 722 722 722 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 556 556 556 556 556 278 278 278 278 611 611 611 611 611 611 611 584 611 611 611 611 611 556 611 556".split(" ").map(Number)
};
export const HOJA = { ancho: 595.28, alto: 841.89 };

/* Letras que no están en el mismo sitio que en Unicode. */
const RAROS = { "€": 128, "‚": 130, "„": 132, "…": 133, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151, "−": 150, "\u00a0": 32, "\u202f": 32, "\t": 32, "\n": 32, "™": 153, "Š": 138, "š": 154, "Œ": 140, "œ": 156, "Ž": 142, "ž": 158, "Ÿ": 159 };

/* Pasa el texto a los 256 signos de un PDF básico. Los emojis se quitan. */
function codificar(texto) {
  let r = "";
  for (const letra of String(texto ?? "").normalize("NFC")) {
    const n = letra.codePointAt(0);
    if (RAROS[letra]) r += String.fromCharCode(RAROS[letra]);
    else if ((n >= 32 && n < 127) || (n >= 160 && n < 256)) r += letra;
    else if (n > 0xffff || n === 0xfe0f || n === 0x200d) continue;
    else { const base = letra.normalize("NFD")[0]; r += base.charCodeAt(0) < 256 && base.charCodeAt(0) >= 32 ? base : "?"; }
  }
  return r;
}

const num = (x) => String(Math.round(x * 100) / 100);
const color = (hex) => [1, 3, 5].map((i) => num(parseInt(hex.slice(i, i + 2), 16) / 255)).join(" ");

export function crearPDF(titulo) {
  const hojas = [];
  let actual = null;
  const y_ = (y) => HOJA.alto - y;
  const escribir = (s) => { actual.push(s); };

  const pdf = {
    hoja() { actual = []; hojas.push(actual); },
    irA(i) { actual = hojas[i]; },
    get n() { return hojas.length; },

    ancho(texto, tamano, negrita) {
      const t = ANCHOS[negrita ? "negrita" : "normal"];
      return [...codificar(texto)].reduce((s, l) => s + (t[l.charCodeAt(0) - 32] || 0), 0) * tamano / 1000;
    },
    /* Reparte un texto en renglones que quepan. */
    partir(texto, tamano, negrita, ancho) {
      const renglones = [];
      String(texto ?? "").split("\n").forEach((parrafo) => {
        let r = "";
        parrafo.split(/\s+/).filter(Boolean).forEach((palabra) => {
          let p = palabra;
          if (r && pdf.ancho(`${r} ${p}`, tamano, negrita) <= ancho) { r += ` ${p}`; return; }
          if (r) renglones.push(r);
          while (p.length > 1 && pdf.ancho(p, tamano, negrita) > ancho) {
            let n = p.length - 1;
            while (n > 1 && pdf.ancho(p.slice(0, n), tamano, negrita) > ancho) n -= 1;
            renglones.push(p.slice(0, n));
            p = p.slice(n);
          }
          r = p;
        });
        renglones.push(r);
      });
      return renglones;
    },
    /* "y" es la línea sobre la que se apoya el texto. o: { t, b, c, a: "d" para alinear a la derecha } */
    texto(x, y, texto, o = {}) {
      const t = o.t || 10;
      const izq = o.a === "d" ? x - pdf.ancho(texto, t, o.b) : x;
      const s = codificar(texto).replace(/([\\()])/g, "\\$1");
      escribir(`BT /F${o.b ? 2 : 1} ${num(t)} Tf ${color(o.c || "#10152b")} rg ${num(izq)} ${num(y_(y))} Td (${s}) Tj ET`);
    },
    caja(x, y, w, h, fondo, r = 0) {
      const R = Math.min(r, w / 2, h / 2);
      const k = R * 0.5523;
      const p = (a, b) => `${num(a)} ${num(y_(b))}`;
      const camino = R <= 0 ? `${num(x)} ${num(y_(y + h))} ${num(w)} ${num(h)} re`
        : `${p(x + R, y)} m ${p(x + w - R, y)} l ${p(x + w - R + k, y)} ${p(x + w, y + R - k)} ${p(x + w, y + R)} c ${p(x + w, y + h - R)} l ${p(x + w, y + h - R + k)} ${p(x + w - R + k, y + h)} ${p(x + w - R, y + h)} c ${p(x + R, y + h)} l ${p(x + R - k, y + h)} ${p(x, y + h - R + k)} ${p(x, y + h - R)} c ${p(x, y + R)} l ${p(x, y + R - k)} ${p(x + R - k, y)} ${p(x + R, y)} c h`;
      escribir(`${color(fondo)} rg ${camino} f`);
    },
    raya(x1, x2, y, tono = "#e3e7f4") { escribir(`${color(tono)} RG 0.7 w ${num(x1)} ${num(y_(y))} m ${num(x2)} ${num(y_(y))} l S`); },
    /* Un trazo de SVG con M, L, H, V, C y Z en mayúsculas. */
    trazo(d, x, y, escala, x0, y0, fondo) {
      const partes = d.match(/[MLHVCZ][^MLHVCZ]*/g) || [];
      let cx = 0;
      let cy = 0;
      const P = (a, b) => { cx = a; cy = b; return `${num(x + (a - x0) * escala)} ${num(y_(y + (b - y0) * escala))}`; };
      const s = partes.map((t) => {
        const v = (t.slice(1).match(/-?\d*\.?\d+/g) || []).map(Number);
        if (t[0] === "M") return `${P(v[0], v[1])} m`;
        if (t[0] === "L") return `${P(v[0], v[1])} l`;
        if (t[0] === "H") return `${P(v[0], cy)} l`;
        if (t[0] === "V") return `${P(cx, v[0])} l`;
        if (t[0] === "C") return `${P(v[0], v[1])} ${P(v[2], v[3])} ${P(v[4], v[5])} c`;
        return "h";
      }).join(" ");
      escribir(`${color(fondo)} rg ${s} f*`);
    },

    bytes() {
      const objetos = [];
      const paginas = hojas.map((_, i) => 6 + i * 2);
      objetos[1] = "<< /Type /Catalog /Pages 2 0 R /Lang (es-ES) /ViewerPreferences << /DisplayDocTitle true >> >>";
      objetos[2] = `<< /Type /Pages /Count ${hojas.length} /Kids [${paginas.map((n) => `${n} 0 R`).join(" ")}] >>`;
      objetos[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
      objetos[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
      objetos[5] = `<< /Title (${codificar(titulo).replace(/([\\()])/g, "\\$1")}) /Producer (JMPS ERP) >>`;
      hojas.forEach((h, i) => {
        const s = h.join("\n");
        objetos[paginas[i]] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${HOJA.ancho} ${HOJA.alto}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${paginas[i] + 1} 0 R >>`;
        objetos[paginas[i] + 1] = `<< /Length ${s.length} >>\nstream\n${s}\nendstream`;
      });
      let s = "%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n";
      const donde = [];
      for (let i = 1; i < objetos.length; i += 1) { donde[i] = s.length; s += `${i} 0 obj\n${objetos[i]}\nendobj\n`; }
      const tabla = s.length;
      s += `xref\n0 ${objetos.length}\n0000000000 65535 f \n${donde.slice(1).map((n) => `${String(n).padStart(10, "0")} 00000 n `).join("\n")}\ntrailer\n<< /Size ${objetos.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${tabla}\n%%EOF\n`;
      return Uint8Array.from(s, (l) => l.charCodeAt(0));
    }
  };
  pdf.hoja();
  return pdf;
}
