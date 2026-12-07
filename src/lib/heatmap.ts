/**
 * Heatmap muscolare: aggrega le serie completate di un periodo e produce il JSON
 * da passare al componente SVG (fill per ID muscolare).
 *
 * Regole:
 *  - ogni serie di lavoro completata (riscaldamento escluso) vale +1.0 al muscolo primario
 *    e +0.5 a ciascun muscolo secondario
 *  - normalizzazione 0..1 sulla media settimanale: intensità = min(1, (serie / settimane) / 20)
 *    → per 7 giorni: 0 serie = grigio, poche = giallo, 5 = arancio, 10 = rosso, 15 = vinaccia, 20+ = viola
 *    → per 30/90 giorni la stessa scala resta confrontabile (serie medie a settimana)
 */
import { MUSCLES, type MuscleId } from './muscles'
import { isWorkSet } from './training'
import type { Exercise, Workout } from './types'

export type HeatPeriod = 7 | 30 | 90
export const SETS_FOR_MAX = 20

export interface MuscleHeat {
  sets: number
  intensity: number
  fill: string
}

export interface HeatmapJSON {
  period_days: HeatPeriod
  from: string
  to: string
  weeks: number
  muscles: Record<MuscleId, MuscleHeat>
}

/** grigio se il muscolo non è stato allenato, poi giallo → arancio → rosso → rosso vinaccia → viola */
export const HEAT_EMPTY = '#3a3a40'
const STOPS: [number, [number, number, number]][] = [
  [0, [0xff, 0xd6, 0x0a]],
  [0.25, [0xff, 0x8a, 0x14]],
  [0.5, [0xec, 0x2d, 0x2f]],
  [0.75, [0x93, 0x12, 0x3c]],
  [1, [0x8e, 0x35, 0xe0]],
]

export function heatColor(t: number): string {
  if (!(t > 0)) return HEAT_EMPTY
  const x = Math.min(1, t)
  let i = 0
  while (i < STOPS.length - 2 && x > STOPS[i + 1][0]) i++
  const [a, ca] = STOPS[i]
  const [b, cb] = STOPS[i + 1]
  const k = (x - a) / (b - a)
  const c = ca.map((v, j) => Math.round(v + (cb[j] - v) * k))
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('')
}

/** scala per le legende */
export const HEAT_GRADIENT = `linear-gradient(90deg, ${STOPS.map(([at]) => `${heatColor(Math.max(0.001, at))} ${at * 100}%`).join(', ')})`

const isMuscle = (m: string): m is MuscleId => (MUSCLES as string[]).includes(m)

const iso = (t: number) => new Date(t).toISOString()

/** conteggio pesato delle serie per muscolo */
export function muscleSets(workouts: Workout[], exById: Record<string, Exercise | undefined>, from: number, to: number) {
  const acc = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<MuscleId, number>
  for (const w of workouts) {
    if (w.start < from || w.start > to) continue
    for (const e of w.exercises) {
      const ex = exById[e.exId]
      if (!ex) continue
      const n = e.sets.filter(isWorkSet).length
      if (!n) continue
      const primary = ex.primaryMuscles[0]
      if (primary && isMuscle(primary)) acc[primary] += n
      for (const s of new Set(ex.secondaryMuscles)) if (s !== primary && isMuscle(s)) acc[s] += 0.5 * n
    }
  }
  return acc
}

export function muscleHeatmap(
  workouts: Workout[],
  exById: Record<string, Exercise | undefined>,
  days: HeatPeriod,
  now = Date.now(),
): HeatmapJSON {
  const from = now - days * 86_400_000
  const weeks = days / 7
  const sets = muscleSets(workouts, exById, from, now)
  const muscles = {} as Record<MuscleId, MuscleHeat>
  for (const m of MUSCLES) {
    const intensity = Math.min(1, sets[m] / weeks / SETS_FOR_MAX)
    muscles[m] = { sets: Math.round(sets[m] * 10) / 10, intensity: Math.round(intensity * 1000) / 1000, fill: heatColor(intensity) }
  }
  return { period_days: days, from: iso(from), to: iso(now), weeks: Math.round(weeks * 100) / 100, muscles }
}
