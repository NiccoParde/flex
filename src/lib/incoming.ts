/**
 * File CSV condivisi con Flex da un'altra app ("Condividi" → Flex) o aperti dai file del telefono ("Apri con").
 * Il plugin nativo li legge e li consegna come testo. Sul web non esiste: ogni funzione non fa nulla.
 */
import { Capacitor, registerPlugin } from '@capacitor/core'

export interface IncomingFile {
  name: string
  text: string
  /** file troppo grande o non leggibile */
  error?: string
}

interface FlexIncomingPlugin {
  take(): Promise<Partial<IncomingFile>>
  addListener(event: 'file', fn: (f: IncomingFile) => void): Promise<{ remove: () => Promise<void> }>
}

// il plugin si usa direttamente: restituirlo da una funzione async blocca l'attesa per sempre
const plugin = Capacitor.getPlatform() === 'android' ? registerPlugin<FlexIncomingPlugin>('FlexIncoming') : null

const valid = (f: Partial<IncomingFile> | undefined): f is IncomingFile => !!f && (typeof f.text === 'string' || typeof f.error === 'string')

/** il file con cui è stata avviata l'app, se c'è; si consegna una volta sola */
export async function takeIncoming(): Promise<IncomingFile | null> {
  if (!plugin) return null
  try {
    const f = await plugin.take()
    return valid(f) ? { name: f.name ?? 'file.csv', text: f.text ?? '', error: f.error } : null
  } catch {
    return null
  }
}

/** i file che arrivano mentre l'app è aperta; restituisce come smettere */
export function onIncoming(fn: (f: IncomingFile) => void): () => void {
  if (!plugin) return () => {}
  const sub = plugin.addListener('file', (f) => {
    if (valid(f)) fn({ name: f.name ?? 'file.csv', text: f.text ?? '', error: f.error })
  })
  return () => void sub.then((x) => x.remove())
}
