# JMPS ERP

App web instalable (PWA) para llevar los seguros, impuestos, revisiones y gastos de coches y casas, los proyectos y los gastos compartidos. Avisa antes de que algo caduque.

**En este repositorio no hay ningún dato personal.** Los datos se guardan cifrados en cada dispositivo y, si se conecta, en el OneDrive de quien la usa. Los nombres y cifras del código son inventados.

## Publicarla en GitHub Pages

1. Crea un repositorio y sube **todos** los archivos de esta carpeta, sin meterlos en otra.
2. En el repositorio: **Settings › Pages › Deploy from a branch › main › / (root) › Save**.
3. A los pocos minutos estará en `https://TU_USUARIO.github.io/TU_REPOSITORIO/`.

Ya se puede usar, con los datos solo en ese dispositivo.

## Conectar OneDrive (una sola vez)

1. Entra en [Microsoft Entra](https://entra.microsoft.com) › **Registros de aplicaciones › Nuevo registro**.
2. Nombre: `JMPS ERP`. Así se llamará su carpeta en OneDrive.
3. Tipos de cuenta: **Solo cuentas personales de Microsoft**.
4. URI de redirección: elige **Aplicación de página única (SPA)** y pega la dirección de la app, con la barra final. La ves en la app, en **Ajustes › OneDrive**.
5. Registra y copia el **Id. de aplicación (cliente)**.
6. Pégalo en `config.js`, entre las comillas, y sube ese archivo.
7. En la app: **Ajustes › Conectar OneDrive**.

No crees ningún «secreto de cliente»: no hace falta y no debe estar en un repositorio público. El Id. de aplicación sí puede verse; no da acceso a los datos.

En el segundo móvil: abre la misma dirección, crea su contraseña y conecta OneDrive. Aparecerá todo.

## Instalarla en el móvil

- **Android (Chrome):** menú ⋮ › **Instalar aplicación** o **Añadir a pantalla de inicio**.
- **iPhone (Safari):** Compartir › **Añadir a pantalla de inicio**.

## Cómo protege los datos

- Contraseña al abrir y bloqueo automático. Tras 2 fallos seguidos hay que esperar 1 minuto; tras 4, 5 minutos; tras 6, 15 minutos; y a partir de 8, 1 hora.
- Los datos, las fotos y la sesión de Microsoft se guardan cifrados (AES-GCM de 256 bits). La contraseña no se guarda.
- **Si se olvida la contraseña, los datos de ese dispositivo no se pueden recuperar.** Lo que ya esté en OneDrive, sí.
- La espera frena a quien coge el móvil, no a quien copie los datos cifrados: para eso cuenta que la contraseña sea larga.
- En OneDrive los datos están sin cifrar, protegidos por la cuenta de Microsoft. Conviene activar en ella la verificación en dos pasos.
- La app solo pide permiso para su propia carpeta de OneDrive.
- A las fotos se les quita la ubicación antes de guardarlas.
- Microsoft limita la sesión de las webs a 24 horas: pasado ese tiempo hay que tocar «Volver a conectar», casi siempre sin escribir nada.

## Antes de subir cambios

- No subas capturas de la app con datos reales, copias, Excel ni PDF. El archivo `.gitignore` ayuda, pero no actúa si subes los archivos desde la web de GitHub.
- Git guarda el historial: borrar un archivo no lo quita de las versiones anteriores.
- Al actualizar la app, **no sustituyas `config.js`** o tendrás que volver a pegar el Id.
- Si cambias algún archivo, sube también el número de `VERSION` en `sw.js`.

## Archivos

| Archivo | Para qué |
|---|---|
| `config.js` | El Id. de aplicación de Microsoft. Lo único que hay que rellenar |
| `logica.js` | Fechas, dinero, avisos, totales y repartos |
| `cripto.js`, `almacen.js`, `estado.js` | Cifrado y datos del dispositivo |
| `nube.js` | OneDrive |
| `vistas.js`, `formularios.js`, `piezas.js`, `dibujos.js`, `styles.css` | Pantallas |
| `excel.js`, `importar.js` | Exportar e importar Excel |
| `ejemplo.js` | Datos inventados para verla sin estrenarla |
| `sw.js`, `manifest.webmanifest` | Instalación y uso sin conexión |

Letras: Schibsted Grotesk y Nunito, con licencia SIL OFL (`licencias-letras.txt`).
