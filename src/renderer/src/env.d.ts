/// <reference types="vite/client" />

// Browser build of ExcelJS (the package's default entry point is the Node one).
declare module 'exceljs/dist/exceljs.min.js' {
  import ExcelJS from 'exceljs'
  export default ExcelJS
}
