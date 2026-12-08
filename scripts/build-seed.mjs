#!/usr/bin/env node
// Costruisce public/db/seed.sqlite: alimenti generici italiani + libreria esercizi.
// Deterministico, nessuna IA. Richiede Node ≥ 23 (node:sqlite con FTS5 + type stripping).
//
// uso: node scripts/build-seed.mjs --usda <cartella CSV SR Legacy> --ex <exercises.json hasaneyldrm> [--free <free-exercise-db.json>]
//   USDA FoodData Central SR Legacy (CC0): https://fdc.nal.usda.gov/download-datasets
//   hasaneyldrm/exercises-dataset (dati + testi MIT; le GIF © Gym visual NON vengono usate)
//   yuhonas/free-exercise-db (Unlicense, immagini a 2 fotogrammi)

import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { REF_SCHEMA, SCHEMA_VERSION, MAIN_SCHEMA } from '../src/db/schema.ts'
import { classify } from '../src/lib/cats.ts'
import { EQUIP, italianName, mapMuscles, titleCase } from './lib/exercises-it.mjs'
import { usdaDefaults } from './lib/usda-rules.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k)
  return i > 0 ? process.argv[i + 1] : d
}
const USDA_DIR = arg('usda')
const EX_JSON = arg('ex')
const FREE_JSON = arg('free')
const OUT = join(ROOT, 'public/db/seed.sqlite')
if (!USDA_DIR || !EX_JSON) {
  console.error('uso: node scripts/build-seed.mjs --usda <dir> --ex <exercises.json> [--free <free-exercise-db.json>]')
  process.exit(1)
}

const slug = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
const normName = (s) => slug(s).replace(/-/g, ' ')
const r1 = (x) => (x == null || !isFinite(x) ? null : Math.round(x * 10) / 10)
const parsePortions = (s) =>
  (s ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const i = x.lastIndexOf(':')
      return { label: x.slice(0, i).trim(), g: Number(x.slice(i + 1)) }
    })
    .filter((p) => p.label && p.g > 0)

// ------------------------------------------------------------------ CSV
function splitCsv(line) {
  const out = []
  let cur = ''
  let q = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (q) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"'
          i++
        } else q = false
      } else cur += ch
    } else if (ch === '"') q = true
    else if (ch === ',') {
      out.push(cur)
      cur = ''
    } else cur += ch
  }
  out.push(cur)
  return out
}
async function readCsv(file, onRow) {
  const rl = createInterface({ input: createReadStream(file), crlfDelay: Infinity })
  let head = null
  for await (const line of rl) {
    if (!line) continue
    const cols = splitCsv(line)
    if (!head) {
      head = cols
      continue
    }
    onRow(Object.fromEntries(head.map((h, i) => [h, cols[i]])))
  }
}

// ------------------------------------------------------------------ alimenti curati
function loadCurated() {
  const seen = new Set()
  const out = []
  for (const file of ['crea-it.txt', 'extra-it.txt', 'drinks-it.txt', 'eu-it.txt', 'base-it.txt']) {
    for (const f of parseCurated(readFileSync(join(ROOT, 'scripts/data', file), 'utf8'))) {
      const k = slug(f.name)
      if (seen.has(k)) continue
      seen.add(k)
      out.push(f)
    }
  }
  return out
}

function parseCurated(txt) {
  return txt
    .split('\n')
    .filter((l) => l.trim() && !l.startsWith('#'))
    .map((raw) => {
      const line = raw.replace(/^!/, '')
      const [names, emoji, cat, nut, por] = line.split(';')
      const [name, aliasStr = ''] = names.split('|')
      const [kcal, p, c, f, fib, sug, salt] = nut.split(',').map(Number)
      const portions = parsePortions(por)
      return {
        id: 'crea:' + slug(name),
        name: name.trim(),
        aliases: aliasStr
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean),
        emoji,
        category: cat,
        source: 'crea',
        kcal,
        p,
        c,
        f,
        fib,
        sug,
        sat: null,
        salt,
        portions,
        ref: null,
      }
    })
}

// ------------------------------------------------------------------ USDA SR Legacy
const N = { 1008: 'kcal', 1003: 'p', 1005: 'c', 1004: 'f', 1079: 'fib', 2000: 'sug', 1258: 'sat', 1093: 'na' }

async function loadUsda() {
  const lines = readFileSync(join(ROOT, 'scripts/data/usda-it.txt'), 'utf8').split('\n')
  const wanted = new Map()
  let section = ''
  for (const l of lines) {
    const sec = l.match(/^# --- (.+)/)
    if (sec) section = sec[1].trim()
    if (!/^\d/.test(l)) continue
    const parts = l.split('|')
    const [id, name, aliasStr = ''] = parts
    wanted.set(id.trim(), {
      name: name.trim(),
      aliases: aliasStr
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
      portions: parsePortions(parts.slice(3).filter(Boolean).join(',')),
      section,
    })
  }
  const desc = new Map()
  await readCsv(join(USDA_DIR, 'food.csv'), (r) => {
    if (wanted.has(r.fdc_id)) desc.set(r.fdc_id, r.description)
  })
  const nut = new Map()
  await readCsv(join(USDA_DIR, 'food_nutrient.csv'), (r) => {
    if (!wanted.has(r.fdc_id)) return
    const k = N[r.nutrient_id]
    if (!k) return
    const o = nut.get(r.fdc_id) ?? {}
    o[k] = Number(r.amount)
    nut.set(r.fdc_id, o)
  })
  const out = []
  const problems = []
  for (const [id, w] of wanted) {
    const en = desc.get(id)
    const n = nut.get(id)
    if (!en || !n || n.kcal == null) {
      problems.push(`${id} ${w.name}: ${!en ? 'fdc_id assente' : 'kcal assenti'}`)
      continue
    }
    // coerenza crudo/cotto tra nome italiano e descrizione USDA
    const itRaw = /\bcrud[aeio]\b/i.test(w.name)
    const itCooked = /\b(lessat|cott|arrost|al forno|alla griglia|brasat|fritt|stufat|al vapore|in camicia|sod[oi])/i.test(w.name)
    const enRaw = /\braw\b/i.test(en)
    const enCooked = /cooked|boiled|roasted|baked|braised|grilled|broiled|fried|steamed|stewed|poached|hard-boiled|scrambled|pan-browned|simmered|microwaved/i.test(en)
    if ((itRaw && enCooked && !enRaw) || (itCooked && enRaw && !enCooked)) problems.push(`${id} "${w.name}" ↔ "${en}"`)
    const fib = n.fib ?? 0
    const def = usdaDefaults(w.section, w.name)
    out.push({
      id: 'usda:' + id,
      name: w.name,
      aliases: w.aliases,
      emoji: def.emoji,
      category: def.category,
      source: 'usda',
      kcal: n.kcal,
      p: n.p ?? 0,
      // USDA: carboidrati "by difference" includono la fibra → convenzione UE (carboidrati disponibili)
      c: Math.max(0, (n.c ?? 0) - fib),
      f: n.f ?? 0,
      fib: n.fib ?? null,
      sug: n.sug ?? null,
      sat: n.sat ?? null,
      salt: n.na != null ? (n.na * 2.5) / 1000 : null,
      portions: w.portions.length ? w.portions : def.portions,
      ref: id,
      en,
    })
  }
  return { foods: out, problems, wanted: wanted.size }
}

// ------------------------------------------------------------------ esercizi
const FREE_SYN = [
  [/\bflyes?\b|\bflys\b/g, 'fly'],
  [/\bpushups?\b|\bpush ups?\b/g, 'push up'],
  [/\bpullups?\b|\bpull ups?\b/g, 'pull up'],
  [/\bchin ups?\b/g, 'chin up'],
  [/\bsit ups?\b/g, 'sit up'],
  [/\bbicep\b/g, 'biceps'],
  [/\btricep\b/g, 'triceps'],
  [/\blever\b|\bleverage\b/g, 'machine'],
  [/\bdumbbells\b/g, 'dumbbell'],
  [/\bcurls\b/g, 'curl'],
  [/\braises\b/g, 'raise'],
  [/\bextensions\b/g, 'extension'],
  [/\blunges\b/g, 'lunge'],
  [/\bcrunches\b/g, 'crunch'],
  [/\bdips\b/g, 'dip'],
  [/\bshrugs\b/g, 'shrug'],
  [/\brows\b/g, 'row'],
  [/\bsquats\b/g, 'squat'],
  [/\bmedium grip\b/g, ''],
  [/\bversion\b|\bv \d\b/g, ''],
  [/\bbody only\b|\bbodyweight\b/g, ''],
]
const STOP = new Set(['with', 'on', 'the', 'a', 'to', 'and', 'of', 'male', 'female', 'exercise'])
const toks = (s) => {
  let x = s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ')
  for (const [re, r] of FREE_SYN) x = x.replace(re, r)
  return new Set(x.split(/\s+/).filter((t) => t && !STOP.has(t)))
}
const CRITICAL = new Set(['incline', 'decline', 'one', 'single', 'close', 'wide', 'reverse', 'seated', 'standing', 'lying', 'front', 'side', 'rear', 'hammer', 'sumo', 'romanian', 'stiff', 'kneeling', 'alternate', 'alternating', 'jump'])
/** due nomi che differiscono per una variante chiave (inclinata vs piana…) non condividono le immagini */
const sameVariant = (a, b) => {
  for (const t of a) if (!b.has(t) && CRITICAL.has(t)) return false
  for (const t of b) if (!a.has(t) && CRITICAL.has(t)) return false
  return true
}
const jaccard = (a, b) => {
  let i = 0
  for (const t of a) if (b.has(t)) i++
  return i / (a.size + b.size - i || 1)
}

/** esercizi più comuni in palestra → in cima alla libreria */
const POPULAR = [
  'barbell bench press',
  'barbell full squat',
  'barbell deadlift',
  'dumbbell bench press',
  'barbell incline bench press',
  'dumbbell incline bench press',
  'cable pulldown',
  'cable seated row',
  'barbell bent over row',
  'pull-up',
  'chin-up',
  'push-up',
  'lever leg extension',
  'lever lying leg curl',
  'lever seated leg curl',
  'barbell romanian deadlift',
  'barbell front squat',
  'dumbbell goblet squat',
  'dumbbell lunge',
  'barbell lunge',
  'barbell glute bridge',
  'lever standing calf raise',
  'lever seated calf raise',
  'dumbbell lateral raise',
  'dumbbell seated shoulder press',
  'barbell seated overhead press',
  'barbell standing wide military press',
  'jump rope',
  'dumbbell arnold press',
  'cable rear delt row (with rope)',
  'dumbbell rear fly',
  'barbell shrug',
  'barbell upright row',
  'barbell curl',
  'dumbbell biceps curl',
  'dumbbell hammer curl',
  'barbell preacher curl',
  'ez barbell curl',
  'cable pushdown',
  'cable pushdown (with rope attachment)',
  'triceps dip',
  'barbell lying triceps extension skull crusher',
  'barbell close-grip bench press',
  'dumbbell fly',
  'cable cross-over variation',
  'lever seated fly',
  'lever chest press',
  'dumbbell one arm bent-over row',
  'hyperextension',
  'front plank with twist',
  'crunch floor',
  'hanging leg raise',
  'russian twist',
  'wheel rollerout',
  'mountain climber',
  'run',
  'walking on stepmill',
  'stationary bike walk',
  'kettlebell swing',
  'sled 45° leg press',
  'smith squat',
]

/** id della versione precedente (free-exercise-db) → nome inglese nel nuovo dataset, per migrare i dati salvati */
const LEGACY_NAMES = {
  'Barbell_Bench_Press_-_Medium_Grip': 'barbell bench press',
  'Barbell_Incline_Bench_Press_-_Medium_Grip': 'barbell incline bench press',
  Decline_Barbell_Bench_Press: 'barbell decline bench press',
  Dumbbell_Bench_Press: 'dumbbell bench press',
  Incline_Dumbbell_Press: 'dumbbell incline bench press',
  Dumbbell_Flyes: 'dumbbell fly',
  Incline_Dumbbell_Flyes: 'dumbbell incline fly',
  Cable_Crossover: 'cable cross-over variation',
  Butterfly: 'lever seated fly',
  Machine_Bench_Press: 'lever chest press',
  Pushups: 'push-up',
  Barbell_Squat: 'barbell full squat',
  Front_Squat_Clean_Grip: 'barbell front squat',
  Goblet_Squat: 'dumbbell goblet squat',
  Smith_Machine_Squat: 'smith squat',
  Leg_Press: 'sled 45° leg press',
  Leg_Extensions: 'lever leg extension',
  Lying_Leg_Curls: 'lever lying leg curl',
  Dumbbell_Lunges: 'dumbbell lunge',
  Barbell_Deadlift: 'barbell deadlift',
  Romanian_Deadlift: 'barbell romanian deadlift',
  Sumo_Deadlift: 'barbell sumo deadlift',
  Barbell_Hip_Thrust: 'barbell glute bridge',
  Standing_Calf_Raises: 'lever standing calf raise',
  Seated_Calf_Raise: 'lever seated calf raise',
  Pullups: 'pull-up',
  'Chin-Up': 'chin-up',
  'Wide-Grip_Lat_Pulldown': 'cable pulldown',
  Seated_Cable_Rows: 'cable seated row',
  Bent_Over_Barbell_Row: 'barbell bent over row',
  'One-Arm_Dumbbell_Row': 'dumbbell one arm bent-over row',
  Hyperextensions_Back_Extensions: 'hyperextension',
  Standing_Military_Press: 'barbell standing wide military press',
  Dumbbell_Shoulder_Press: 'dumbbell seated shoulder press',
  Arnold_Dumbbell_Press: 'dumbbell arnold press',
  Side_Lateral_Raise: 'dumbbell lateral raise',
  Reverse_Flyes: 'dumbbell rear fly',
  Face_Pull: 'cable rear delt row (with rope)',
  Upright_Barbell_Row: 'barbell upright row',
  Barbell_Shrug: 'barbell shrug',
  Barbell_Curl: 'barbell curl',
  Dumbbell_Bicep_Curl: 'dumbbell biceps curl',
  Hammer_Curls: 'dumbbell hammer curl',
  Preacher_Curl: 'barbell preacher curl',
  'EZ-Bar_Curl': 'ez barbell curl',
  Triceps_Pushdown: 'cable pushdown',
  'Dips_-_Triceps_Version': 'triceps dip',
  Lying_Triceps_Press: 'barbell lying triceps extension skull crusher',
  'Close-Grip_Barbell_Bench_Press': 'barbell close-grip bench press',
  Crunches: 'crunch floor',
  Cable_Crunch: 'cable kneeling crunch',
  Hanging_Leg_Raise: 'hanging leg raise',
  Russian_Twist: 'russian twist',
  Ab_Roller: 'wheel rollerout',
  Mountain_Climbers: 'mountain climber',
  Running_Treadmill: 'run',
  Bicycling_Stationary: 'stationary bike walk',
  Rope_Jumping: 'jump rope',
}

function loadExercises() {
  const raw = JSON.parse(readFileSync(EX_JSON, 'utf8'))
  const free = FREE_JSON && existsSync(FREE_JSON) ? JSON.parse(readFileSync(FREE_JSON, 'utf8')) : []
  const freeT = free.map((f) => ({ f, t: toks(f.name), eq: (f.equipment ?? '').toLowerCase() }))
  const popIdx = new Map(POPULAR.map((n, i) => [n, POPULAR.length - i]))
  const foundPop = new Set()
  let translated = 0
  let withImages = 0
  const rows = raw.map((e) => {
    const nameEn = e.name.replace(/в°/g, '°')
    const it = italianName(nameEn)
    if (it) translated++
    const [category, equipment] = EQUIP[e.equipment] ?? ['Altro', e.equipment]
    const { primary, secondary } = mapMuscles(e)
    // immagini pubblico dominio: miglior corrispondenza per nome
    const t = toks(nameEn)
    let best = null
    let bestS = 0
    for (const c of freeT) {
      if (!sameVariant(t, c.t)) continue
      let s = jaccard(t, c.t)
      if (s > 0 && c.eq && nameEn.toLowerCase().includes(c.eq.split(' ')[0])) s += 0.05
      if (s > bestS) {
        bestS = s
        best = c.f
      }
    }
    const img = best && bestS >= 0.74 ? best : null
    if (img) withImages++
    const key = nameEn.toLowerCase()
    if (popIdx.has(key)) foundPop.add(key)
    const steps = e.instruction_steps?.it?.length ? e.instruction_steps.it : e.instruction_steps?.en ?? []
    return {
      id: 'ex:' + e.id,
      name: it ?? titleCase(nameEn),
      name_en: titleCase(nameEn),
      category,
      equipment,
      primary_muscle: primary,
      secondary: secondary,
      instructions: steps.map((s) => s.trim()).filter(Boolean),
      images: img ? img.images : [],
      legacy_id: img ? img.id : null,
      popularity: popIdx.get(key) ?? 0,
      body_part: e.body_part,
    }
  })
  // mappa id free-exercise-db → nuovo id (per migrare i dati salvati con la versione precedente)
  const legacy = {}
  for (const c of freeT) {
    let best = null
    let bestS = 0
    for (const r of rows) {
      const s = jaccard(c.t, toks(r.name_en))
      if (s > bestS) {
        bestS = s
        best = r
      }
    }
    if (best && bestS >= 0.5) legacy[c.f.id] = best.id
  }
  const byEn = new Map(rows.map((r) => [r.name_en.toLowerCase(), r.id]))
  const missingLegacy = []
  for (const [old, en] of Object.entries(LEGACY_NAMES)) {
    const id = byEn.get(en)
    if (id) legacy[old] = id
    else missingLegacy.push(en)
  }
  if (missingLegacy.length) console.log('legacy non trovati:', missingLegacy.join(' | '))
  const missingPop = POPULAR.filter((n) => !foundPop.has(n))
  return { rows, translated, withImages, legacy, missingPop }
}

// ------------------------------------------------------------------ build
const t0 = Date.now()
const curated = loadCurated()
const usda = await loadUsda()
const ex = loadExercises()

// duplicati: il curato vince sull'USDA a parità di nome
const taken = new Set()
for (const f of curated) [f.name, ...f.aliases].forEach((n) => taken.add(normName(n)))
const usdaKept = usda.foods.filter((f) => !taken.has(normName(f.name)))
const foods = [...curated, ...usdaKept]

mkdirSync(dirname(OUT), { recursive: true })
if (existsSync(OUT)) rmSync(OUT)
const db = new DatabaseSync(OUT)
db.exec('PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF; PRAGMA page_size = 4096;')
db.exec(REF_SCHEMA)
db.exec('BEGIN')
const insFood = db.prepare(`INSERT INTO foods (id, barcode, name, brand, is_custom, source, serving_size_g,
  calories_100g, protein_100g, carbs_100g, fat_100g, fiber_100g, created_at,
  sugars_100g, sat_fat_100g, salt_100g, aliases, emoji, category, portions_json, source_ref)
  VALUES (?, NULL, ?, NULL, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
const now = Date.UTC(2026, 11, 5)
const ids = new Set()
for (const f of foods) {
  let id = f.id
  for (let k = 2; ids.has(id); k++) id = f.id + '-' + k
  ids.add(id)
  insFood.run(
    id,
    f.name,
    f.source,
    f.portions[0]?.g ?? null,
    Math.round(f.kcal),
    r1(f.p),
    r1(f.c),
    r1(f.f),
    r1(f.fib),
    now,
    r1(f.sug),
    r1(f.sat),
    f.salt == null ? null : Math.round(f.salt * 100) / 100,
    f.aliases.join(', '),
    '',
    classify(f.name),
    JSON.stringify(f.portions),
    f.ref,
  )
}
const insEx = db.prepare(`INSERT INTO exercises (id, name, category, equipment, primary_muscle, secondary_muscles_json,
  instructions_json, animation_url, name_en, body_part, images_json, legacy_id, popularity, is_custom, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, 0, ?)`)
for (const e of ex.rows)
  insEx.run(
    e.id,
    e.name,
    e.category,
    e.equipment,
    e.primary_muscle,
    JSON.stringify(e.secondary),
    JSON.stringify(e.instructions),
    e.name_en,
    e.body_part,
    JSON.stringify(e.images),
    e.legacy_id,
    e.popularity,
    now,
  )
const meta = db.prepare('INSERT INTO meta (k, v) VALUES (?, ?)')
meta.run('schema_version', String(SCHEMA_VERSION))
const seedVersion =
  new Date().toISOString().slice(0, 10) + '.' + createHash('sha1').update(JSON.stringify([foods, ex.rows])).digest('hex').slice(0, 10)
meta.run('seed_version', seedVersion)
meta.run('legacy_exercise_ids', JSON.stringify(ex.legacy))
meta.run(
  'sources',
  JSON.stringify({
    crea: 'Alimenti curati a mano su valori di riferimento CREA/BDA',
    usda: 'USDA FoodData Central SR Legacy (2018-04), CC0',
    exercises: 'hasaneyldrm/exercises-dataset (MIT, testi); immagini yuhonas/free-exercise-db (Unlicense)',
  }),
)
db.exec('COMMIT')
db.exec("INSERT INTO foods_fts(foods_fts) VALUES('optimize'); INSERT INTO foods_tri(foods_tri) VALUES('optimize'); INSERT INTO exercises_fts(exercises_fts) VALUES('optimize');")
db.exec('VACUUM')
db.close()

writeFileSync(join(ROOT, 'public/db/seed.json'), JSON.stringify({ version: seedVersion, bytes: statSync(OUT).size }) + '\n')

// schema SQL leggibile (documentazione, sempre allineato al codice)
writeFileSync(
  join(ROOT, 'db/schema.sqlite.sql'),
  `-- Generato da scripts/build-seed.mjs a partire da src/db/schema.ts — non modificare a mano.\n-- Database utente (main.sqlite) = tutte le tabelle; seed/pacchetto = foods + exercises + meta.\nPRAGMA foreign_keys = ON;\n` +
    MAIN_SCHEMA.replace(/^\n/, ''),
)

console.log(`alimenti: ${curated.length} curati + ${usdaKept.length} USDA (${usda.foods.length - usdaKept.length} doppioni scartati, ${usda.wanted} richiesti)`)
console.log(`esercizi: ${ex.rows.length} · nomi italiani ${ex.translated} · con immagini ${ex.withImages} · legacy ${Object.keys(ex.legacy).length}`)
if (ex.missingPop.length) console.log('popolari non trovati:', ex.missingPop.join(' | '))
if (usda.problems.length) console.log('USDA da verificare:\n  ' + usda.problems.join('\n  '))
console.log(`→ ${OUT} ${(statSync(OUT).size / 1048576).toFixed(2)} MB in ${Date.now() - t0} ms`)
