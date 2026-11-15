/**
 * Base64 for Uint8Array (no Node Buffer, so it works in the webview and in Bun).
 * Used to send file bytes over Electrobun RPC, whose messages are JSON.
 */

/** Bytes per `String.fromCharCode` call, well below the engines' argument limit. */
const CHUNK_BYTES = 0x8000

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let start = 0; start < bytes.length; start += CHUNK_BYTES) {
    binary += String.fromCharCode(...bytes.subarray(start, start + CHUNK_BYTES))
  }
  return btoa(binary)
}

/** Throws if `text` is not valid base64. */
export function base64ToBytes(text: string): Uint8Array {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index)
  return bytes
}
