/**
 * Pacchetto offline: download in streaming del database SQLite compresso (gzip),
 * decompressione nel browser (DecompressionStream) e importazione su OPFS nel worker.
 */
import { db } from '../db/client'

export interface PackManifestItem {
  id: string
  title: string
  version: string
  url: string
  bytes: number
  size: number
  sha256: string
  products: number
  license: string
}

/** in produzione l'URL del manifest punta alla CDN che ospita i pacchetti generati da scripts/build-pack.mjs */
export const MANIFEST_URL = import.meta.env.VITE_PACK_MANIFEST ?? import.meta.env.BASE_URL + 'packs/manifest.json'

export async function fetchManifest(): Promise<PackManifestItem[]> {
  const r = await fetch(MANIFEST_URL, { cache: 'no-cache' })
  if (!r.ok) throw new Error('manifest ' + r.status)
  const j = (await r.json()) as { packs: PackManifestItem[] }
  return j.packs ?? []
}

/**
 * Alcuni server/CDN inviano il .gz con Content-Encoding: gzip e il browser lo decomprime già:
 * si guarda la firma dei primi byte (1f 8b = gzip, "SQLite format 3" = database) e si decomprime solo se serve.
 */
async function sniffGunzip(body: ReadableStream<Uint8Array>): Promise<ReadableStream<Uint8Array>> {
  const reader = body.getReader()
  const first = await reader.read()
  const head = first.done ? undefined : first.value
  const rest = new ReadableStream<Uint8Array>({
    start(c) {
      if (head) c.enqueue(head)
      if (first.done) c.close()
    },
    async pull(c) {
      const { value, done } = await reader.read()
      if (done) c.close()
      else c.enqueue(value)
    },
    cancel: (r) => reader.cancel(r),
  })
  const gz = !!head && head[0] === 0x1f && head[1] === 0x8b
  const sqlite = !!head && new TextDecoder().decode(head.subarray(0, 15)) === 'SQLite format 3'
  if (!gz && !sqlite) {
    await reader.cancel()
    throw new Error('il file scaricato non è un pacchetto valido')
  }
  return gz ? rest.pipeThrough(new DecompressionStream('gzip') as unknown as TransformStream<Uint8Array, Uint8Array>) : rest
}

const abs = (u: string) => new URL(u, new URL(MANIFEST_URL, location.href)).href

export async function installPack(p: PackManifestItem, onProgress: (f: number) => void, signal?: AbortSignal) {
  const r = await fetch(abs(p.url), { signal })
  if (!r.ok || !r.body) throw new Error('download ' + r.status)
  const total = Number(r.headers.get('content-length')) || p.bytes
  let loaded = 0
  const progress = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, ctl) {
      loaded += chunk.byteLength
      // se il browser ha già decompresso, i byte ricevuti superano la dimensione compressa
      onProgress(Math.min(0.99, loaded / (loaded > total ? p.size : total)))
      ctl.enqueue(chunk)
    },
  })
  const stream = await sniffGunzip(r.body.pipeThrough(progress))
  return db.installPack(stream, { id: p.id, version: p.version, sha256: p.sha256, size: p.size })
}

export const removePack = () => db.removePack()
export const packStatus = () => db.packStatus()
