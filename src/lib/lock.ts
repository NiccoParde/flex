/**
 * Blocco privacy: il PIN non viene salvato, solo il suo hash con sale.
 * Protegge da chi prende in mano il telefono sbloccato; non cifra i dati sul dispositivo.
 */
export const PIN_MIN = 4
export const PIN_MAX = 8

export const newSalt = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')

export async function hashPin(pin: string, salt: string) {
  const data = new TextEncoder().encode(`${salt}:${pin}`)
  const out = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(out), (b) => b.toString(16).padStart(2, '0')).join('')
}
