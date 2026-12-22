/* ============================================================
   Almacén del dispositivo (IndexedDB). Todo lo tuyo entra aquí ya cifrado.
   "llavero": caja fuerte, datos cifrados, intentos fallidos y ajustes del móvil.
   "ficheros": fotos y documentos, también cifrados.
   ============================================================ */

const NOMBRE = "jmps-erp";
let conexion = null;

function abrir() {
  if (!conexion) {
    conexion = new Promise((bien, mal) => {
      const peticion = indexedDB.open(NOMBRE, 1);
      peticion.onupgradeneeded = () => {
        peticion.result.createObjectStore("llavero");
        peticion.result.createObjectStore("ficheros");
      };
      peticion.onsuccess = () => {
        peticion.result.onversionchange = () => { peticion.result.close(); conexion = null; };
        bien(peticion.result);
      };
      peticion.onerror = () => { conexion = null; mal(peticion.error); };
    });
  }
  return conexion;
}

async function operar(almacen, modo, tarea) {
  const bd = await abrir();
  return new Promise((bien, mal) => {
    const t = bd.transaction(almacen, modo);
    const peticion = tarea(t.objectStore(almacen));
    t.oncomplete = () => bien(peticion ? peticion.result : undefined);
    t.onerror = () => mal(t.error);
    t.onabort = () => mal(t.error || new Error("No se ha podido guardar en este dispositivo."));
  });
}

export const leer = (clave) => operar("llavero", "readonly", (s) => s.get(clave));
export const escribir = (clave, valor) => operar("llavero", "readwrite", (s) => s.put(valor, clave));
export const quitar = (clave) => operar("llavero", "readwrite", (s) => s.delete(clave));

export const leerFichero = (id) => operar("ficheros", "readonly", (s) => s.get(id));
export const escribirFichero = (id, caja) => operar("ficheros", "readwrite", (s) => s.put(caja, id));
export const quitarFichero = (id) => operar("ficheros", "readwrite", (s) => s.delete(id));
export const listaFicheros = () => operar("ficheros", "readonly", (s) => s.getAllKeys());

export async function pesoFicheros() {
  const cajas = await operar("ficheros", "readonly", (s) => s.getAll());
  return cajas.reduce((n, c) => n + c.ct.byteLength, 0);
}

export async function borrarTodo() {
  await operar("llavero", "readwrite", (s) => s.clear());
  await operar("ficheros", "readwrite", (s) => s.clear());
}
