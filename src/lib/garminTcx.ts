import { importedWorkout } from './workoutImport.ts'
import type { WorkoutBatch } from './workoutImport.ts'

// Leggiamo solo i riepiloghi dei giri. Nessuna coordinata GPS entra nel diario.
export function readTcx(xml: string): WorkoutBatch {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('Dichiarazioni XML non supportate.')
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.documentElement?.localName !== 'TrainingCenterDatabase' || doc.getElementsByTagName('parsererror').length) {
    throw new Error('File TCX non valido. Esporta l’attività da Garmin Connect in formato TCX.')
  }
  const batch: WorkoutBatch = { workouts: [], sources: new Map(), invalid: 0, own: 0 }
  for (const activity of Array.from(doc.getElementsByTagNameNS('*', 'Activity'))) {
    const laps = Array.from(activity.getElementsByTagNameNS('*', 'Lap'))
    const start = Date.parse(laps[0]?.getAttribute('StartTime') ?? '')
    const sum = (field: string) => laps.reduce((total, lap) => {
      // I punti della traccia possono avere DistanceMeters cumulativi: conta solo il valore del giro.
      const raw = Array.from(lap.childNodes).find(node => node.nodeType === 1 && (node as Element).localName === field)?.textContent
      const n = Number(raw)
      if (field === 'TotalTimeSeconds' && !(n > 0)) return NaN
      return total + (Number.isFinite(n) && n > 0 ? n : 0)
    }, 0)
    const duration = sum('TotalTimeSeconds')
    if (!Number.isFinite(start) || !(duration > 0 && duration < 365 * 86400)) {
      batch.invalid++
      continue
    }
    const sport = activity.getAttribute('Sport')
    const w = importedWorkout({
      sourceId: 'garmin.tcx', sourceName: 'Garmin Connect', platformId: 'tcx-' + start,
      workoutType: sport === 'Running' ? 'running' : sport === 'Biking' ? 'cycling' : 'other',
      startDate: new Date(start).toISOString(), endDate: new Date(start + duration * 1000).toISOString(),
      duration, totalDistance: sum('DistanceMeters'), totalEnergyBurned: sum('Calories'),
    })
    if (w) batch.workouts.push(w)
    else batch.invalid++
  }
  if (!batch.workouts.length) throw new Error('Nessuna attività con data e durata valide nel file TCX.')
  batch.sources.set('Garmin Connect', batch.workouts.length)
  return batch
}
