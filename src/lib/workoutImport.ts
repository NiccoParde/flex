import type { QueryWorkoutsOptions, QueryWorkoutsResult, Workout as Sample } from '@capgo/capacitor-health'
import type { Workout } from './types'

// Gli ID della disciplina devono coincidere con quelli del catalogo di Flex.
const sports: Record<string, [string, string]> = {
  running: ['corsa', 'Corsa'], walking: ['camminata', 'Camminata'], hiking: ['trekking', 'Trekking'],
  cycling: ['bici', 'Ciclismo'], bikingStationary: ['cyclette', 'Cyclette'],
  swimming: ['nuoto', 'Nuoto'], swimmingPool: ['nuoto', 'Nuoto in piscina'], swimmingOpenWater: ['nuoto', 'Nuoto in acque libere'],
  strengthTraining: ['pesi', 'Pesi'], traditionalStrengthTraining: ['pesi', 'Pesi'], weightlifting: ['pesi', 'Pesi'],
  functionalStrengthTraining: ['pesi', 'Allenamento funzionale'], highIntensityIntervalTraining: ['hiit', 'HIIT'],
  yoga: ['yoga', 'Yoga'], pilates: ['pilates', 'Pilates'], soccer: ['calcio', 'Calcio'],
  basketball: ['basket', 'Pallacanestro'], tennis: ['tennis', 'Tennis'], rowing: ['vogatore', 'Canottaggio'],
  elliptical: ['ellittica', 'Ellittica'], skiing: ['sci', 'Sci'], downhillSkiing: ['sci', 'Sci alpino'],
  crossCountrySkiing: ['sci', 'Sci di fondo'], snowboarding: ['snowboard', 'Snowboard'],
  stairClimbing: ['scale', 'Scale'], climbing: ['arrampicata', 'Arrampicata'], jumpRope: ['corda', 'Salto con la corda'],
  mixedCardio: ['altro', 'Cardio'], crossTraining: ['altro', 'Allenamento misto'],
}

export function garminSource(s: Pick<Sample, 'sourceId' | 'sourceName'>) {
  return /(^|\.)garmin(\.|$)/i.test(s.sourceId ?? '') || /\bgarmin(?:connect)?\b/i.test(s.sourceName ?? '') ||
    (!s.sourceId && s.sourceName?.trim().toLowerCase() === 'connect')
}

/** I vecchi record SQLite hanno conservato solo il prefisso e il nome della sorgente. */
export function isGarminWorkout(w: Workout) {
  return w.id.startsWith('garmin-') || (!w.activity?.origin && w.id.startsWith('health-') && / · (garmin(?: ?connect)?|connect)$/i.test(w.name))
}

export function importedWorkout(s: Sample): Workout | undefined {
  const start = Date.parse(s.startDate)
  const end = Date.parse(s.endDate)
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return
  const garmin = garminSource(s)
  const source = garmin ? 'Garmin Connect' : s.sourceName?.trim() || 'Salute'
  const [sport, name] = sports[s.workoutType] ?? ['altro', 'Attività']
  const key = s.platformId?.trim() || [s.sourceId || source, start, end, s.workoutType].join('-')
  const meters = s.totalDistance
  const energy = s.totalEnergyBurned
  const kcal = energy != null && Number.isFinite(energy) && energy > 0 ? Math.round(energy) : undefined
  return {
    id: `${garmin ? 'garmin' : 'health'}-${key}`,
    name: `${name} · ${source}`,
    start, end, exercises: [], kcal,
    activity: {
      sport, effort: 1, kcal: kcal ?? 0,
      km: meters != null && Number.isFinite(meters) && meters > 0 ? meters / 1000 : undefined,
      origin: { name: source, sourceId: s.sourceId, seconds: s.duration > 0 && s.duration <= (end - start) / 1000 + 1 ? s.duration : undefined },
    },
  }
}

export interface WorkoutBatch {
  workouts: Workout[]
  sources: Map<string, number>
  invalid: number
  own: number
}

/** HealthKit restituisce un cursore ISO per continuare dalla pagina più recente verso il passato. */
export async function readWorkoutPages(
  query: (options: QueryWorkoutsOptions) => Promise<QueryWorkoutsResult>,
  bundle: string, from: Date, until: Date,
): Promise<WorkoutBatch> {
  const batch: WorkoutBatch = { workouts: [], sources: new Map(), invalid: 0, own: 0 }
  const ids = new Set<string>()
  const opts = { startDate: from.toISOString(), endDate: until.toISOString(), limit: 250, ascending: false }
  let anchor: string | undefined
  do {
    const result = await query({ ...opts, anchor })
    for (const s of result.workouts) {
      if (s.sourceId === bundle || s.metadata?.HKSyncIdentifier?.startsWith('flex.workout.')) {
        batch.own++
        continue
      }
      const workout = importedWorkout(s)
      if (!workout) { batch.invalid++; continue }
      if (ids.has(workout.id)) continue
      ids.add(workout.id)
      const source = workout.activity!.origin!.name
      batch.sources.set(source, (batch.sources.get(source) ?? 0) + 1)
      batch.workouts.push(workout)
    }
    if (!result.anchor || !result.workouts.length || Date.parse(result.anchor) <= +from) break
    if (!(Date.parse(result.anchor) < Date.parse(anchor ?? opts.endDate))) {
      throw new Error('Lettura dello storico interrotta. Riprova con iPhone sbloccato.')
    }
    anchor = result.anchor
  } while (anchor)
  return batch
}

export const garminStart = (w: Workout) => Math.floor(w.start / 1000)

/** Confronta anche i vecchi ID health-UUID e il secondo di inizio tra TCX e Salute. */
export function planWorkouts(existing: Workout[], incoming: Workout[], hidden: number[] = []) {
  const ids = new Set<string>()
  const starts = new Set<number>()
  const removed = new Set(hidden)
  const key = (w: Workout) => w.id.replace(/^(health|garmin)-/, '').toLowerCase()
  function remember(w: Workout) {
    if (/^(health|garmin)-/.test(w.id)) ids.add(key(w))
    if (isGarminWorkout(w)) starts.add(garminStart(w))
  }
  existing.forEach(remember)
  const added: Workout[] = []
  let skipped = 0
  let duplicates = 0
  for (const w of incoming) {
    if (ids.has(key(w)) || (isGarminWorkout(w) && starts.has(garminStart(w)))) {
      duplicates++
    } else if (isGarminWorkout(w) && removed.has(garminStart(w))) {
      skipped++
    } else {
      remember(w)
      added.push(w)
    }
  }
  return { added, duplicates, skipped }
}
