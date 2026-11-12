/** Polynomial x^8 + x^5 + x^4 + 1 in its reflected form. */
const REFLECTED_POLYNOMIAL = 0x8c

/**
 * Dallas/Maxim CRC8 (1-Wire). Every iButton carries it in the last byte of its ROM,
 * calculated over the previous 7 bytes (family code + serial number).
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
