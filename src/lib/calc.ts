import { e1rm as estimate1rm, isWorkSet, workoutVolume } from './training.ts'
import type { BodyEntry, LogEntry, Nutr, Profile, Targets, WExercise, Workout } from './types'

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

export const dayKey = (d: Date | number = new Date()) => {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
export const fromKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (k: string, n: number) => {
  const d = fromKey(k)
  d.setDate(d.getDate() + n)
  return dayKey(d)
}

const DAYS = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab']
const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']
export const fmtDay = (k: string) => {
  const t = dayKey()
  if (k === t) return 'Oggi'
  if (k === addDays(t, -1)) return 'Ieri'
  if (k === addDays(t, 1)) return 'Domani'
  const d = fromKey(k)
  const s = `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`
  return s[0].toUpperCase() + s.slice(1)
}
export const fmtShort = (k: string) => {
  const d = fromKey(k)
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`
}
/** «dal 5 dic», «dall’8 dic», «del 1° dic»: la preposizione segue il numero del giorno */
export const fmtFrom = (art: 'dal' | 'del', k: string) => {
  const day = fromKey(k).getDate()
  if (day === 8 || day === 11) return `${art}l’${fmtShort(k)}`
  return `${art} ${day === 1 ? fmtShort(k).replace(/^1 /, '1° ') : fmtShort(k)}`
}
export const dow = (k: string) => DAYS[fromKey(k).getDay()]

export const fmtDur = (ms: number) => {
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = s % 60
  if (h) return `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
  return `${m}:${String(ss).padStart(2, '0')}`
}
export const fmtMin = (ms: number) => {
  const m = Math.round(ms / 60000)
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`
}

/** durata attiva di un allenamento in corso: esclude le pause */
export const activeMs = (w: Workout, now = Date.now()) => Math.max(0, (w.pausedAt ?? now) - w.start - (w.pausedMs ?? 0))

export const r1 = (n: number) => Math.round(n * 10) / 10
export const fmtN = (n: number, d = 0) =>
  n.toLocaleString('it-IT', { maximumFractionDigits: d, minimumFractionDigits: 0 })

/* ---------- Nutrizione ---------- */

export const scaleN = (n: Nutr, g: number): Nutr => {
  const k = g / 100
  return {
    kcal: n.kcal * k,
    p: n.p * k,
    c: n.c * k,
    f: n.f * k,
    fib: (n.fib ?? 0) * k,
    sug: (n.sug ?? 0) * k,
    sat: (n.sat ?? 0) * k,
    salt: (n.salt ?? 0) * k,
  }
}

export const sumN = (list: Nutr[]): Required<Nutr> =>
  list.reduce<Required<Nutr>>(
    (a, n) => ({
      kcal: a.kcal + n.kcal,
      p: a.p + n.p,
      c: a.c + n.c,
      f: a.f + n.f,
      fib: a.fib + (n.fib ?? 0),
      sug: a.sug + (n.sug ?? 0),
      sat: a.sat + (n.sat ?? 0),
      salt: a.salt + (n.salt ?? 0),
    }),
    { kcal: 0, p: 0, c: 0, f: 0, fib: 0, sug: 0, sat: 0, salt: 0 },
  )

export const entryN = (e: LogEntry) => scaleN(e.food.per100, e.grams)
export const dayTotals = (log: LogEntry[], date: string) => sumN(log.filter((e) => e.date === date).map(entryN))

/** Distingue un dato assente da uno zero dichiarato anche dopo la somma. */
export const nutrientCount = (items: Pick<LogEntry, 'food'>[], key: keyof Nutr) =>
  items.filter(item => item.food.per100[key] != null).length


/* ---------- Metabolismo ---------- */

export const age = (p: Profile) => new Date().getFullYear() - p.birthYear

/** Metabolismo basale: Katch-McArdle se è nota la massa grassa, altrimenti Mifflin-St Jeor */
export const bmr = (p: Profile, weight = p.weight, bf?: number) =>
  bf != null && bf > 3 && bf < 60
    ? Math.round(370 + 21.6 * weight * (1 - bf / 100))
    : Math.round(10 * weight + 6.25 * p.height - 5 * age(p) + (p.sex === 'm' ? 5 : -161))

/** Livello di attività (PAL): generico oppure ricavato da passi, lavoro e allenamenti */
export const pal = (p: Profile) => {
  if (!p.precise) return p.activity
  const steps = Math.min(0.25, ((p.steps ?? 6000) / 1000) * 0.02)
  const job = p.job === 'attivo' ? 0.12 : p.job === 'in piedi' ? 0.05 : 0
  const train = Math.min(7, p.trainDays ?? 3) * 0.03
  return Math.round(Math.min(2, Math.max(1.2, 1.2 + steps + job + train)) * 1000) / 1000
}

export const tdee = (p: Profile, weight = p.weight, bf?: number) => Math.round(bmr(p, weight, bf) * pal(p))

/** ore di sonno che valgono il 100%: la media dichiarata, altrimenti 8 */
export const sleepGoalOf = (p: Profile) => (p.sleep ? Math.min(12, Math.max(3, Math.round(p.sleep * 2) / 2)) : 8)

const PROT_KG = { principiante: 1.6, intermedio: 1.8, avanzato: 2.0 } as const

export const saturatedLimit = (kcal: number) => Math.floor(kcal / 9) / 10

export function targetEstimate(p: Profile, weight = p.weight, bf?: number) {
  const mode = p.mode ?? 'standard'
  const maintenance = p.tdeeOverride ?? tdee(p, weight, bf)
  const delta = mode !== 'standard' || age(p) < 18 ? 0 : p.goal === 'cut' ? -p.rate * 1100 : p.goal === 'bulk' ? p.rate * 1100 : 0
  // Protezione del calcolo automatico, non una soglia clinica di sicurezza.
  const limited = delta < 0 && maintenance + delta < Math.max(1000, bmr(p, weight, bf))
  const kcal = Math.max(0, Math.round((maintenance + (limited ? 0 : delta)) / 10) * 10)
  const training = p.precise ? (p.trainDays ?? 3) > 0 : p.activity > 1.2
  const perKg = !training ? 0.83 : mode === 'viaggio' ? 1.6 : mode === 'infortunio' ? 2 :
    Math.min(2, (p.experience ? PROT_KG[p.experience] : 1.8) + (p.goal === 'cut' ? 0.3 : 0))
  const fG = Math.round((kcal * 0.27) / 9)
  // Riserva circa il 45% ai carboidrati anche se il valore proteico per kg è molto alto.
  const pG = Math.max(0, Math.min(Math.round(weight * perKg), Math.floor((kcal * 0.55 - fG * 9) / 4)))
  const cG = Math.max(0, Math.round((kcal - pG * 4 - fG * 9) / 4))
  return { maintenance, limited, kcal, perKg, pG, cG, fG }
}

export const suggestTargets = (p: Profile, weight = p.weight, bf?: number): Targets => {
  const { kcal, pG, cG, fG } = targetEstimate(p, weight, bf)
  return {
    kcal,
    p: pG,
    c: cG,
    f: fG,
    fib: Math.max(p.sex === 'm' ? 30 : 25, Math.round((kcal / 1000) * 14)),
    // Le etichette riportano gli zuccheri totali. Zero disattiva il limite personale.
    sug: 0,
    salt: 5,
    water: Math.round((weight * 35) / 250) * 250,
  }
}

export const ACTIVITY = [
  { v: 1.2, label: 'Sedentario', sub: 'Lavoro da scrivania' },
  { v: 1.375, label: 'Leggero', sub: '1–3 allenamenti' },
  { v: 1.55, label: 'Moderato', sub: '3–5 allenamenti' },
  { v: 1.725, label: 'Intenso', sub: '6–7 allenamenti' },
  { v: 1.9, label: 'Atleta', sub: 'Doppi allenamenti' },
]

/* ---------- Corpo ---------- */

export const bmi = (w: number, h: number) => w / (h / 100) ** 2

/** US Navy body fat */
export const navyBF = (sex: 'm' | 'f', h: number, neck?: number, waist?: number, hip?: number) => {
  if (!neck || !waist) return undefined
  if (sex === 'm') {
    if (waist - neck <= 0) return undefined
    return 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(h)) - 450
  }
  if (!hip || waist + hip - neck <= 0) return undefined
  return 495 / (1.29579 - 0.35004 * Math.log10(waist + hip - neck) + 0.221 * Math.log10(h)) - 450
}

export const ffmi = (w: number, h: number, bf: number) => {
  const lean = w * (1 - bf / 100)
  return lean / (h / 100) ** 2 + 6.1 * (1.8 - h / 100)
}

export const latestMeasure = (body: BodyEntry[], key: string, skip = 0) => {
  let s = skip
  for (let i = body.length - 1; i >= 0; i--) {
    const v = (body[i].m as Record<string, number | undefined>)[key]
    if (v != null) {
      if (s === 0) return v
      s--
    }
  }
  return undefined
}

/* ---------- Allenamento ---------- */

/** 1RM stimato (Epley + Brzycki, vedi training.ts); 0 se la serie non è stimabile */
export const e1rm = (kg: number, reps: number) => estimate1rm(kg, reps) ?? 0

export const wVolume = workoutVolume

export const wSets = (w: Workout) =>
  w.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done && s.type !== 'w').length, 0)

/** serie migliore per 1RM stimato (riscaldamento escluso) */
export const bestSet = (ex: WExercise) => {
  let best: { kg: number; reps: number; e: number } | null = null
  for (const s of ex.sets) {
    if (!isWorkSet(s) || s.kg == null || s.reps == null) continue
    const e = e1rm(s.kg, s.reps)
    if (!best || e > best.e) best = { kg: s.kg, reps: s.reps, e }
  }
  return best
}

/** primo giorno della settimana: 1 = lunedì (predefinito), 0 = domenica (impostazioni) */
let WEEK_START = 1
export const setWeekStartDay = (n: number) => {
  WEEK_START = n === 0 ? 0 : 1
}

export const fmtAgo = (ts: number) => {
  const days = Math.round((fromKey(dayKey()).getTime() - fromKey(dayKey(ts)).getTime()) / 86400000)
  if (days <= 0) return 'oggi'
  if (days === 1) return 'ieri'
  if (days < 14) return `${days} gg fa`
  if (days < 60) return `${Math.round(days / 7)} sett. fa`
  return `${Math.round(days / 30)} mesi fa`
}

export const weekStart = (k: string) => {
  const d = fromKey(k)
  const wd = (d.getDay() - WEEK_START + 7) % 7
  d.setDate(d.getDate() - wd)
  return dayKey(d)
}
