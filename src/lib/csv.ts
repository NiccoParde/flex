/**
 * CSV: esportazione (diario, allenamenti in colonne compatibili con Hevy, corpo) e importazione
 * tollerante da Hevy, Strong, Samsung Health (peso/composizione) e da diari alimentari generici (SnapCalorie incluso,
 * con associazione manuale delle colonne se le intestazioni non si riconoscono).
 * Tutto deterministico, nessuna rete.
 */
import { classify } from './cats'
import { dayKey, fromKey, uid } from './calc'
import { sportOf } from './sports'
import { normText } from './rank'
import type { BodyComp, BodyEntry, Exercise, Food, LogEntry, Meal, MeasureKey, SetType, WExercise, Workout, WSet } from './types'
import { MEASURES } from './types'

/* ───────────── parser / writer ───────────── */

export function parseCSV(text: string): string[][] {
  text = text.replace(/^﻿/, '')
  const first = text.split(/\r?\n/, 1)[0] ?? ''
  const count = (c: string) => first.split(c).length - 1
  const delim = count(';') > count(',') && count(';') >= count('\t') ? ';' : count('\t') > count(',') ? '\t' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cur = ''
  let q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cur += '"'
          i++
        } else q = false
      } else cur += ch
    } else if (ch === '"') q = true
    else if (ch === delim) {
      row.push(cur)
      cur = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cur)
      cur = ''
      if (row.some((c) => c !== '')) rows.push(row)
      row = []
    } else cur += ch
  }
  row.push(cur)
  if (row.some((c) => c !== '')) rows.push(row)
  return rows
}

const esc = (v: string | number | null | undefined) => {
  if (v == null) return ''
  const s = String(v)
  return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}
export const toCSV = (rows: (string | number | null | undefined)[][]) => rows.map((r) => r.map(esc).join(',')).join('\n') + '\n'

/* ───────────── date ───────────── */

const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MON_IT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']

/** "3" + "PM" → 15 */
const hour12 = (h: string | undefined, ap: string | undefined) => {
  const x = +(h ?? 0)
  return ap ? (x % 12) + (/p/i.test(ap) ? 12 : 0) : x
}

/**
 * ISO "YYYY-MM-DD[ T]HH:mm[:ss]", "YYYY/MM/DD", "D Mon YYYY, HH:mm", "Dec 9, 2026 3:05 PM",
 * "DD/MM/YYYY HH:mm" (o "MM/DD/YYYY" con `mdy`) → timestamp locale
 */
export function parseDate(s: string, mdy = false): number | null {
  s = s.trim()
  if (!s) return null
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s)
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)).getTime()
  m = /^(\d{4})[/.](\d{1,2})[/.](\d{1,2})(?:[ T,]+(\d{1,2}):(\d{2}))?/.exec(s)
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)).getTime()
  m = /^(\d{1,2})\s+([A-Za-zÀ-ú]{3})[a-z]*\.?\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2}))?/.exec(s)
  if (m) {
    const k = m[2].toLowerCase()
    let mo = MON.indexOf(k)
    if (mo < 0) mo = MON_IT.indexOf(k)
    if (mo >= 0) return new Date(+m[3], mo, +m[1], +(m[4] ?? 0), +(m[5] ?? 0)).getTime()
  }
  m = /^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?)?/.exec(s)
  if (m) {
    const mo = MON.indexOf(m[1].toLowerCase())
    if (mo >= 0) return new Date(+m[3], mo, +m[2], hour12(m[4], m[6]), +(m[5] ?? 0)).getTime()
  }
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ T,]+(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?)?/.exec(s)
  if (m) return new Date(+m[3], (mdy ? +m[1] : +m[2]) - 1, mdy ? +m[2] : +m[1], hour12(m[4], m[6]), +(m[5] ?? 0)).getTime()
  const t = Date.parse(s)
  return Number.isNaN(t) ? null : t
}

/** quando i giorni sono tutti ≤ 12 non si capisce se la data sia giorno/mese o mese/giorno */
function dateOrder(values: string[], forced?: boolean) {
  let first = 0
  let second = 0
  let slashed = 0
  for (const v of values) {
    const m = /^\s*(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}/.exec(v)
    if (!m) continue
    slashed++
    if (+m[1] > 12) first++
    if (+m[2] > 12) second++
  }
  const decided = first > 0 || second > 0
  return { mdy: decided ? second > 0 && first === 0 : (forced ?? false), ambiguous: slashed > 0 && !decided }
}

/** "HH:mm" o "h:mm AM" → millisecondi dalla mezzanotte */
const clockOf = (s: string): number | null => {
  const m = /(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?/.exec(s)
  return m ? (hour12(m[1], m[3]) * 60 + +m[2]) * 60_000 : null
}

const num = (s: string | undefined) => {
  if (s == null) return null
  const t = s.trim().replace(/\s/g, '').replace(',', '.')
  if (!t) return null
  const n = Number(t)
  if (Number.isFinite(n)) return n
  // "250 kcal", "12.5g"
  const m = /-?\d+(?:\.\d+)?/.exec(t)
  return m ? Number(m[0]) : null
}

/** grammi da "150", "150 g", "1 cup (240 g)"; se non ci sono, null */
function gramsOf(s: string | undefined): number | null {
  if (!s) return null
  const t = s.trim().replace(',', '.')
  const g = /(\d+(?:\.\d+)?)\s*(?:g|gr|grams?|grammi|ml)\b/i.exec(t)
  if (g) return Number(g[1]) || null
  if (/^\d+(?:\.\d+)?$/.test(t)) return Number(t) || null
  return null
}

/** "1h 5m", "65m", "01:05:00", "3900" (secondi) → millisecondi */
function parseDuration(s: string): number {
  s = s.trim()
  if (!s) return 0
  let m = /^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?\s*(?:(\d+)\s*s)?$/i.exec(s)
  if (m && (m[1] || m[2] || m[3])) return ((+(m[1] ?? 0) * 60 + +(m[2] ?? 0)) * 60 + +(m[3] ?? 0)) * 1000
  m = /^(\d+):(\d{2})(?::(\d{2}))?$/.exec(s)
  if (m) return m[3] != null ? ((+m[1] * 60 + +m[2]) * 60 + +m[3]) * 1000 : (+m[1] * 60 + +m[2]) * 1000
  const n = num(s)
  return n ? n * 1000 : 0
}

const pad = (n: number) => String(n).padStart(2, '0')
const hevyDate = (t: number) => {
  const d = new Date(t)
  return `${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/* ───────────── esportazione ───────────── */

const HEVY_TYPE: Record<SetType, string> = { n: 'normal', w: 'warmup', d: 'dropset', f: 'failure' }

export function workoutsToCSV(workouts: Workout[], byId: Record<string, Exercise | undefined>) {
  const rows: (string | number | null)[][] = [
    ['title', 'start_time', 'end_time', 'description', 'exercise_title', 'superset_id', 'exercise_notes', 'set_index', 'set_type', 'weight_kg', 'reps', 'distance_km', 'duration_seconds', 'rpe'],
  ]
  for (const w of workouts) {
    if (w.activity)
      rows.push([w.name, hevyDate(w.start), hevyDate(w.end ?? w.start), '', sportOf(w.activity.sport).name, '', '', 0, 'normal', '', '', w.activity.km ?? '', Math.round(((w.end ?? w.start) - w.start) / 1000), ''])
    for (const e of w.exercises) {
      const ex = byId[e.exId]
      const title = ex?.nameEn || ex?.name || e.exId
      e.sets
        .filter((s) => s.done)
        .forEach((s, i) => rows.push([w.name, hevyDate(w.start), hevyDate(w.end ?? w.start), '', title, '', e.note ?? '', i, HEVY_TYPE[s.type], s.kg, s.reps, s.km ?? '', s.sec ?? '', s.rpe ?? '']))
    }
  }
  return toCSV(rows)
}

export function diaryToCSV(log: LogEntry[]) {
  const rows: (string | number | null)[][] = [['date', 'meal', 'food', 'brand', 'grams', 'kcal', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g', 'sugar_g', 'salt_g']]
  const r = (v: number) => Math.round(v * 10) / 10
  for (const l of log) {
    const k = l.grams / 100
    const n = l.food.per100
    rows.push([l.date, l.meal, l.food.name, l.food.brand ?? '', r(l.grams), r(n.kcal * k), r(n.p * k), r(n.c * k), r(n.f * k), n.fib != null ? r(n.fib * k) : '', n.sug != null ? r(n.sug * k) : '', n.salt != null ? r(n.salt * k) : ''])
  }
  return toCSV(rows)
}

export function bodyToCSV(body: BodyEntry[]) {
  const rows: (string | number | null)[][] = [
    ['date', 'weight_kg', 'body_fat_pct', 'muscle_kg', 'water_pct', 'bone_kg', 'visceral', 'bmr_kcal', ...MEASURES.map((m) => m + '_cm')],
  ]
  for (const b of body) rows.push([b.date, b.weight ?? '', b.bf ?? '', b.comp?.muscle ?? '', b.comp?.water ?? '', b.comp?.bone ?? '', b.comp?.visceral ?? '', b.comp?.bmr ?? '', ...MEASURES.map((m) => b.m[m] ?? '')])
  return toCSV(rows)
}

/* ───────────── importazione ───────────── */

export type ImportKind = 'hevy' | 'strong' | 'samsung' | 'diario' | 'corpo'

export interface ImportResult {
  kind: ImportKind
  label: string
  workouts: Workout[]
  log: LogEntry[]
  body: BodyEntry[]
  /** esercizi creati perché non presenti nella libreria */
  newExercises: Exercise[]
  lines: string[]
  warnings: string[]
  /** le date si potrebbero leggere sia giorno/mese sia mese/giorno */
  ambiguousDates?: boolean
}

export interface ImportCtx {
  exercises: Exercise[]
  existing: { workouts: Workout[]; log: LogEntry[] }
  /** Strong esporta nell'unità dell'app: lb → kg */
  lbs?: boolean
  /** date come mese/giorno (USA), quando il file non lo lascia capire */
  mdy?: boolean
  /** nome del file, per riconoscere l'app di origine */
  fileName?: string
}

const norm = (h: string) => normText(h).replace(/\s+/g, '_')
const STOP = new Set(['the', 'with', 'and', 'on', 'a'])
const toks = (s: string) => normText(s).split(' ').filter((t) => t.length > 1 && !STOP.has(t))

/** Abbina il nome di un esercizio importato alla libreria (nome IT/EN) o ne crea uno personalizzato. */
function makeMatcher(list: Exercise[], created: Exercise[]) {
  const exact = new Map<string, Exercise>()
  // più esercizi con lo stesso nome (uno per attrezzo): vale il primo, cioè quello personale o il più comune
  for (const e of list)
    for (const k of [e.name, e.nameEn]) if (k && !exact.has(normText(k))) exact.set(normText(k), e)
  const hay = list.map((e) => ({ e, h: ' ' + normText(`${e.name} ${e.nameEn ?? ''}`) + ' ' }))
  const memo = new Map<string, Exercise>()
  return (name: string): Exercise => {
    const key = normText(name)
    const hit = memo.get(key)
    if (hit) return hit
    let r = exact.get(key)
    if (!r) {
      // "Bench Press (Barbell)" ↔ "Barbell Bench Press": tutti i token presenti, vince la voce più corta/popolare
      const t = toks(name)
      if (t.length) {
        let best: { e: Exercise; s: number } | null = null
        for (const { e, h } of hay) {
          if (!t.every((x) => h.includes(' ' + x))) continue
          const s = (e.popularity ?? 0) * 5 - h.length
          if (!best || s > best.s) best = { e, s }
        }
        r = best?.e
      }
    }
    if (!r) {
      r = {
        id: 'imp-' + uid(),
        name: name.trim(),
        nameEn: name.trim(),
        category: 'Altro',
        equipment: null,
        primaryMuscles: [],
        secondaryMuscles: [],
        instructions: [],
        images: [],
        custom: true,
      }
      created.push(r)
    }
    memo.set(key, r)
    return r
  }
}

const col = (head: string[], ...names: string[]) => {
  for (const n of names) {
    const i = head.indexOf(n)
    if (i >= 0) return i
  }
  return -1
}

const setType = (s: string): SetType => {
  const t = s.trim().toLowerCase()
  if (t === 'w' || t.startsWith('warm')) return 'w'
  if (t === 'd' || t.startsWith('drop')) return 'd'
  if (t === 'f' || t.startsWith('fail')) return 'f'
  return 'n'
}

const sameWorkout = (a: Workout, b: Workout) => Math.abs(a.start - b.start) < 90_000

function groupWorkouts(
  rows: { title: string; start: number; end: number; ex: string; note: string; kg: number | null; reps: number | null; sec: number | null; km: number | null; type: SetType; rpe: number | null }[],
  ctx: ImportCtx,
  created: Exercise[],
) {
  const match = makeMatcher(ctx.exercises, created)
  const byKey = new Map<string, Workout>()
  for (const r of rows) {
    const key = r.start + '|' + r.title
    let w = byKey.get(key)
    if (!w) {
      w = { id: uid(), name: r.title || 'Allenamento', start: r.start, end: r.end > r.start ? r.end : undefined, exercises: [] }
      byKey.set(key, w)
    }
    let e: WExercise | undefined = w.exercises[w.exercises.length - 1]
    if (!e || e.exId !== match(r.ex).id) {
      const found = w.exercises.find((x) => x.exId === match(r.ex).id)
      e = found ?? { id: uid(), exId: match(r.ex).id, sets: [], note: r.note || undefined }
      if (!found) w.exercises.push(e)
    }
    const s: WSet = { id: uid(), kg: r.kg, reps: r.reps, sec: r.sec || undefined, km: r.km || undefined, done: true, type: r.type, rpe: r.rpe }
    // un esercizio nuovo senza ripetizioni si misura a tempo o a distanza
    const made = created.find((x) => x.id === e.exId)
    if (made && !r.reps && (r.sec || r.km)) made.measure = r.km ? 'distance' : made.measure === 'distance' ? 'distance' : 'time'
    e.sets.push(s)
  }
  const all = [...byKey.values()].sort((a, b) => a.start - b.start)
  const fresh = all.filter((w) => !ctx.existing.workouts.some((x) => sameWorkout(x, w)))
  return { fresh, skipped: all.length - fresh.length }
}

function importWorkoutRows(head: string[], rows: string[][], kind: 'hevy' | 'strong', ctx: ImportCtx): ImportResult {
  const created: Exercise[] = []
  const get = (r: string[], i: number) => (i >= 0 ? (r[i] ?? '') : '')
  const k = kind === 'hevy'
    ? {
        title: col(head, 'title'),
        start: col(head, 'start_time'),
        end: col(head, 'end_time'),
        ex: col(head, 'exercise_title'),
        note: col(head, 'exercise_notes'),
        type: col(head, 'set_type'),
        kg: col(head, 'weight_kg', 'weight_lbs'),
        reps: col(head, 'reps'),
        rpe: col(head, 'rpe'),
        dur: -1,
        sec: col(head, 'duration_seconds'),
        km: col(head, 'distance_km', 'distance_miles'),
      }
    : {
        title: col(head, 'workout_name'),
        start: col(head, 'date'),
        end: -1,
        ex: col(head, 'exercise_name'),
        note: col(head, 'notes'),
        type: col(head, 'set_order'),
        kg: col(head, 'weight'),
        reps: col(head, 'reps'),
        rpe: col(head, 'rpe'),
        dur: col(head, 'duration'),
        sec: col(head, 'seconds'),
        km: col(head, 'distance'),
      }
  const lb = kind === 'hevy' ? head.includes('weight_lbs') && !head.includes('weight_kg') : !!ctx.lbs
  // Hevy dice l'unità nel nome della colonna; Strong usa quella dell'app (con le libbre, le miglia)
  const miles = kind === 'hevy' ? head.includes('distance_miles') && !head.includes('distance_km') : !!ctx.lbs
  const warnings: string[] = []
  const out: Parameters<typeof groupWorkouts>[0] = []
  let bad = 0
  for (const r of rows) {
    const start = parseDate(get(r, k.start))
    const ex = get(r, k.ex).trim()
    const typeRaw = get(r, k.type)
    if (kind === 'strong' && /rest/i.test(typeRaw)) continue
    if (start == null || !ex) {
      bad++
      continue
    }
    let end = k.end >= 0 ? (parseDate(get(r, k.end)) ?? 0) : 0
    if (k.dur >= 0) end = start + parseDuration(get(r, k.dur))
    const kgRaw = num(get(r, k.kg))
    out.push({
      title: get(r, k.title).trim(),
      start,
      end,
      ex,
      note: get(r, k.note).trim(),
      kg: kgRaw == null ? null : Math.round((lb ? kgRaw * 0.45359237 : kgRaw) * 100) / 100,
      reps: num(get(r, k.reps)) || null,
      sec: Math.round(num(get(r, k.sec)) ?? 0) || null,
      km: Math.round((num(get(r, k.km)) ?? 0) * (miles ? 1.609344 : 1) * 1000) / 1000 || null,
      type: kind === 'hevy' ? setType(typeRaw) : /^[wdf]$/i.test(typeRaw.trim()) ? setType(typeRaw) : 'n',
      rpe: num(get(r, k.rpe)),
    })
  }
  if (bad) warnings.push(`${bad} righe ignorate (data o esercizio mancante)`)
  const { fresh, skipped } = groupWorkouts(out, ctx, created)
  const sets = fresh.reduce((a, w) => a + w.exercises.reduce((b, e) => b + e.sets.length, 0), 0)
  const lines = [`${fresh.length} allenamenti · ${sets} serie`]
  if (created.length) lines.push(`${created.length} esercizi nuovi (aggiunti come personalizzati)`)
  if (skipped) lines.push(`${skipped} già presenti: saltati`)
  if (lb) lines.push('pesi convertiti da lb a kg')
  return { kind, label: kind === 'hevy' ? 'Hevy' : 'Strong', workouts: fresh, log: [], body: [], newExercises: created, lines, warnings }
}

/** Samsung Health: "com.samsung.health.weight.*.csv" (prima riga di metadati, poi intestazioni) */
function importSamsung(rows: string[][]): ImportResult {
  const hi = rows.findIndex((r) => r.some((c) => /start_time|create_time|update_time/.test(c)))
  const head = rows[hi].map((h) => h.toLowerCase().replace(/^.*\./, ''))
  const idx = (...n: string[]) => col(head, ...n)
  const iT = idx('start_time', 'create_time', 'update_time')
  const iW = idx('weight')
  const iBF = idx('body_fat')
  const iMu = idx('skeletal_muscle_mass', 'muscle_mass')
  const iWa = idx('total_body_water')
  const iBmr = idx('basal_metabolic_rate')
  const body: BodyEntry[] = []
  for (const r of rows.slice(hi + 1)) {
    const t = parseDate(r[iT] ?? '')
    if (t == null) continue
    const weight = num(r[iW]) ?? undefined
    const bf = iBF >= 0 ? (num(r[iBF]) ?? undefined) : undefined
    const comp: BodyComp = {}
    const mu = iMu >= 0 ? num(r[iMu]) : null
    if (mu) comp.muscle = mu
    const wa = iWa >= 0 ? num(r[iWa]) : null
    if (wa && weight) comp.water = Math.round((wa / weight) * 1000) / 10
    const bmr = iBmr >= 0 ? num(r[iBmr]) : null
    if (bmr) comp.bmr = Math.round(bmr)
    if (weight == null && bf == null && !Object.keys(comp).length) continue
    body.push({ id: uid(), date: dayKey(t), weight, bf: bf && bf > 1 ? bf : undefined, comp: Object.keys(comp).length ? comp : undefined, m: {} })
  }
  return {
    kind: 'samsung',
    label: 'Samsung Health',
    workouts: [],
    log: [],
    body,
    newExercises: [],
    lines: [`${body.length} misurazioni di peso e composizione`],
    warnings: body.length ? [] : ['Nessuna colonna riconosciuta: serve il file del peso o della composizione corporea'],
  }
}

const MEAL_AT: Record<Meal, number> = { colazione: 8, pranzo: 13, spuntino: 16, cena: 20 }
const mealOf = (s: string): Meal => {
  const t = normText(s)
  if (/(colaz|break|mattin)/.test(t)) return 'colazione'
  if (/(pranz|lunch)/.test(t)) return 'pranzo'
  if (/(cena|dinner|sera)/.test(t)) return 'cena'
  return 'spuntino'
}
/** pasto dall'ora in cui è stato registrato */
const mealByHour = (h: number): Meal => (h >= 4 && h < 11 ? 'colazione' : h >= 11 && h < 15 ? 'pranzo' : h >= 15 && h < 18 ? 'spuntino' : 'cena')

/* ───────────── diario alimentare: colonne ───────────── */

export type DiaryField = 'date' | 'time' | 'meal' | 'food' | 'brand' | 'grams' | 'kcal' | 'protein' | 'carbs' | 'fat' | 'fiber' | 'sugar' | 'salt'
/** posizione della colonna di ciascun dato */
export type DiaryMap = Partial<Record<DiaryField, number>>

/** i dati che si possono associare a mano; i primi tre sono indispensabili */
export const DIARY_FIELDS: { id: DiaryField; label: string; need?: true }[] = [
  { id: 'date', label: 'Data', need: true },
  { id: 'food', label: 'Alimento', need: true },
  { id: 'kcal', label: 'Calorie', need: true },
  { id: 'time', label: 'Ora' },
  { id: 'meal', label: 'Pasto' },
  { id: 'grams', label: 'Quantità' },
  { id: 'protein', label: 'Proteine' },
  { id: 'carbs', label: 'Carboidrati' },
  { id: 'fat', label: 'Grassi' },
  { id: 'brand', label: 'Marca' },
]

/** nomi di colonna usati dalle app di diario (intestazioni normalizzate: minuscole, senza accenti, "_") */
const DIARY_SYN: Record<DiaryField, string[]> = {
  date: ['date', 'data', 'day', 'giorno', 'timestamp', 'datetime', 'date_time', 'logged_at', 'logged_date', 'log_date', 'date_logged', 'created_at', 'created', 'consumed_at', 'eaten_at', 'meal_date', 'meal_time'],
  time: ['time', 'ora', 'orario', 'time_of_day', 'logged_time', 'meal_clock'],
  meal: ['meal', 'pasto', 'meal_type', 'mealtype', 'meal_category', 'meal_slot'],
  food: ['food', 'alimento', 'name', 'nome', 'food_name', 'item', 'item_name', 'food_item', 'meal_name', 'dish', 'dish_name', 'product', 'prodotto', 'title', 'description', 'descrizione'],
  brand: ['brand', 'marca'],
  grams: ['grams', 'grammi', 'g', 'quantity_g', 'serving_g', 'quantita_g', 'weight_g', 'serving_size_g', 'amount_g', 'portion_g', 'serving_weight_g', 'serving_weight', 'weight', 'quantity', 'quantita', 'amount', 'serving_size', 'portion', 'serving'],
  kcal: ['kcal', 'calories', 'calorie', 'energy_kcal', 'energia_kcal', 'energy', 'calories_kcal', 'total_calories', 'calories_total', 'cal', 'cals'],
  protein: ['protein_g', 'protein', 'proteine', 'proteine_g', 'proteins', 'protein_grams', 'total_protein', 'protein_total'],
  carbs: ['carbs_g', 'carbs', 'carboidrati', 'carboidrati_g', 'carbohydrates', 'carbohydrates_g', 'carbohydrate', 'total_carbs', 'total_carbohydrates', 'carbs_grams'],
  fat: ['fat_g', 'fat', 'grassi', 'grassi_g', 'fats', 'fats_g', 'total_fat', 'total_fat_g', 'fat_grams', 'lipidi'],
  fiber: ['fiber_g', 'fiber', 'fibre', 'fibre_g', 'dietary_fiber', 'fiber_grams'],
  sugar: ['sugar_g', 'sugar', 'zuccheri', 'zuccheri_g', 'sugars', 'total_sugars'],
  salt: ['salt_g', 'salt', 'sale', 'sale_g'],
}

/** colonne riconosciute dalle intestazioni (già normalizzate) */
export function guessDiary(head: string[]): DiaryMap {
  const map: DiaryMap = {}
  const used = new Set<number>()
  for (const f of Object.keys(DIARY_SYN) as DiaryField[]) {
    for (const name of DIARY_SYN[f]) {
      const i = head.indexOf(name)
      if (i >= 0 && !used.has(i)) {
        map[f] = i
        used.add(i)
        break
      }
    }
  }
  return map
}

export const diaryReady = (m: DiaryMap) => m.date != null && m.food != null && m.kcal != null

/** diario alimentare: data, alimento, kcal (totali della porzione) + pasto, ora, quantità e macro opzionali */
function importDiary(rows: string[][], map: DiaryMap, ctx: ImportCtx): ImportResult {
  const cell = (r: string[], f: DiaryField) => (map[f] != null ? (r[map[f]!] ?? '') : '')
  const { mdy, ambiguous } = dateOrder(rows.map((r) => cell(r, 'date')), ctx.mdy)
  const log: LogEntry[] = []
  let bad = 0
  for (const r of rows) {
    const day = parseDate(cell(r, 'date'), mdy)
    const name = cell(r, 'food').trim()
    const kcal = num(cell(r, 'kcal'))
    if (day == null || !name || kcal == null) {
      bad++
      continue
    }
    // l'ora può stare nella data stessa o in una colonna a parte
    let t = day
    let known = /\d{1,2}:\d{2}/.test(cell(r, 'date'))
    const clock = known ? null : clockOf(cell(r, 'time'))
    if (clock != null) {
      t = new Date(day).setHours(0, 0, 0, 0) + clock
      known = true
    }
    const date = dayKey(t)
    const written = cell(r, 'meal').trim()
    const meal = written ? mealOf(written) : known ? mealByHour(new Date(t).getHours()) : 'spuntino'
    const grams = gramsOf(cell(r, 'grams')) ?? 100
    const k = 100 / grams
    const per = (f: DiaryField) => {
      const v = num(cell(r, f))
      return v != null ? Math.round(v * k * 10) / 10 : undefined
    }
    const brand = cell(r, 'brand').trim()
    const food: Food = {
      id: 'imp-' + normText(name + brand).replace(/\s+/g, '-').slice(0, 40) + '-' + Math.round(kcal * k),
      name,
      brand: brand || undefined,
      cat: classify(name),
      per100: {
        kcal: Math.round(kcal * k * 10) / 10,
        p: per('protein') ?? 0,
        c: per('carbs') ?? 0,
        f: per('fat') ?? 0,
        fib: per('fiber'),
        sug: per('sugar'),
        salt: per('salt'),
      },
      portions: grams === 100 ? [] : [{ label: '1 porzione', g: grams }],
      source: 'custom',
    }
    const at = (known ? t : new Date(t).setHours(MEAL_AT[meal], 0, 0, 0)) + log.length
    log.push({ id: uid(), date, meal, food, grams, at })
  }
  const fresh = log.filter((l) => !ctx.existing.log.some((x) => x.date === l.date && x.meal === l.meal && x.food.name === l.food.name && Math.abs(x.grams - l.grams) < 0.5))
  const lines = [`${fresh.length} alimenti registrati`]
  if (fresh.length < log.length) lines.push(`${log.length - fresh.length} già presenti: saltati`)
  if (fresh.length) {
    const days = fresh.map((l) => l.date).sort()
    const f = (k: string) => fromKey(k).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' })
    lines.push(days[0] === days[days.length - 1] ? f(days[0]) : `${f(days[0])} – ${f(days[days.length - 1])}`)
  }
  const label = /snap\s*-?cal/i.test(ctx.fileName ?? '') ? 'SnapCalorie' : 'Diario alimentare'
  return { kind: 'diario', label, workouts: [], log: fresh, body: [], newExercises: [], lines, warnings: bad ? [`${bad} righe ignorate (data, nome o kcal mancanti)`] : [], ambiguousDates: ambiguous }
}

function importBody(head: string[], rows: string[][]): ImportResult {
  const iD = col(head, 'date', 'data')
  const iW = col(head, 'weight_kg', 'weight', 'peso', 'peso_kg')
  const iBF = col(head, 'body_fat_pct', 'body_fat', 'bf', 'grasso', 'massa_grassa')
  const iMu = col(head, 'muscle_kg', 'muscle', 'muscolo')
  const iWa = col(head, 'water_pct', 'water', 'acqua')
  const iBo = col(head, 'bone_kg', 'bone', 'ossa')
  const iV = col(head, 'visceral', 'viscerale')
  const iBmr = col(head, 'bmr_kcal', 'bmr')
  const mi = Object.fromEntries(MEASURES.map((m) => [m, col(head, m + '_cm', m)])) as Record<MeasureKey, number>
  const body: BodyEntry[] = []
  for (const r of rows) {
    const t = parseDate(r[iD] ?? '')
    if (t == null) continue
    const comp: BodyComp = {}
    const mu = num(r[iMu])
    if (mu) comp.muscle = mu
    const wa = num(r[iWa])
    if (wa) comp.water = wa
    const bo = num(r[iBo])
    if (bo) comp.bone = bo
    const v = num(r[iV])
    if (v) comp.visceral = v
    const b = num(r[iBmr])
    if (b) comp.bmr = b
    const m: BodyEntry['m'] = {}
    for (const k of MEASURES) {
      const x = mi[k] >= 0 ? num(r[mi[k]]) : null
      if (x) m[k] = x
    }
    const weight = num(r[iW]) ?? undefined
    const bf = num(r[iBF]) ?? undefined
    if (weight == null && bf == null && !Object.keys(comp).length && !Object.keys(m).length) continue
    body.push({ id: uid(), date: dayKey(t), weight, bf, comp: Object.keys(comp).length ? comp : undefined, m })
  }
  return { kind: 'corpo', label: 'Misure corpo', workouts: [], log: [], body, newExercises: [], lines: [`${body.length} misurazioni`], warnings: [] }
}

export interface ImportError {
  error: string
  /** intestazioni del file, per associare le colonne a mano */
  columns?: string[]
  /** colonne già riconosciute */
  guess?: DiaryMap
}

/** Riconosce il formato dalle intestazioni e restituisce l'anteprima di cosa verrebbe importato. */
export function parseImport(text: string, ctx: ImportCtx): ImportResult | ImportError {
  const rows = parseCSV(text)
  if (rows.length < 2) return { error: 'File vuoto o non valido' }
  if (/^com\.samsung/i.test(rows[0][0] ?? '') || rows.some((r, i) => i < 3 && r.some((c) => /^com\.samsung\.health/i.test(c)))) return importSamsung(rows)
  const head = rows[0].map(norm)
  const body = rows.slice(1)
  const has = (...n: string[]) => n.every((x) => head.includes(x))
  if (has('exercise_title', 'set_index')) return importWorkoutRows(head, body, 'hevy', ctx)
  if (has('workout_name', 'exercise_name')) return importWorkoutRows(head, body, 'strong', ctx)
  const map = guessDiary(head)
  if (diaryReady(map)) return importDiary(body, map, ctx)
  if (col(head, 'date', 'data') >= 0 && col(head, 'weight_kg', 'weight', 'peso', 'peso_kg') >= 0) return importBody(head, body)
  return {
    error: 'Formato non riconosciuto. Supportati: Hevy, Strong, Samsung Health (peso/composizione), diari alimentari (data, alimento, calorie) e misure corpo. Per un diario di un’altra app si possono associare le colonne a mano.',
    columns: rows[0].map((c, i) => c.trim() || `Colonna ${i + 1}`),
    guess: map,
  }
}

/** importa un diario con le colonne scelte dall'utente */
export function parseDiaryMapped(text: string, map: DiaryMap, ctx: ImportCtx): ImportResult | ImportError {
  const rows = parseCSV(text)
  if (rows.length < 2) return { error: 'File vuoto o non valido' }
  if (!diaryReady(map)) return { error: 'Servono almeno data, alimento e calorie' }
  return importDiary(rows.slice(1), map, ctx)
}
