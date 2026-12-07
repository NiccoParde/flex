/** Tendenze del peso, dispendio reale, avvisi e simmetria. Solo calcoli sui dati registrati. */
import { addDays, dayKey, dayTotals, e1rm, fromKey } from './calc'
import { isValidSet } from './training'
import { SIDE_MEASURES, type BodyEntry, type LogEntry, type Profile, type SideMeasure, type Workout } from './types'

const dayNo = (k: string) => Math.round(fromKey(k).getTime() / 86_400_000)

/** media delle pesate degli ultimi `days` giorni, calcolata in corrispondenza di ogni data */
export function movingAverage(points: { date: string; value: number }[], dates: string[], days: number): number[] {
  return dates.map((d) => {
    const from = addDays(d, -days + 1)
    const win = points.filter((p) => p.date >= from && p.date <= d)
    return win.length ? win.reduce((a, p) => a + p.value, 0) / win.length : NaN
  })
}

/** kg al giorno secondo la retta che approssima meglio le pesate; null se i dati non bastano */
function slope(weights: { date: string; weight: number }[]) {
  if (weights.length < 4) return null
  const x = weights.map((w) => dayNo(w.date))
  if (x[x.length - 1] - x[0] < 13) return null
  const mx = x.reduce((a, b) => a + b, 0) / x.length
  const my = weights.reduce((a, w) => a + w.weight, 0) / weights.length
  const num = x.reduce((a, v, i) => a + (v - mx) * (weights[i].weight - my), 0)
  const den = x.reduce((a, v) => a + (v - mx) ** 2, 0)
  return den ? num / den : null
}

const weighsSince = (body: BodyEntry[], from: string) => body.filter((b) => b.weight && b.date >= from).map((b) => ({ date: b.date, weight: b.weight! }))

export type Tdee =
  | { ok: true; tdee: number; avgKcal: number; kgWeek: number; days: number; weighs: number }
  | { ok: false; days: number; weighs: number }

export const TDEE_DAYS = 28
export const TDEE_MIN_DAYS = 14

/**
 * Dispendio reale = calorie medie ingerite − variazione di peso convertita in energia (7.700 kcal/kg).
 * Si usano gli ultimi 28 giorni; contano solo i giorni con un diario plausibilmente completo.
 */
export function adaptiveTdee(body: BodyEntry[], log: LogEntry[], today = dayKey()): Tdee {
  const from = addDays(today, -TDEE_DAYS)
  const kcal: number[] = []
  for (let i = 1; i <= TDEE_DAYS; i++) {
    const v = dayTotals(log, addDays(today, -i)).kcal
    if (v >= 800) kcal.push(v)
  }
  const weights = weighsSince(body, from)
  const s = slope(weights)
  if (kcal.length < TDEE_MIN_DAYS || s == null) return { ok: false, days: kcal.length, weighs: weights.length }
  const avgKcal = kcal.reduce((a, b) => a + b, 0) / kcal.length
  const tdee = Math.round((avgKcal - s * 7700) / 10) * 10
  if (tdee < 900 || tdee > 6000) return { ok: false, days: kcal.length, weighs: weights.length }
  return { ok: true, tdee, avgKcal: Math.round(avgKcal), kgWeek: s * 7, days: kcal.length, weighs: weights.length }
}

export interface WeightAlert {
  kind: 'stallo' | 'rapido'
  title: string
  text: string
}

/** avviso se il peso è fermo o cambia troppo in fretta rispetto all'obiettivo (ultime 3 settimane) */
export function weightAlert(body: BodyEntry[], p: Profile, today = dayKey()): WeightAlert | null {
  // in viaggio o durante un recupero le oscillazioni sono attese
  if (p.mode && p.mode !== 'standard') return null
  const weights = weighsSince(body, addDays(today, -21))
  const s = slope(weights)
  if (s == null) return null
  const week = s * 7
  const now = weights[weights.length - 1].weight
  const kg = (v: number) => `${Math.abs(v).toLocaleString('it-IT', { maximumFractionDigits: 2 })} kg a settimana`
  if (p.goal === 'cut') {
    if (week < -Math.max(now * 0.01, p.rate * 1.6))
      return { kind: 'rapido', title: 'Calo più rapido del previsto', text: `Il peso scende di circa ${kg(week)}. Un ritmo più graduale aiuta a conservare la massa muscolare: valuta di aumentare leggermente le calorie e di mantenere alte le proteine.` }
    if (week > -0.1)
      return { kind: 'stallo', title: 'Peso stabile da tre settimane', text: 'Prima di modificare gli obiettivi controlla che il diario sia completo, compresi condimenti e bevande. In alternativa riduci di circa 150 kcal al giorno o aumenta i passi.' }
  } else if (p.goal === 'bulk') {
    if (week > Math.max(0.5, p.rate * 2))
      return { kind: 'rapido', title: 'Aumento più rapido del previsto', text: `Il peso sale di circa ${kg(week)}: oltre questo ritmo aumenta soprattutto la massa grassa. Valuta di ridurre leggermente le calorie.` }
    if (week < 0.05) return { kind: 'stallo', title: 'Peso fermo da tre settimane', text: 'Per aumentare la massa serve un surplus: prova ad aggiungere circa 150 kcal al giorno.' }
  } else if (Math.abs(week) > 0.5) {
    return { kind: 'rapido', title: week < 0 ? 'Peso in calo rapido' : 'Peso in rapido aumento', text: `Variazione di circa ${kg(week)} con obiettivo di mantenimento: controlla che calorie e attività siano quelle previste.` }
  }
  return null
}

export interface SidePair {
  label: string
  sx: number
  dx: number
  unit: string
  /** differenza percentuale tra il lato più grande e il più piccolo */
  diff: number
}

const pair = (label: string, sx: number, dx: number, unit: string): SidePair => ({ label, sx, dx, unit, diff: (Math.abs(sx - dx) / Math.max(sx, dx)) * 100 })

const NAMES: Record<SideMeasure, string> = { braccio: 'Braccio', avambraccio: 'Avambraccio', coscia: 'Coscia', polpaccio: 'Polpaccio' }

/** confronto sinistra/destra: ultime circonferenze e carichi delle serie eseguite un lato alla volta (90 giorni) */
export function symmetry(body: BodyEntry[], workouts: Workout[], exName: (id: string) => string, now = Date.now()): SidePair[] {
  const out: SidePair[] = []
  for (const k of SIDE_MEASURES) {
    const last = (side: 'sx' | 'dx') => {
      for (let i = body.length - 1; i >= 0; i--) {
        const v = body[i].sides?.[`${k}_${side}`]
        if (v) return v
      }
      return 0
    }
    const sx = last('sx')
    const dx = last('dx')
    if (sx && dx) out.push(pair(NAMES[k], sx, dx, 'cm'))
  }
  const best = new Map<string, { sx: number; dx: number }>()
  for (const w of workouts) {
    if (now - w.start > 90 * 86_400_000) continue
    for (const e of w.exercises)
      for (const s of e.sets) {
        if (!s.side || !isValidSet(s)) continue
        const v = e1rm(s.kg ?? 0, s.reps ?? 0)
        if (!v) continue
        const b = best.get(e.exId) ?? { sx: 0, dx: 0 }
        b[s.side] = Math.max(b[s.side], v)
        best.set(e.exId, b)
      }
  }
  for (const [id, b] of best) if (b.sx && b.dx) out.push(pair(exName(id), b.sx, b.dx, 'kg'))
  return out
}
