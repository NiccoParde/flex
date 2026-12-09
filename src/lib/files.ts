import { Capacitor } from '@capacitor/core'

/** cartella delle copie temporanee da condividere: sul telefono ne resta una sola, l'ultima */
const DIR = 'export'

async function shareFile(name: string, data: string, title: string, utf8 = false) {
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem')
  const { Share } = await import('@capacitor/share')
  await Filesystem.rmdir({ path: DIR, directory: Directory.Cache, recursive: true }).catch(() => {})
  const r = await Filesystem.writeFile({ path: `${DIR}/${name}`, data, directory: Directory.Cache, recursive: true, encoding: utf8 ? Encoding.UTF8 : undefined })
  await Share.share({ title: name, url: r.uri, dialogTitle: title })
}

/** All'avvio: via le copie condivise da più di un'ora, comprese quelle lasciate dalle versioni precedenti. */
export async function cleanExports(maxAge = 3_600_000) {
  if (!Capacitor.isNativePlatform()) return
  const { Filesystem, Directory } = await import('@capacitor/filesystem')
  for (const dir of ['', DIR]) {
    const list = await Filesystem.readdir({ path: dir, directory: Directory.Cache }).catch(() => null)
    for (const f of list?.files ?? []) {
      // nella radice della cache ci sono anche file non nostri: si toccano solo le esportazioni di Flex
      if (f.type !== 'file' || (!dir && !/^flex-.*\.(csv|json|pdf|png|jpg)$/i.test(f.name)) || Date.now() - f.mtime < maxAge) continue
      await Filesystem.deleteFile({ path: dir ? `${dir}/${f.name}` : f.name, directory: Directory.Cache }).catch(() => {})
    }
  }
}

/** Salva/condividi un file di testo: sul telefono apre il pannello "Condividi", sul web scarica. */
export async function saveTextFile(name: string, text: string, mime = 'text/csv'): Promise<'shared' | 'downloaded'> {
  if (Capacitor.isNativePlatform()) {
    await shareFile(name, text, name, true)
    return 'shared'
  }
  const blob = new Blob([text], { type: mime + ';charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  return 'downloaded'
}

/** Salva/condividi un file binario (es. PDF): pannello "Condividi" sul telefono, download sul web. */
export async function saveBinaryFile(name: string, bytes: Uint8Array, mime: string): Promise<'shared' | 'downloaded'> {
  if (Capacitor.isNativePlatform()) {
    let bin = ''
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    await shareFile(name, btoa(bin), name)
    return 'shared'
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }))
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  return 'downloaded'
}

/** Condivide un testo con il pannello di sistema (WhatsApp, Telegram, Note, Keep…); sul web, se manca, lo copia. */
export async function shareText(title: string, text: string): Promise<'shared' | 'copied' | 'cancelled'> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { Share } = await import('@capacitor/share')
      await Share.share({ title, text, dialogTitle: title })
      return 'shared'
    }
    if (navigator.share) {
      await navigator.share({ title, text })
      return 'shared'
    }
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'cancelled'
  }
}

/** Legge un file scelto dall'utente come testo (rimuove il BOM). */
export const readTextFile = async (f: File) => (await f.text()).replace(/^﻿/, '')

/** Condivide (o scarica, sul web) un'immagine disegnata su canvas: PNG, oppure JPEG se il nome finisce in .jpg (molto più leggero con una foto). */
export async function saveCanvasImage(canvas: HTMLCanvasElement, name: string): Promise<'shared' | 'downloaded'> {
  const type = name.endsWith('.jpg') ? 'image/jpeg' : 'image/png'
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('immagine vuota'))), type, 0.9))
  if (Capacitor.isNativePlatform()) {
    const data = await new Promise<string>((res, rej) => {
      const fr = new FileReader()
      fr.onload = () => res(String(fr.result).split(',')[1] ?? '')
      fr.onerror = () => rej(fr.error)
      fr.readAsDataURL(blob)
    })
    await shareFile(name, data, 'Condividi immagine')
    return 'shared'
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  return 'downloaded'
}

/** Foto scelta dall'utente → JPEG ridimensionato (lato lungo ≤ `max` px) come data URL. */
export async function photoToJpeg(file: File, max = 1080): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image()
      i.onload = () => res(i)
      i.onerror = () => rej(new Error('foto non leggibile'))
      i.src = url
    })
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.round(img.naturalWidth * k)
    c.height = Math.round(img.naturalHeight * k)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.82)
  } finally {
    URL.revokeObjectURL(url)
  }
}
