/**
 * Foto e brevi video dell'utente (registrazioni corporee, esecuzione degli esercizi).
 * Stanno in IndexedDB: nel localStorage dello store non ci starebbero.
 */
import { createStore, del, entries, get, keys, set } from 'idb-keyval'
import { useEffect, useState } from 'react'
import { uid } from './calc'

const db = createStore('flex-media', 'files')

export async function saveMedia(data: Blob): Promise<string> {
  const id = uid()
  await set(id, data, db)
  return id
}

export const getMedia = (id: string) => get<Blob>(id, db)

/** senza elenco cancella tutto */
export async function deleteMedia(ids?: string[]) {
  const list = ids ?? ((await keys(db)) as string[])
  await Promise.all(list.map((id) => del(id, db).catch(() => {})))
}

const toDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result))
    r.onerror = () => rej(r.error)
    r.readAsDataURL(b)
  })

/** per il backup: tutti i file come data URL */
export async function exportMedia(): Promise<Record<string, string>> {
  const all = await entries<string, Blob>(db)
  return Object.fromEntries(await Promise.all(all.map(async ([k, v]) => [k, await toDataUrl(v)] as const)))
}

export async function importMedia(files: Record<string, string>) {
  for (const [id, url] of Object.entries(files)) {
    if (!url.startsWith('data:image/') && !url.startsWith('data:video/')) continue
    await set(id, await (await fetch(url)).blob(), db)
  }
}

/** URL temporaneo di un file salvato, da usare in <img> e <video> */
export function useMedia(id?: string) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    let live = true
    let made: string | undefined
    setUrl(undefined)
    if (id)
      void getMedia(id).then((b) => {
        if (!live || !b) return
        made = URL.createObjectURL(b)
        setUrl(made)
      })
    return () => {
      live = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [id])
  return url
}
