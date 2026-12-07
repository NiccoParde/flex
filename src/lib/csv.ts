/**
 * CSV: esportazione (diario, allenamenti in colonne compatibili con Hevy, corpo) e importazione
 * tollerante da Hevy, Strong, Samsung Health (peso/composizione) e da diari alimentari generici.
 * Tutto deterministico, nessuna rete.
 */
import { classify } from './cats'
import { dayKey, uid } from './calc'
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

/** ISO "YYYY-MM-DD[ T]HH:mm[:ss]", "D Mon YYYY, HH:mm", "DD/MM/YYYY HH:mm" → timestamp locale */
export function parseDate(s: string): number | null {
  s = s.trim()
  if (!s) return null
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s)
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)).getTime()
  m = /^(\d{1,2})\s+([A-Za-zÀ-ú]{3})[a-z]*\.?\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2}))?/.exec(s)
  if (m) {
    const k = m[2].toLowerCase()
    let mo = MON.indexOf(k)
    if (mo < 0) mo = MON_IT.indexOf(k)
    if (mo >= 0) return new Date(+m[3], mo, +m[1], +(m[4] ?? 0), +(m[5] ?? 0)).getTime()
  }
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ T,]+(\d{1,2}):(\d{2}))?/.exec(s)
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] ?? 0), +(m[5] ?? 0)).getTime()
  const t = Date.parse(s)
  return Number.isNaN(t) ? null : t
}

const num = (s: string | undefined) => {
  if (s == null) return null
  const t = s.trim().replace(/\s/g, '').replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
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
    for (const e of w.exercises) {
      const ex = byId[e.exId]
      const title = ex?.nameEn || ex?.name || e.exId
      e.sets
        .filter((s) => s.done)
        .forEach((s, i) => rows.push([w.name, hevyDate(w.start), hevyDate(w.end ?? w.start), '', title, '', e.note ?? '', i, HEVY_TYPE[s.type], s.kg, s.reps, '', '', s.rpe ?? '']))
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
}

export interface ImportCtx {
  exercises: Exercise[]
  existing: { workouts: Workout[]; log: LogEntry[] }
  /** Strong esporta nell'unità dell'app: lb → kg */
  lbs?: boolean
}

const norm = (h: string) => normText(h).replace(/\s+/g, '_')
const STOP = new Set(['the', 'with', 'and', 'on', 'a'])
const toks = (s: string) => normText(s).split(' ').filter((t) => t.length > 1 && !STOP.has(t))

/** Abbina il nome di un esercizio importato alla libreria (nome IT/EN) o ne crea uno personalizzato. */
function makeMatcher(list: Exercise[], created: Exercise[]) {
  const exact = new Map<string, Exercise>()
  for (const e of list) {
    exact.set(normText(e.name), e)
    if (e.nameEn) exact.set(normText(e.nameEn), e)
  }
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
  rows: { title: string; start: number; end: number; ex: string; note: string; kg: number | null; reps: number | null; type: SetType; rpe: number | null }[],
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
    const s: WSet = { id: uid(), kg: r.kg, reps: r.reps, done: true, type: r.type, rpe: r.rpe }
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
      }
  const lb = kind === 'hevy' ? head.includes('weight_lbs') && !head.includes('weight_kg') : !!ctx.lbs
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
      reps: num(get(r, k.reps)),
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

/** diario alimentare generico: data, alimento, kcal (totali della porzione) + macro opzionali */
function importDiary(head: string[], rows: string[][], ctx: ImportCtx): ImportResult {
  const iD = col(head, 'date', 'data', 'day', 'giorno')
  const iM = col(head, 'meal', 'pasto')
  const iF = col(head, 'food', 'alimento', 'name', 'nome', 'food_name', 'item')
  const iB = col(head, 'brand', 'marca')
  const iG = col(head, 'grams', 'grammi', 'g', 'quantity_g', 'serving_g', 'quantita_g', 'quantity', 'quantita', 'amount')
  const iK = col(head, 'kcal', 'calories', 'calorie', 'energy_kcal', 'energia_kcal', 'energy')
  const iP = col(head, 'protein_g', 'protein', 'proteine', 'proteine_g', 'proteins')
  const iC = col(head, 'carbs_g', 'carbs', 'carboidrati', 'carboidrati_g', 'carbohydrates')
  const iFa = col(head, 'fat_g', 'fat', 'grassi', 'grassi_g', 'fats')
  const iFi = col(head, 'fiber_g', 'fiber', 'fibre', 'fibre_g')
  const iS = col(head, 'sugar_g', 'sugar', 'zuccheri', 'zuccheri_g')
  const iSa = col(head, 'salt_g', 'salt', 'sale', 'sale_g')
  const log: LogEntry[] = []
  let bad = 0
  for (const r of rows) {
    const t = parseDate(r[iD] ?? '')
    const name = (r[iF] ?? '').trim()
    const kcal = num(r[iK])
    if (t == null || !name || kcal == null) {
      bad++
      continue
    }
    const date = dayKey(t)
    const meal = iM >= 0 ? mealOf(r[iM] ?? '') : 'spuntino'
    const grams = num(r[iG]) && num(r[iG])! > 0 ? num(r[iG])! : 100
    const k = 100 / grams
    const per = (i: number) => (i >= 0 && num(r[i]) != null ? Math.round(num(r[i])! * k * 10) / 10 : undefined)
    const brand = iB >= 0 ? (r[iB] ?? '').trim() : ''
    const food: Food = {
      id: 'imp-' + normText(name + brand).replace(/\s+/g, '-').slice(0, 40) + '-' + Math.round(kcal * k),
      name,
      brand: brand || undefined,
      cat: classify(name),
      per100: {
        kcal: Math.round(kcal * k * 10) / 10,
        p: per(iP) ?? 0,
        c: per(iC) ?? 0,
        f: per(iFa) ?? 0,
        fib: per(iFi),
        sug: per(iS),
        salt: per(iSa),
      },
      portions: grams === 100 ? [] : [{ label: '1 porzione', g: grams }],
      source: 'custom',
    }
    const at = new Date(t).setHours(MEAL_AT[meal], 0, 0, 0) + log.length
    log.push({ id: uid(), date, meal, food, grams, at })
  }
  const fresh = log.filter((l) => !ctx.existing.log.some((x) => x.date === l.date && x.meal === l.meal && x.food.name === l.food.name && Math.abs(x.grams - l.grams) < 0.5))
  const lines = [`${fresh.length} alimenti registrati`]
  if (fresh.length < log.length) lines.push(`${log.length - fresh.length} già presenti: saltati`)
  return { kind: 'diario', label: 'Diario alimentare', workouts: [], log: fresh, body: [], newExercises: [], lines, warnings: bad ? [`${bad} righe ignorate (data, nome o kcal mancanti)`] : [] }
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

/** Riconosce il formato dalle intestazioni e restituisce l'anteprima di cosa verrebbe importato. */
export function parseImport(text: string, ctx: ImportCtx): ImportResult | { error: string } {
  const rows = parseCSV(text)
  if (rows.length < 2) return { error: 'File vuoto o non valido' }
  if (/^com\.samsung/i.test(rows[0][0] ?? '') || rows.some((r, i) => i < 3 && r.some((c) => /^com\.samsung\.health/i.test(c)))) return importSamsung(rows)
  const head = rows[0].map(norm)
  const body = rows.slice(1)
  const has = (...n: string[]) => n.every((x) => head.includes(x))
  if (has('exercise_title', 'set_index')) return importWorkoutRows(head, body, 'hevy', ctx)
  if (has('workout_name', 'exercise_name')) return importWorkoutRows(head, body, 'strong', ctx)
  const diary = col(head, 'date', 'data', 'day', 'giorno') >= 0 && col(head, 'food', 'alimento', 'name', 'nome', 'food_name', 'item') >= 0 && col(head, 'kcal', 'calories', 'calorie', 'energy_kcal', 'energia_kcal', 'energy') >= 0
  if (diary) return importDiary(head, body, ctx)
  if (col(head, 'date', 'data') >= 0 && col(head, 'weight_kg', 'weight', 'peso', 'peso_kg') >= 0) return importBody(head, body)
  return { error: 'Formato non riconosciuto. Supportati: Hevy, Strong, Samsung Health (peso/composizione), diario alimentare (data, alimento, kcal) e misure corpo.' }
}
