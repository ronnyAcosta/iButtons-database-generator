/// <reference types="vite/client" />

// Versión para navegador de ExcelJS (la entrada por defecto del paquete es la de Node).
declare module 'exceljs/dist/exceljs.min.js' {
  import ExcelJS from 'exceljs'
  export default ExcelJS
}
