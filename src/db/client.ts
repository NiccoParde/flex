/** Client RPC verso il worker SQLite: tutte le chiamate sono asincrone. */
import type { DbName, FoodRow, InitInfo, Params, Req, SearchHit } from './protocol'

type Pending = { res: (v: unknown) => void; rej: (e: Error) => void }

let worker: Worker | null = null
let seq = 0
const pending = new Map<number, Pending>()

function w() {
  if (worker) return worker
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (ev: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>) => {
    const p = pending.get(ev.data.id)
    if (!p) return
    pending.delete(ev.data.id)
    if (ev.data.ok) p.res(ev.data.result)
    else p.rej(new Error(ev.data.error))
  }
  return worker
}

function call<T>(req: Req, transfer: Transferable[] = []): Promise<T> {
  const id = ++seq
  return new Promise<T>((res, rej) => {
    pending.set(id, { res: res as (v: unknown) => void, rej })
    w().postMessage({ ...req, id }, transfer)
  })
}

let ready: Promise<InitInfo> | null = null
export const initDb = () => (ready ??= call<InitInfo>({ op: 'init' }))

export const db = {
  all: async <T = Record<string, unknown>>(name: DbName, sql: string, params?: Params) => {
    await initDb()
    return call<T[]>({ op: 'all', db: name, sql, params })
  },
  run: async (name: DbName, sql: string, params?: Params) => {
    await initDb()
    return call<number>({ op: 'run', db: name, sql, params })
  },
  tx: async (name: DbName, stmts: [string, Params][]) => {
    await initDb()
    return call<boolean>({ op: 'tx', db: name, stmts })
  },
  searchFoods: async (q: string, limit = 30) => {
    await initDb()
    return call<SearchHit[]>({ op: 'searchFoods', q, limit })
  },
  barcode: async (code: string) => {
    await initDb()
    return call<FoodRow | null>({ op: 'barcode', code })
  },
  /** lo stream (già decompresso) viene trasferito al worker, che lo scrive su OPFS a blocchi */
  installPack: async (stream: ReadableStream<Uint8Array>, info: { id: string; version: string; sha256: string; size: number }) => {
    await initDb()
    return call<{ products: number; size: number }>({ op: 'installPack', stream, info }, [stream as unknown as Transferable])
  },
  packStatus: async () => {
    await initDb()
    return call<{ id: string; version: string; products: number; bytes: number; installed_at: number }[]>({
      op: 'all',
      db: 'main',
      sql: 'SELECT id, version, products, bytes, installed_at FROM packs',
    })
  },
  removePack: async () => {
    await initDb()
    return call<void>({ op: 'removePack' })
  },
  exportMain: async () => {
    await initDb()
    return call<Uint8Array>({ op: 'export' })
  },
}
