# DriverID Database Generator

Aplicación de escritorio para Windows que crea y edita la base de datos binaria de iButtons (llaves Dallas DS1990A) que los dispositivos LMU de CalAmp usan como lista de conductores autorizados.

Caso de uso típico: abrir la base que ya tiene un LMU, agregar las llaves de los conductores nuevos y generar el archivo actualizado.

## Qué hace

- **Lee llaves con el lector** por puerto serial. Cada llave nueva entra en la lista y el lector enciende el LED verde; si ya estaba, enciende el rojo.
- **Agrega llaves a mano**: uno o varios IDs de 16 caracteres hex, pegados uno tras otro.
- **Abre una base de datos existente** y carga sus llaves en la lista.
- **Edita la lista**: sin duplicados, con búsqueda y borrado.
- **Genera el archivo** con la lista actual y su CRC recalculado.
- **Exporta la lista a Excel.**

Cada llave se comprueba contra el CRC8 Dallas y el family code `01`. Las que no pasan se aceptan igual, marcadas como "No verificada".

## Requisitos

- Windows 10 u 11
- [Node.js](https://nodejs.org/) 24
- [pnpm](https://pnpm.io/)
- Para leer llaves: el lector de iButtons (Arduino con chip USB-serial CH340) y su driver

## Desarrollo

```bash
pnpm install
pnpm dev
```

En desarrollo aparece un puerto **Simulador** en el selector del lector. Emite llaves falsas con el mismo formato que el hardware, así que se puede trabajar sin el lector conectado.

| Comando          | Qué hace                                        |
| ---------------- | ----------------------------------------------- |
| `pnpm dev`       | Abre la app con recarga en caliente             |
| `pnpm test`      | Corre los tests unitarios (vitest)              |
| `pnpm typecheck` | Comprueba los tipos de main, preload y renderer |
| `pnpm lint`      | ESLint                                          |
| `pnpm format`    | Prettier                                        |
| `pnpm build:win` | Genera el instalador de Windows en `dist/`      |

Para usar el simulador en la app empaquetada, arráncala con la variable de entorno `DRIVERID_SIMULATOR=1`.

## Formato del archivo

Es el contrato con el LMU y no debe cambiar:

```
[ID 1: 8 bytes][ID 2: 8 bytes] … [ID N: 8 bytes][CRC16: 2 bytes]
```

- Los IDs van concatenados, sin cabecera ni separadores.
- El CRC es **CRC16-XMODEM** (polinomio `0x1021`, valor inicial `0x0000`) calculado sobre todos los IDs y añadido en big-endian.
- Un archivo es válido si su tamaño cumple `tamaño % 8 === 2`.
- Al abrir un archivo, el CRC se descarta y se recalcula al generar. Si no coincidía, la app avisa pero carga las llaves.

## El lector

- Serial a **115200 8N1**. La app lo detecta por el VID `1A86` del CH340, sin elegir puerto a ciegas.
- Envía cada ID como 16 caracteres hex en minúsculas seguidos de `*`.
- La app responde con un byte: `0x00` (llave nueva, LED verde) o `0x01` (duplicada, LED rojo).
- Mientras la llave sigue apoyada, el lector la reenvía. Esas lecturas repetidas se ignoran durante 3 segundos.

## Estructura

```
src/
  main/       Proceso principal (Node): puerto serial, diálogo de guardado, IPC
  preload/    Puente: expone window.api al renderer
  renderer/   Interfaz en React: lista, validaciones, generación del archivo
  shared/     Funciones puras y tipos: CRC16, CRC8, formato del archivo, parser del lector
```

El renderer nunca toca `serialport` ni el disco: todo pasa por `window.api`, definido en `src/shared/ipc.ts`.

## Stack

Electron con electron-vite, React, TypeScript, Tailwind, shadcn/ui, TanStack Table, serialport, zod, ExcelJS y vitest.

## Notas

- `serialport` usa sus binarios precompilados y no se recompila al instalar. Recompilarlo falla en Windows por el límite de 260 caracteres de las rutas de pnpm.
- El instalador no está firmado, así que Windows SmartScreen mostrará una advertencia al ejecutarlo.
