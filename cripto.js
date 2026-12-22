/* ============================================================
   Cifrado del dispositivo.

   - Los datos se cifran con una clave aleatoria (AES-GCM de 256 bits).
   - Esa clave se guarda, a su vez, cifrada con otra que sale de tu contraseña
     (PBKDF2, 600.000 vueltas). La contraseña no se guarda en ningún sitio.
   - La huella o la cara, si la activas, guarda otra copia cifrada de la misma clave.
   ============================================================ */

const VUELTAS = 600000;
const codificar = new TextEncoder();
const descodificar = new TextDecoder();

export const aleatorio = (n) => crypto.getRandomValues(new Uint8Array(n));

async function claveDeContrasena(contrasena, sal, vueltas) {
  const base = await crypto.subtle.importKey("raw", codificar.encode(contrasena.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: vueltas }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function cifrarBytes(clave, bytes) {
  const iv = aleatorio(12);
  return { iv, ct: new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, clave, bytes)) };
}

export async function descifrarBytes(clave, caja) {
  return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: caja.iv }, clave, caja.ct));
}

export const cifrarJSON = (clave, objeto) => cifrarBytes(clave, codificar.encode(JSON.stringify(objeto)));
export const descifrarJSON = async (clave, caja) => JSON.parse(descodificar.decode(await descifrarBytes(clave, caja)));

const importar = (bruta) => crypto.subtle.importKey("raw", bruta, "AES-GCM", false, ["encrypt", "decrypt"]);

/* Crea la caja fuerte con una contraseña nueva. */
export async function crearBoveda(contrasena) {
  const bruta = aleatorio(32);
  const sal = aleatorio(16);
  const boveda = { v: 1, sal, vueltas: VUELTAS, llave: await cifrarBytes(await claveDeContrasena(contrasena, sal, VUELTAS), bruta) };
  const clave = await importar(bruta);
  bruta.fill(0);
  return { boveda, clave };
}

async function llaveBruta(boveda, contrasena) {
  try {
    return await descifrarBytes(await claveDeContrasena(contrasena, boveda.sal, boveda.vueltas), boveda.llave);
  } catch (error) {
    return null;
  }
}

/* Devuelve la clave de los datos, o null si la contraseña no es correcta. */
export async function abrirBoveda(boveda, contrasena) {
  const bruta = await llaveBruta(boveda, contrasena);
  if (!bruta) return null;
  const clave = await importar(bruta);
  bruta.fill(0);
  return clave;
}

export async function cambiarContrasena(boveda, actual, nueva) {
  const bruta = await llaveBruta(boveda, actual);
  if (!bruta) return null;
  const sal = aleatorio(16);
  const llave = await cifrarBytes(await claveDeContrasena(nueva, sal, VUELTAS), bruta);
  bruta.fill(0);
  return { ...boveda, sal, vueltas: VUELTAS, llave };
}

/* ---------- Huella o cara (WebAuthn con la extensión PRF) ---------- */

export async function hayHuella() {
  try {
    return Boolean(window.PublicKeyCredential) && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch (error) {
    return false;
  }
}

async function claveDeHuella(secreto) {
  const base = await crypto.subtle.importKey("raw", secreto, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: codificar.encode("jmps-erp huella") }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

async function secretoDeHuella(credencial, sal) {
  const respuesta = await navigator.credentials.get({
    publicKey: { challenge: aleatorio(32), allowCredentials: [{ type: "public-key", id: credencial }], userVerification: "required", timeout: 60000, extensions: { prf: { eval: { first: sal } } } }
  });
  const prf = respuesta.getClientExtensionResults().prf;
  return prf && prf.results && prf.results.first ? new Uint8Array(prf.results.first) : null;
}

/* Pide la contraseña porque necesita la clave original para guardar otra copia. */
export async function activarHuella(boveda, contrasena) {
  const bruta = await llaveBruta(boveda, contrasena);
  if (!bruta) return { error: "contrasena" };
  const sal = aleatorio(32);
  const nueva = await navigator.credentials.create({
    publicKey: {
      challenge: aleatorio(32), rp: { name: "JMPS ERP" }, user: { id: aleatorio(16), name: "JMPS ERP", displayName: "JMPS ERP" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }], timeout: 60000,
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "preferred" }, extensions: { prf: { eval: { first: sal } } }
    }
  });
  const prf = nueva.getClientExtensionResults().prf;
  const credencial = new Uint8Array(nueva.rawId);
  let secreto = prf && prf.results && prf.results.first ? new Uint8Array(prf.results.first) : null;
  if (!secreto && prf && prf.enabled) secreto = await secretoDeHuella(credencial, sal);
  if (!secreto) return { error: "nodisponible" };
  const llave = await cifrarBytes(await claveDeHuella(secreto), bruta);
  bruta.fill(0);
  return { boveda: { ...boveda, huella: { credencial, sal, llave } } };
}

export async function abrirConHuella(boveda) {
  const secreto = await secretoDeHuella(boveda.huella.credencial, boveda.huella.sal);
  if (!secreto) return null;
  const bruta = await descifrarBytes(await claveDeHuella(secreto), boveda.huella.llave);
  const clave = await importar(bruta);
  bruta.fill(0);
  return clave;
}

/* ---------- Copia de seguridad en un archivo, con su propia contraseña ---------- */

const aBase64 = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
const deBase64 = (texto) => Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));

export async function crearCopia(objeto, contrasena) {
  const sal = aleatorio(16);
  const caja = await cifrarJSON(await claveDeContrasena(contrasena, sal, VUELTAS), objeto);
  return JSON.stringify({ formato: "jmps-erp-copia", v: 1, vueltas: VUELTAS, sal: aBase64(sal), iv: aBase64(caja.iv), datos: aBase64(caja.ct) });
}

export async function abrirCopia(texto, contrasena) {
  let copia;
  try { copia = JSON.parse(texto); } catch (error) { throw new Error("Este archivo no es una copia de JMPS ERP."); }
  if (!copia || copia.formato !== "jmps-erp-copia") throw new Error("Este archivo no es una copia de JMPS ERP.");
  if (copia.v !== 1 || !(copia.vueltas >= 100000 && copia.vueltas <= 5000000)) throw new Error("Esta copia es de una versión que no conozco.");
  try {
    return await descifrarJSON(await claveDeContrasena(contrasena, deBase64(copia.sal), copia.vueltas), { iv: deBase64(copia.iv), ct: deBase64(copia.datos) });
  } catch (error) {
    throw new Error("La contraseña de la copia no es correcta.");
  }
}
