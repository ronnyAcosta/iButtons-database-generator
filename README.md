# DriverID Database Generator

Aplicación de escritorio para Windows que crea y edita la base de datos binaria de iButtons (llaves Dallas DS1990A) que los dispositivos LMU de CalAmp usan como lista de conductores autorizados.

Caso de uso típico: abrir la base que ya tiene un LMU, agregar las llaves de los conductores nuevos y generar el archivo actualizado.

## Qué hace

- **Lee llaves con el lector** por puerto serial. Cada llave nueva entra en la lista y el lector enciende el LED verde; si ya estaba, enciende el rojo.
- **Agrega llaves a mano**: uno o varios IDs de 16 caracteres hex, pegados uno tras otro.
- **Carga un listado de llaves existente** (archivo sin extensión o `.bin`) y pone sus llaves en la lista.
- **Edita la lista**: sin duplicados, con búsqueda y borrado de una llave, de varias seleccionadas con sus casillas o de la tabla entera, siempre con confirmación.
- **Genera el archivo** con la lista actual y su CRC recalculado. Se guarda sin extensión, como los listados que ya usan los LMU.
- **Exporta la lista a Excel.**

Cada llave se comprueba contra el CRC8 Dallas y el family code `01`. Las que no pasan se aceptan igual, marcadas como "No verificada".

## Requisitos

- Windows 10 u 11 (con WebView2, que ya viene en Windows 11)
- [Node.js](https://nodejs.org/) 24
- [pnpm](https://pnpm.io/)
- Para leer llaves: el lector de iButtons (Arduino con chip USB-serial CH340) y su driver

## Desarrollo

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
| `pnpm build:win` | Genera el instalador de Windows en `artifacts/`                |

No hace falta instalar Bun: Electrobun trae el suyo y lo descarga la primera vez que se ejecuta.

El instalador es `artifacts/stable-win-x64-DriverIDDatabaseGenerator-Setup.zip` (unos 34 MB). Se descomprime y se ejecuta el `Setup.exe` que contiene. Instala la app para el usuario actual en `%LOCALAPPDATA%\com.driverid.database-generator` y crea accesos directos en el escritorio y en el menú Inicio.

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
scripts/      Build de Windows: icono en los .exe y armado del instalador
```

La interfaz nunca toca el puerto serial ni el disco: todo pasa por `window.api` (`src/renderer/src/lib/api.ts`), que usa el RPC de Electrobun según el contrato de `src/shared/ipc.ts`.

## Stack

[Electrobun](https://electrobun.dev) 1.18 (Bun + WebView2), Vite, React, TypeScript, Tailwind, shadcn/ui, TanStack Table, zod, ExcelJS y vitest.

## Notas

- El puerto serial se maneja con la API de Windows a través de `bun:ffi`, sin módulos nativos. El paquete `serialport` no sirve en Bun sobre Windows: sus lecturas y escrituras dependen del event loop de Node (libuv), que Bun no ejecuta.
- `scripts/build-win.ts` evita dos fallos de Electrobun 1.18.1 en Windows: no puede incrustar el icono (a su CLI le falta `rcedit`) y no puede comprimir el instalador si el build se lanza desde PowerShell 7.
- El instalador no está firmado, así que Windows SmartScreen mostrará una advertencia al ejecutarlo.
