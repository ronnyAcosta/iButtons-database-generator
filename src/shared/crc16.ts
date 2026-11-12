const POLYNOMIAL = 0x1021
const TOP_BIT = 0x8000
const MASK_16_BITS = 0xffff

/**
 * CRC16-XMODEM: polinomio 0x1021, valor inicial 0x0000, sin reflexión ni xorout.
 * Es el CRC que el LMU espera al final del archivo de base de datos.
 */
export function crc16xmodem(bytes: Uint8Array): number {
  let crc = 0
  for (const byte of bytes) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & TOP_BIT ? (crc << 1) ^ POLYNOMIAL : crc << 1
    }
    crc &= MASK_16_BITS
  }
  return crc
}
