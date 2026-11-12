/** Polinomio x^8 + x^5 + x^4 + 1 en su forma reflejada. */
const REFLECTED_POLYNOMIAL = 0x8c

/**
 * CRC8 Dallas/Maxim (1-Wire). Cada iButton lo trae en el último byte de su ROM,
 * calculado sobre los 7 bytes anteriores (family code + número de serie).
 */
export function crc8Dallas(bytes: Uint8Array): number {
  let crc = 0
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 1 ? (crc >> 1) ^ REFLECTED_POLYNOMIAL : crc >> 1
    }
  }
  return crc
}
