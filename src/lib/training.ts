/**
 * Calcoli di allenamento (deterministici): 1RM stimato, volume, record personali.
 */
import type { SetType, Workout, WSet } from './types'

/** Epley: 1RM = peso × (1 + reps/30) */
export const epley = (kg: number, reps: number) => kg * (1 + reps / 30)

/** Brzycki: 1RM = peso × 36 / (37 − reps)  (definita per reps < 37) */
export const brzycki = (kg: number, reps: number) => (reps < 37 ? (kg * 36) / (37 - reps) : NaN)

/** limite oltre il quale una serie non è usata per stimare il massimale */
export const MAX_REPS_1RM = 20

/**
 * 1RM stimato di una serie.
 * - 1 rep → il peso stesso
 * - 2–10 rep → media di Epley e Brzycki (concordano entro ~3% in questa fascia)
 * - 11–20 rep → Epley (Brzycki diverge avvicinandosi a 37 rep)
 * - oltre 20 rep o dati mancanti → null
 */
export function e1rm(kg: number | null | undefined, reps: number | null | undefined): number | null {
  if (!kg || !reps || kg <= 0 || reps <= 0 || reps > MAX_REPS_1RM) return null
  if (reps === 1) return kg
  if (reps <= 10) return (epley(kg, reps) + brzycki(kg, reps)) / 2
  return epley(kg, reps)
}

/** una serie conta se completata: con le ripetizioni, oppure con un tempo o una distanza */
export const isValidSet = (s: WSet) => s.done && ((s.reps ?? 0) > 0 || (s.sec ?? 0) > 0 || (s.km ?? 0) > 0) && (s.kg ?? 0) >= 0

/** il riscaldamento conta nel volume ma non nei record né nella heatmap */
export const isWorkSet = (s: WSet) => isValidSet(s) && s.type !== 'w'

/** volume di una serie (kg × reps) */
export const setVolume = (s: WSet) => (isValidSet(s) ? (s.kg ?? 0) * (s.reps ?? 0) : 0)

/** volume totale di sessione Σ(peso × reps) sulle serie completate */
export const workoutVolume = (w: Workout) => w.exercises.reduce((a, e) => a + e.sets.reduce((b, s) => b + setVolume(s), 0), 0)

export interface Bests {
  maxWeight: number
  maxVolumeSet: number
  maxReps: number
  e1rm: number
}

export const emptyBests = (): Bests => ({ maxWeight: 0, maxVolumeSet: 0, maxReps: 0, e1rm: 0 })

/** migliori valori di un insieme di serie (solo serie di lavoro) */
export function bestsOf(sets: WSet[]): Bests {
  const b = emptyBests()
  for (const s of sets) {
    if (!isWorkSet(s)) continue
    const kg = s.kg ?? 0
    const reps = s.reps ?? 0
    b.maxWeight = Math.max(b.maxWeight, kg)
    b.maxVolumeSet = Math.max(b.maxVolumeSet, kg * reps)
    b.maxReps = Math.max(b.maxReps, reps)
    b.e1rm = Math.max(b.e1rm, e1rm(kg, reps) ?? 0)
  }
  return b
}

/** record storici per esercizio, esclusa eventualmente una sessione */
export function historyBests(workouts: Workout[], exId: string, excludeId?: string): Bests {
  const all: WSet[] = []
  for (const w of workouts) {
    if (w.id === excludeId) continue
    for (const e of w.exercises) if (e.exId === exId) all.push(...e.sets)
  }
  return bestsOf(all)
}

export type PRKind = 'weight' | 'e1rm' | 'volume' | 'reps'

export interface PREvent {
  exId: string
  kinds: PRKind[]
  prev: Bests
  now: Bests
}

export const PR_LABEL: Record<PRKind, string> = {
  weight: 'Peso massimo',
  e1rm: '1RM stimato',
  volume: 'Miglior serie',
  reps: 'Più ripetizioni',
}

/**
 * Rileva i nuovi record di una sessione rispetto allo storico.
 * Un esercizio mai eseguito prima non genera PR (il primo allenamento fissa la base).
 */
export function detectPRs(workout: Workout, history: Workout[]): PREvent[] {
  const out: PREvent[] = []
  const exIds = [...new Set(workout.exercises.map((e) => e.exId))]
  for (const exId of exIds) {
    const sets = workout.exercises.filter((e) => e.exId === exId).flatMap((e) => e.sets)
    const now = bestsOf(sets)
    if (!now.maxReps) continue
    const prev = historyBests(history, exId, workout.id)
    if (!prev.maxReps) continue
    const kinds: PRKind[] = []
    const eps = 1e-6
    if (now.maxWeight > prev.maxWeight + eps) kinds.push('weight')
    if (now.e1rm > prev.e1rm + 0.05) kinds.push('e1rm')
    if (now.maxVolumeSet > prev.maxVolumeSet + eps) kinds.push('volume')
    if (now.maxReps > prev.maxReps) kinds.push('reps')
    if (kinds.length) out.push({ exId, kinds, prev, now })
  }
  return out
}

export const SET_TYPE_DB: Record<SetType, 'normal' | 'warmup' | 'dropset' | 'failure'> = {
  n: 'normal',
  w: 'warmup',
  d: 'dropset',
  f: 'failure',
}
export const SET_TYPE_APP: Record<string, SetType> = { normal: 'n', warmup: 'w', dropset: 'd', failure: 'f' }

/** sigla, nome e colore dei tipi di serie */
export const SET_TYPE_UI = {
  n: { short: '', long: 'Normale', color: 'var(--color-white)' },
  w: { short: 'R', long: 'Riscaldamento', color: '#ffa53d' },
  d: { short: 'D', long: 'Drop set', color: '#4f8cff' },
  f: { short: 'C', long: 'A cedimento', color: '#ff5a5f' },
} as const
