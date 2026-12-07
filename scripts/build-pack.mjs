#!/usr/bin/env node
// Costruisce il "pacchetto offline" dei prodotti confezionati venduti in Italia (Open Food Facts, licenza ODbL)
// come database SQLite compresso (gzip) + manifest.json, scaricabile dall'app e importato su OPFS.
//
// Pacchetto completo (~150 MB compressi) dal dump ufficiale JSONL:
//   curl -LO https://static.openfoodfacts.org/data/openfoodfacts-products.jsonl.gz
//   node scripts/build-pack.mjs --jsonl openfoodfacts-products.jsonl.gz --out dist-packs --base-url https://cdn.example.com/packs/
// Pacchetto di prova (poche centinaia di prodotti via API di ricerca, per testare il flusso):
//   node scripts/build-pack.mjs --sample 300 --out public/packs
import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { createGunzip, gzipSync } from 'node:zlib'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { REF_SCHEMA, SCHEMA_VERSION } from '../src/db/schema.ts'
import { offToFood } from '../src/lib/off-map.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k)
  return i > 0 ? process.argv[i + 1] : d
}
const JSONL = arg('jsonl')
const SAMPLE = Number(arg('sample', 0))
const OUT = resolve(ROOT, arg('out', 'public/packs'))
// URL del file: relativo al manifest (stessa cartella) o assoluto (CDN)
const BASE_URL = arg('base-url', '')
const COUNTRY = arg('country', 'en:italy')
if (!JSONL && !SAMPLE) {
  console.error('uso: node scripts/build-pack.mjs (--jsonl <dump.jsonl[.gz]> | --sample <N>) [--out dir] [--base-url url]')
  process.exit(1)
}

async function* fromJsonl(file) {
  let input = createReadStream(file)
  if (file.endsWith('.gz')) input = input.pipe(createGunzip())
  const rl = createInterface({ input, crlfDelay: Infinity })
  for await (const line of rl) {
    if (!line) continue
    try {
      yield JSON.parse(line)
    } catch {
      /* riga corrotta: salta */
    }
  }
}

/** campione via API di ricerca (rispetta i limiti: 1 richiesta ogni 7 s) */
async function* fromApi(n) {
  const fields = 'code,product_name,product_name_it,generic_name_it,brands,nutriments,serving_size,serving_quantity,image_url,image_front_small_url,nutriscore_grade,categories_tags,countries_tags'
  const pages = Math.ceil(n / 100)
  for (let p = 1; p <= pages; p++) {
    const url =
      `https://world.openfoodfacts.org/api/v2/search?countries_tags_en=italy&page_size=100&page=${p}` +
      `&sort_by=unique_scans_n&fields=${fields}`
    let j = null
    for (let attempt = 0; attempt < 5 && !j; attempt++) {
      const r = await fetch(url, { headers: { 'User-Agent': 'Flex-pack-builder/0.1 (offline pack test)' } })
      if (r.ok) j = await r.json()
      else {
        console.log(`OFF ${r.status}, nuovo tentativo…`)
        await new Promise((res) => setTimeout(res, 4000 * (attempt + 1)))
      }
    }
    if (!j) throw new Error('Open Food Facts non disponibile')
    for (const prod of j.products ?? []) yield prod
    if (p < pages) await new Promise((res) => setTimeout(res, 7000))
  }
}

const t0 = Date.now()
mkdirSync(OUT, { recursive: true })
const version = new Date().toISOString().slice(0, 10).replace(/-/g, '')
const tmp = join(OUT, `.pack-${version}.sqlite`)
if (existsSync(tmp)) rmSync(tmp)
const db = new DatabaseSync(tmp)
db.exec('PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF; PRAGMA page_size = 4096;')
db.exec(REF_SCHEMA)
db.exec('BEGIN')
const ins = db.prepare(`INSERT OR IGNORE INTO foods (id, barcode, name, brand, is_custom, source, serving_size_g, calories_100g,
  protein_100g, carbs_100g, fat_100g, fiber_100g, created_at, sugars_100g, sat_fat_100g, salt_100g, aliases, emoji, category,
  portions_json, image_url, nutriscore, source_ref) VALUES (?, ?, ?, ?, 0, 'openfoodfacts', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, ?, ?, ?, ?)`)
let seen = 0
let kept = 0
const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10)
const src = JSONL ? fromJsonl(JSONL) : fromApi(SAMPLE)
const now = Date.now()
for await (const p of src) {
  seen++
  if (!(p.countries_tags ?? []).includes(COUNTRY)) continue
  const f = offToFood({ ...p, code: String(p.code ?? '') })
  if (!f || !/^\d{8,14}$/.test(f.barcode ?? '')) continue
  // valori palesemente errati (es. kcal > 900/100 g) esclusi
  if (f.per100.kcal > 900 || f.per100.p > 100 || f.per100.c > 100 || f.per100.f > 100) continue
  const r = ins.run(
    f.id,
    f.barcode,
    f.name,
    f.brand ?? null,
    f.portions[0]?.g ?? null,
    f.per100.kcal,
    r1(f.per100.p),
    r1(f.per100.c),
    r1(f.per100.f),
    r1(f.per100.fib),
    now,
    r1(f.per100.sug),
    r1(f.per100.sat),
    f.per100.salt == null ? null : Math.round(f.per100.salt * 100) / 100,
    f.cat,
    JSON.stringify(f.portions),
    f.image ?? null,
    f.nutriscore ?? null,
    f.barcode,
  )
  if (r.changes) kept++
  if (kept && kept % 50000 === 0) {
    db.exec('COMMIT; BEGIN')
    console.log(`… ${kept} prodotti (${seen} letti)`)
  }
}
const meta = db.prepare('INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)')
meta.run('schema_version', String(SCHEMA_VERSION))
meta.run('pack_version', version)
meta.run('pack_source', 'Open Food Facts — ODbL 1.0 — https://world.openfoodfacts.org')
db.exec('COMMIT')
db.exec("INSERT INTO foods_fts(foods_fts) VALUES('optimize'); INSERT INTO foods_tri(foods_tri) VALUES('optimize');")
db.exec('VACUUM')
db.close()

const raw = readFileSync(tmp)
const gz = gzipSync(raw, { level: 9 })
// SQLite compresso con gzip; estensione .pack (non .gz) perché il packaging Android decomprime
// gli asset .gz e molti server li inviano con Content-Encoding: gzip — il client riconosce il formato dai primi byte
const file = `it-off-${version}.pack`
writeFileSync(join(OUT, file), gz)
rmSync(tmp)
const manifest = {
  generated: new Date().toISOString(),
  packs: [
    {
      id: 'it-off',
      title: 'Prodotti italiani · Open Food Facts',
      version,
      url: BASE_URL + file,
      bytes: gz.length,
      size: raw.length,
      sha256: createHash('sha256').update(raw).digest('hex'),
      products: kept,
      license: 'ODbL 1.0 — © contributori Open Food Facts',
    },
  ],
}
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
console.log(`${kept} prodotti su ${seen} letti → ${file} ${(gz.length / 1048576).toFixed(2)} MB (${(raw.length / 1048576).toFixed(2)} MB non compresso) in ${((Date.now() - t0) / 1000).toFixed(1)} s`)
void statSync
