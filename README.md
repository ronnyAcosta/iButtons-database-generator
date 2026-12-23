# DriverID Database Generator

Aplicación de escritorio para Windows que crea y edita listas de conductores autorizados a partir de sus iButtons (llaves Dallas DS1990A). El archivo que genera es compatible con dispositivos LMU de CalAmp.

Caso de uso típico: abrir la base que ya tiene un LMU, agregar las llaves de los conductores nuevos y generar el archivo actualizado.

> **Proyecto independiente.** No está afiliado a CalAmp ni cuenta con su respaldo. CalAmp y LMU se mencionan solo para indicar con qué dispositivos es compatible la app. Las marcas pertenecen a sus dueños.

## Qué hace

- **Lee llaves con el lector** por puerto serial. Cada llave nueva entra en la lista y el lector enciende el LED verde; si ya estaba, enciende el rojo.
- **Agrega llaves a mano**: uno o varios IDs de 16 caracteres hex, pegados uno tras otro.
- **Carga un listado de llaves existente** (archivo sin extensión o `.bin`) y pone sus llaves en la lista.
- **Edita la lista**: sin duplicados, con búsqueda y borrado de una llave, de varias seleccionadas con sus casillas o de la tabla entera, siempre con confirmación.
- **Genera el archivo** con la lista actual y su CRC recalculado. Se guarda sin extensión, como los listados que ya usan los LMU.
- **Exporta la lista a Excel.**

Cada llave se comprueba contra el CRC8 Dallas y el family code `01`. Las que no pasan se aceptan igual, marcadas como "No verificada".

## Instalar

Descarga uno de los dos archivos de la [última versión](https://github.com/ronnyAcosta/iButtons-database-generator/releases/latest):

| Archivo                                              | Para qué                                                                                            |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `DriverID-Database-Generator-Setup-<versión>.exe`    | Instalador. Es la opción recomendada: no pide permisos de administrador y crea los accesos directos |
| `DriverID-Database-Generator-Portable-<versión>.zip` | Versión portable. Se descomprime en cualquier carpeta y se abre con `bin\launcher.exe`              |

La app funciona en Windows 10 y 11 de 64 bits. Los archivos no están firmados, así que Windows SmartScreen puede mostrar una advertencia al abrirlos. Para continuar, pulsa **Más información** y luego **Ejecutar de todas formas**.

La app necesita **WebView2**, que ya viene en Windows 11. Si falta, el instalador lo descarga de Microsoft (hace falta internet). Con la versión portable hay que [instalarlo a mano](https://developer.microsoft.com/microsoft-edge/webview2/) con el "Evergreen Bootstrapper".

Para leer llaves hace falta el lector de iButtons y el driver de su chip USB, el **CH340**. Si la app no detecta el lector al conectarlo, instala el [driver del fabricante](https://www.wch-ic.com/downloads/CH341SER_EXE.html). Sin lector se puede usar todo lo demás.

## Usar la app

1. **Carga la base que ya tiene el LMU** con **Cargar listado de llaves…**. Reemplaza la lista que haya en la tabla. Para crear una base desde cero, salta este paso.
2. **Agrega las llaves nuevas**, de una de estas formas:
   - Con el lector: conéctalo por USB, elige su puerto, pulsa **Conectar** y apoya cada llave. El LED verde indica que entró en la lista; el rojo, que ya estaba.
   - A mano: escribe el ID grabado en la llave y pulsa **Agregar**. El desplegable **¿Dónde encuentro el ID?** muestra en qué orden se lee.
3. **Quita las que sobren**, una a una o marcando sus casillas. **Limpiar tabla** las quita todas.
4. **Genera el archivo** con **Generar base de datos…** y cárgalo en el LMU tal cual, sin agregarle una extensión.

**Exportar a Excel…** guarda la misma lista en un `.xlsx`. Ese archivo es solo para consulta: el LMU no lo lee.

## Desarrollo

Hace falta [Node.js](https://nodejs.org/) 24 y [pnpm](https://pnpm.io/). Para generar el instalador, también Inno Setup 6:

```bash
winget install JRSoftware.InnoSetup -e --source winget --scope user
```

Para abrir la app en desarrollo:

```bash
pnpm install
pnpm dev
```

En desarrollo aparece un puerto **Simulador** en el selector del lector. Emite llaves falsas con el mismo formato que el hardware, así que se puede trabajar sin el lector conectado.

| Comando          | Qué hace                                                       |
| ---------------- | -------------------------------------------------------------- |
| `pnpm dev`       | Abre la app con recarga en caliente de la interfaz             |
| `pnpm start`     | Abre la app con la interfaz compilada, sin recarga en caliente |
| `pnpm test`      | Corre los tests unitarios (vitest)                             |
| `pnpm typecheck` | Comprueba los tipos del proceso Bun y de la interfaz           |
| `pnpm lint`      | ESLint                                                         |
| `pnpm format`    | Prettier                                                       |
| `pnpm build:win` | Genera el instalador y el portable en `artifacts/`             |

No hace falta instalar Bun: Electrobun trae el suyo y lo descarga la primera vez que se ejecuta.

`pnpm build:win` deja en `artifacts/` los dos archivos de un release: `DriverID-Database-Generator-Setup-<versión>.exe` (unos 31 MB) y `DriverID-Database-Generator-Portable-<versión>.zip` (unos 44 MB). Los demás archivos de esa carpeta son del actualizador de Electrobun, que la app no usa.

La app instalada queda en `%LOCALAPPDATA%\Programs\DriverID Database Generator`. Las preferencias se guardan en `%LOCALAPPDATA%\com.driverid.database-generator`, también con la versión portable.

Para usar el simulador en la app empaquetada, arráncala con la variable de entorno `DRIVERID_SIMULATOR=1`.

## Formato del archivo

Es el contrato con el LMU y no debe cambiar:

```
[ID 1: 8 bytes][ID 2: 8 bytes] … [ID N: 8 bytes][CRC16: 2 bytes]
```

- Los IDs van concatenados, sin cabecera ni separadores.
- El CRC es **CRC16-XMODEM** (polinomio `0x1021`, valor inicial `0x0000`) calculado sobre todos los IDs y añadido en big-endian.
- La base generada no lleva extensión de archivo.
- Al cargar, solo se aceptan archivos sin extensión o `.bin`. Si el archivo termina en un CRC válido, se quita. Si no, se cargan las llaves completas de 8 bytes y se descartan los bytes que sobren al final, con un aviso. Solo se rechaza si no queda ninguna llave completa. El CRC siempre se recalcula al generar.

## El lector

El hardware y el firmware están en su propio repositorio, [iButtons-reader](https://github.com/ronnyAcosta/iButtons-reader): esquemas, diseños de PCB, lista de piezas y cómo cargar el firmware. Es un Arduino Nano con dos LEDs y el contacto para la llave.

Así se comunica con la app:

- Serial a **115200 8N1**. La app lo detecta por el VID `1A86` del CH340, sin elegir puerto a ciegas.
- Envía cada ID como 16 caracteres hex en minúsculas seguidos de `*`.
- La app responde con un byte: `0x00` (llave nueva, LED verde) o `0x01` (duplicada, LED rojo).
- Mientras la llave sigue apoyada, el lector la reenvía. Esas lecturas repetidas se ignoran durante 3 segundos.

## Estructura

```
src/
  bun/        Proceso Bun: ventana, RPC, lector (puerto serial), diálogo de guardado
    win32/    Llamadas a la API de Windows por bun:ffi (puerto serial, puertos, diálogo, ventana)
  renderer/   Interfaz en React: lista, validaciones, generación del archivo
  shared/     Funciones puras y tipos: CRC16, CRC8, formato del archivo, parser del lector, contrato RPC
  types/      Declaraciones mínimas de Electrobun para el typecheck
installer/    Script de Inno Setup y LEEME de la versión portable
scripts/      Build de Windows: icono en los .exe, instalador, portable y avisos de licencias
```

La interfaz nunca toca el puerto serial ni el disco: todo pasa por `window.api` (`src/renderer/src/lib/api.ts`), que usa el RPC de Electrobun según el contrato de `src/shared/ipc.ts`.

## Stack

[Electrobun](https://electrobun.dev) 1.18 (Bun + WebView2), Vite, React, TypeScript, Tailwind, shadcn/ui, TanStack Table, zod, ExcelJS y vitest.

## Notas

- El puerto serial se maneja con la API de Windows a través de `bun:ffi`, sin módulos nativos. El paquete `serialport` no sirve en Bun sobre Windows: sus lecturas y escrituras dependen del event loop de Node (libuv), que Bun no ejecuta.
- `scripts/build-win.ts` evita dos fallos de Electrobun 1.18.1 en Windows: no puede incrustar el icono (a su CLI le falta `rcedit`) y no puede comprimir el instalador si el build se lanza desde PowerShell 7.

## Licencia

El código de este proyecto se publica con licencia [MIT](LICENSE). El instalador y el portable incluyen además `LICENCIAS-TERCEROS.txt`, con los avisos de los componentes que usa la app.
