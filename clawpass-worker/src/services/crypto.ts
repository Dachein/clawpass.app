/**
 * AES-256-GCM cookie encryption/decryption
 * Key: 32-byte hex string (64 chars)
 */
const IV_LENGTH = 12
const TAG_LENGTH = 128

function hexToBuffer(hex: string): ArrayBuffer {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16)
  }
  return bytes.buffer
}

export async function encryptCookies(cookies: object[], keyHex: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    hexToBuffer(keyHex),
    'AES-GCM',
    false,
    ['encrypt']
  )
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH))
  const encoded = new TextEncoder().encode(JSON.stringify(cookies))
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, tagLength: TAG_LENGTH },
    key,
    encoded
  )
  const combined = new Uint8Array(iv.length + cipher.byteLength)
  combined.set(iv)
  combined.set(new Uint8Array(cipher), iv.length)
  return btoa(String.fromCharCode(...combined))
}

export async function decryptCookies(encryptedBase64: string, keyHex: string): Promise<object[]> {
  const key = await crypto.subtle.importKey(
    'raw',
    hexToBuffer(keyHex),
    'AES-GCM',
    false,
    ['decrypt']
  )
  const combined = Uint8Array.from(atob(encryptedBase64), (c) => c.charCodeAt(0))
  const iv = combined.slice(0, IV_LENGTH)
  const cipher = combined.slice(IV_LENGTH)
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, tagLength: TAG_LENGTH },
    key,
    cipher
  )
  const json = new TextDecoder().decode(decrypted)
  return JSON.parse(json) as object[]
}
