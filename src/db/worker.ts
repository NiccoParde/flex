/// <reference lib="webworker" />
/**
 * Worker SQLite (sqlite-wasm ufficiale).
 * - Persistenza su OPFS tramite il VFS "opfs-sahpool" (niente header COOP/COEP, funziona nel WebView Android).
 * - Fallback: database in memoria + salvataggio del database utente in IndexedDB.
 * Tre database: ref (seed in sola lettura), pack (prodotti OFF scaricati), main (dati utente).
 */
import sqlite3InitModule, { type Database, type SAHPoolUtil, type Sqlite3Static } from '@sqlite.org/sqlite-wasm'
import { del as idbDel, get as idbGet, set as idbSet } from 'idb-keyval'
import { MAIN_SCHEMA, SCHEMA_VERSION } from './schema'
import { prefixQuery, rankScore, trigramQuery } from '../lib/rank'
import type { DbName, FoodRow, Req, SearchHit } from './protocol'

let sqlite3: Sqlite3Static
let pool: SAHPoolUtil | null = null
let mode: 'opfs' | 'memory' = 'memory'
const dbs: Partial<Record<DbName, Database>> = {}
let saveTimer: ReturnType<typeof setTimeout> | undefined

const BASE = import.meta.env.BASE_URL

async function fetchBytes(url: string) {
  const r = await fetch(url, { cache: 'no-cache' })
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  return new Uint8Array(await r.arrayBuffer())
}

function memDbFrom(bytes: Uint8Array): Database {
  const db = new sqlite3.oo1.DB()
  const p = sqlite3.wasm.allocFromTypedArray(bytes)
  const c = sqlite3.capi
  const rc = c.sqlite3_deserialize(
    db.pointer!,
    'main',
    p,
    bytes.byteLength,
    bytes.byteLength,
    c.SQLITE_DESERIALIZE_FREEONCLOSE | c.SQLITE_DESERIALIZE_RESIZEABLE,
  )
  db.checkRc(rc)
  return db
}

const META = (db: Database, k: string) => {
  try {
    return db.selectValue('SELECT v FROM meta WHERE k = ?', [k]) as string | undefined
  } catch {
    return undefined
  }
}

/** il primo nome dell'app: serve solo a ritrovare i dati salvati fino alla Alpha 1.12 */
const OLD_NAME = 'forma'

/**
 * Sposta il database utente dall'archivio col vecchio nome a quello nuovo, una volta sola.
 * L'originale si cancella soltanto dopo aver riaperto la copia e averla segnata come completa:
 * se qualcosa va storto si continua a usare il vecchio archivio e si riprova al prossimo avvio.
 */
async function moveOldPool(next: SAHPoolUtil): Promise<SAHPoolUtil> {
  const root = await navigator.storage.getDirectory()
  const found = await root.getDirectoryHandle('.' + OLD_NAME).then(
    () => true,
    () => false,
  )
  if (!found) return next
  const old = await sqlite3.installOpfsSAHPoolVfs({ name: OLD_NAME, initialCapacity: 12 })
  try {
    if (old.getFileNames().includes('/main.sqlite')) {
      const moved = () => {
        if (!next.getFileNames().includes('/main.sqlite')) return false
        const db = new next.OpfsSAHPoolDb('/main.sqlite')
        const ok = META(db, 'moved_from') === OLD_NAME
        db.close()
        return ok
      }
      if (!moved()) {
        // aprendolo si completa un'eventuale scrittura rimasta a metà
        const before = new old.OpfsSAHPoolDb('/main.sqlite')
        before.selectValue('PRAGMA quick_check')
        before.close()
        await next.importDb('/main.sqlite', old.exportFile('/main.sqlite'))
        const copy = new next.OpfsSAHPoolDb('/main.sqlite')
        if (copy.selectValue('PRAGMA quick_check') !== 'ok') throw new Error('copia del database non integra')
        copy.exec('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)')
        copy.exec({ sql: 'INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)', bind: ['moved_from', OLD_NAME] })
        copy.close()
      }
    }
    // il pacchetto prodotti e il seed si reinstallano da soli dall'app
    await old.removeVfs()
    return next
  } catch (e) {
    console.warn('[db] trasferimento rimandato', e)
    return old
  }
}

/** lo stesso passaggio per chi non ha OPFS e salva in IndexedDB */
async function oldIdb(key: 'main.sqlite' | 'pack.sqlite') {
  const now = (await idbGet(`flex-${key}`)) as Uint8Array | undefined
  if (now) return now
  const before = (await idbGet(`${OLD_NAME}-${key}`)) as Uint8Array | undefined
  if (before) {
    await idbSet(`flex-${key}`, before)
    await idbDel(`${OLD_NAME}-${key}`)
  }
  return before
}

async function init() {
  sqlite3 = await sqlite3InitModule()
  const seedInfo: { version: string; bytes: number } = await fetch(BASE + 'db/seed.json', { cache: 'no-cache' }).then((r) => r.json())
  try {
    pool = await moveOldPool(await sqlite3.installOpfsSAHPoolVfs({ name: 'flex', initialCapacity: 12 }))
    mode = 'opfs'
  } catch (e) {
    console.warn('[db] OPFS non disponibile, uso la memoria', e)
  }

  if (pool) {
    const files = pool.getFileNames()
    let ref: Database | null = files.includes('/ref.sqlite') ? new pool.OpfsSAHPoolDb('/ref.sqlite') : null
    if (!ref || META(ref, 'seed_version') !== seedInfo.version) {
      ref?.close()
      await pool.importDb('/ref.sqlite', await fetchBytes(BASE + 'db/seed.sqlite'))
      ref = new pool.OpfsSAHPoolDb('/ref.sqlite')
    }
    dbs.ref = ref
    dbs.main = new pool.OpfsSAHPoolDb('/main.sqlite')
    if (files.includes('/pack.sqlite')) dbs.pack = new pool.OpfsSAHPoolDb('/pack.sqlite')
  } else {
    dbs.ref = memDbFrom(await fetchBytes(BASE + 'db/seed.sqlite'))
    const saved = await oldIdb('main.sqlite')
    dbs.main = saved ? memDbFrom(saved) : new sqlite3.oo1.DB()
    const pack = await oldIdb('pack.sqlite')
    if (pack) dbs.pack = memDbFrom(pack)
  }
  const main = dbs.main!
  main.exec('PRAGMA foreign_keys = ON;')
  main.exec(MAIN_SCHEMA)
  // colonne aggiunte dopo la 1.0: un database già esistente non le ha
  const addCol = (t: string, col: string, type: string) => {
    if (!main.selectObjects(`PRAGMA table_info(${t})`).some((c) => c.name === col)) main.exec(`ALTER TABLE ${t} ADD COLUMN ${col} ${type}`)
  }
  for (const t of ['workouts', 'workout_templates']) addCol(t, 'icon', 'TEXT')
  // 1.2: pasti multipli (slot), foto dell'allenamento, orario di completamento delle serie
  addCol('food_logs', 'slot', 'TEXT')
  addCol('workouts', 'photos', 'TEXT')
  addCol('workouts', 'photo_fx', 'TEXT')
  addCol('workout_sets', 'completed_at', 'INTEGER')
  // 1.5: lato di una serie eseguita con un arto alla volta
  addCol('workout_sets', 'side', 'TEXT')
  // 1.0: cardio e sport (disciplina, intensità, distanza e calorie in JSON)
  addCol('workouts', 'activity', 'TEXT')
  addCol('workouts', 'kcal', 'INTEGER')
  addCol('workout_templates', 'activity', 'TEXT')
  // 1.0: esercizi a tempo e a distanza (durata e km delle serie, obiettivi delle routine, tipo dei personali)
  addCol('workout_sets', 'duration_sec', 'INTEGER')
  addCol('workout_sets', 'distance_km', 'REAL')
  addCol('template_exercises', 'target_sec', 'INTEGER')
  addCol('template_exercises', 'target_km', 'REAL')
  addCol('exercises', 'measure', 'TEXT')
  for (const t of ['template_exercises', 'workout_exercises']) addCol(t, 'rest_sec', 'INTEGER')
  main.exec({ sql: 'INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)', bind: ['schema_version', String(SCHEMA_VERSION)] })
  return {
    mode,
    seedVersion: META(dbs.ref!, 'seed_version'),
    legacy: JSON.parse(META(dbs.ref!, 'legacy_exercise_ids') ?? '{}') as Record<string, string>,
    pack: dbs.pack ? { version: META(dbs.pack, 'pack_version'), products: count(dbs.pack, 'foods') } : null,
  }
}

const count = (db: Database, t: string) => Number(db.selectValue(`SELECT count(*) FROM ${t}`))

/** nel fallback in memoria il database utente va salvato a ogni modifica (con debounce) */
function persistSoon() {
  if (mode !== 'memory') return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    const bytes = sqlite3.capi.sqlite3_js_db_export(dbs.main!.pointer!)
    void idbSet('flex-main.sqlite', bytes)
  }, 400)
}

const need = (n: DbName) => {
  const db = dbs[n]
  if (!db) throw new Error(`database ${n} non aperto`)
  return db
}

// ------------------------------------------------------------------ ricerca ibrida locale
const FOOD_COLS = `f.id, f.barcode, f.name, f.brand, f.is_custom, f.source, f.serving_size_g, f.calories_100g, f.protein_100g,
  f.carbs_100g, f.fat_100g, f.fiber_100g, f.sugars_100g, f.sat_fat_100g, f.salt_100g, f.aliases, f.emoji, f.category,
  f.portions_json, f.image_url, f.nutriscore`

const BOOST: Record<string, number> = { user: 10, crea: 7, usda: 2, openfoodfacts: 0 }

function searchFoods(q: string, limit: number): SearchHit[] {
  const pq = prefixQuery(q)
  const tq = trigramQuery(q)
  if (!pq) return []
  const seen = new Map<string, SearchHit>()
  const order: DbName[] = ['main', 'ref', 'pack']
  for (const name of order) {
    const db = dbs[name]
    if (!db) continue
    const rows: FoodRow[] = []
    try {
      rows.push(
        ...(db.selectObjects(
          `SELECT ${FOOD_COLS} FROM foods_fts JOIN foods f ON f.rowid = foods_fts.rowid
           WHERE foods_fts MATCH ? ORDER BY bm25(foods_fts, 10.0, 6.0, 3.0) LIMIT 80`,
          [pq],
        ) as unknown as FoodRow[]),
      )
      // tolleranza ai refusi: trigrammi in OR, ordinati per numero di trigrammi in comune
      if (tq && rows.length < limit)
        rows.push(
          ...(db.selectObjects(
            `SELECT ${FOOD_COLS} FROM foods_tri JOIN foods f ON f.rowid = foods_tri.rowid
             WHERE foods_tri MATCH ? ORDER BY rank LIMIT 120`,
            [tq],
          ) as unknown as FoodRow[]),
        )
    } catch (e) {
      console.warn('[db] fts', name, e)
    }
    for (const r of rows) {
      if (seen.has(r.id)) continue
      // chi è già nel database utente (usato almeno una volta) sale in classifica
      const boost = (BOOST[r.source] ?? 0) + (name === 'main' ? 6 : 0)
      const score = rankScore(q, { name: r.name, aliases: r.aliases, brand: r.brand, boost })
      if (score >= 38) seen.set(r.id, { row: r, score, db: name })
    }
  }
  return [...seen.values()].sort((a, b) => b.score - a.score).slice(0, limit)
}

function findBarcode(code: string): FoodRow | null {
  for (const name of ['main', 'pack'] as DbName[]) {
    const db = dbs[name]
    if (!db) continue
    const r = db.selectObject(`SELECT ${FOOD_COLS} FROM foods f WHERE f.barcode = ? LIMIT 1`, [code]) as unknown as FoodRow | undefined
    if (r) return r
  }
  return null
}

// ------------------------------------------------------------------ pacchetto offline
interface PackInfo {
  id: string
  version: string
  sha256: string
  size: number
}

/**
 * Installa il pacchetto da uno stream già decompresso: su OPFS i blocchi vengono scritti
 * man mano (nessuna copia intera in memoria). Verifica dimensione, integrità SQLite e versione.
 */
async function installPack(stream: ReadableStream<Uint8Array>, info: PackInfo) {
  dbs.pack?.close()
  delete dbs.pack
  const reader = stream.getReader()
  let size = 0
  const next = async () => {
    const { value, done } = await reader.read()
    if (done) return undefined
    size += value.byteLength
    return value
  }
  const fail = async (msg: string) => {
    dbs.pack?.close()
    delete dbs.pack
    if (pool) pool.unlink('/pack.sqlite')
    else await idbSet('flex-pack.sqlite', undefined)
    throw new Error(msg)
  }
  if (pool) {
    await pool.importDb('/pack.sqlite', next)
    dbs.pack = new pool.OpfsSAHPoolDb('/pack.sqlite')
  } else {
    const parts: Uint8Array[] = []
    for (let c = await next(); c; c = await next()) parts.push(c)
    const bytes = new Uint8Array(size)
    let o = 0
    for (const p of parts) {
      bytes.set(p, o)
      o += p.byteLength
    }
    await idbSet('flex-pack.sqlite', bytes)
    dbs.pack = memDbFrom(bytes)
  }
  if (info.size && size !== info.size) await fail(`dimensione inattesa (${size} ≠ ${info.size})`)
  const check = dbs.pack!.selectValue('PRAGMA quick_check')
  if (check !== 'ok') await fail('database danneggiato: ' + String(check))
  if (META(dbs.pack!, 'pack_version') !== info.version) await fail('versione del pacchetto non corrispondente')
  const products = count(dbs.pack!, 'foods')
  need('main').exec({
    sql: `INSERT OR REPLACE INTO packs (id, version, file, products, bytes, sha256, installed_at) VALUES (?, ?, 'pack.sqlite', ?, ?, ?, ?)`,
    bind: [info.id, info.version, products, size, info.sha256, Date.now()],
  })
  persistSoon()
  return { products, size }
}

// ------------------------------------------------------------------ RPC
async function handle(m: Req): Promise<unknown> {
  switch (m.op) {
    case 'init':
      return init()
    case 'all':
      return need(m.db).selectObjects(m.sql, m.params as never)
    case 'run': {
      const db = need(m.db)
      db.exec({ sql: m.sql, bind: m.params as never })
      persistSoon()
      return db.changes()
    }
    case 'tx': {
      const db = need(m.db)
      db.transaction((t) => {
        for (const [sql, params] of m.stmts) t.exec({ sql, bind: params as never })
      })
      persistSoon()
      return true
    }
    case 'searchFoods':
      return searchFoods(m.q, m.limit)
    case 'barcode':
      return findBarcode(m.code)
    case 'installPack':
      return installPack(m.stream, m.info)
    case 'export':
      return sqlite3.capi.sqlite3_js_db_export(need('main').pointer!)
  }
}

self.onmessage = async (ev: MessageEvent<Req & { id: number }>) => {
  const { id } = ev.data
  try {
    const result = await handle(ev.data)
    self.postMessage({ id, ok: true, result })
  } catch (e) {
    self.postMessage({ id, ok: false, error: e instanceof Error ? e.message : String(e) })
  }
}
