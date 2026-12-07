/**
 * Prodotti italiani offline: il database SQLite compresso (gzip) è incluso nell'app;
 * al primo avvio (e quando cambia versione) viene decompresso e importato nel worker.
 * Il pacchetto si rigenera con scripts/build-pack.mjs.
 */
import { db } from '../db/client'

interface PackManifestItem {
  id: string
  version: string
  url: string
  size: number
  sha256: string
}

const MANIFEST_URL = import.meta.env.BASE_URL + 'packs/manifest.json'

/**
 * Alcuni server inviano il .gz con Content-Encoding: gzip e il browser lo decomprime già:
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
    throw new Error('il file non è un pacchetto valido')
  }
  return gz ? rest.pipeThrough(new DecompressionStream('gzip') as unknown as TransformStream<Uint8Array, Uint8Array>) : rest
}

/** installa il pacchetto incluso se manca o se l'app ne porta uno più recente */
export async function ensurePack(installed?: string) {
  const r = await fetch(MANIFEST_URL, { cache: 'no-cache' })
  if (!r.ok) throw new Error('manifest ' + r.status)
  const p = ((await r.json()) as { packs: PackManifestItem[] }).packs?.[0]
  if (!p || p.version === installed) return
  const file = await fetch(new URL(p.url, new URL(MANIFEST_URL, location.href)))
  if (!file.ok || !file.body) throw new Error('pacchetto ' + file.status)
  await db.installPack(await sniffGunzip(file.body), { id: p.id, version: p.version, sha256: p.sha256, size: p.size })
}
