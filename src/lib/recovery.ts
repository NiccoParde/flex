/**
 * Stima del recupero muscolare a breve termine, da volume e frequenza degli ultimi 7 giorni.
 * È un'indicazione, non una misura: ogni sessione lascia una fatica proporzionale alle serie
 * (primario 1, secondari 0,5) che si esaurisce in 24–96 ore.
 */
import type { Exercise, Workout } from './types'
import { isWorkSet } from './training'
import type { MuscleId } from './muscles'

export interface Recovery {
  muscle: MuscleId
  /** 0–100 */
  pct: number
  /** ore stimate per tornare almeno all'80% (0 = già recuperato) */
  hours: number
  sets: number
}

const H = 3_600_000
const WINDOW = 7 * 24 * H
/** serie in una sola sessione oltre le quali il muscolo è considerato del tutto affaticato */
const FULL = 8

export function recovery(workouts: Workout[], byId: Record<string, Exercise>, now = Date.now()): Recovery[] {
  const hits = new Map<MuscleId, { at: number; load: number }[]>()
  for (const w of workouts) {
    const at = w.end ?? w.start
    if (now - at > WINDOW || at > now) continue
    const load = new Map<MuscleId, number>()
    for (const e of w.exercises) {
      const ex = byId[e.exId]
      const n = e.sets.filter(isWorkSet).length
      if (!ex || !n) continue
      for (const m of ex.primaryMuscles) if (m !== 'cardio') load.set(m as MuscleId, (load.get(m as MuscleId) ?? 0) + n)
      for (const m of ex.secondaryMuscles) if (m !== 'cardio') load.set(m as MuscleId, (load.get(m as MuscleId) ?? 0) + n * 0.5)
    }
    for (const [m, l] of load) hits.set(m, [...(hits.get(m) ?? []), { at, load: l }])
  }

  return [...hits]
    .map(([muscle, list]) => {
      const fatigue = (t: number) =>
        Math.min(
          1,
          list.reduce((a, h) => {
            const need = Math.max(24, Math.min(96, 24 + 6 * h.load))
            return a + Math.min(1, h.load / FULL) * Math.max(0, 1 - (t - h.at) / H / need)
          }, 0),
        )
      let hours = 0
      while (hours < 96 && fatigue(now + hours * H) > 0.2) hours++
      return { muscle, pct: Math.round((1 - fatigue(now)) * 100), hours, sets: Math.round(list.reduce((a, h) => a + h.load, 0)) }
    })
    .sort((a, b) => a.pct - b.pct)
}
