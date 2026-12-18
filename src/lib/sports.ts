/**
 * Cardio e sport: attività registrate a durata, senza serie.
 * Le calorie sono una stima: MET (Compendium of Physical Activities) × peso × ore.
 * Per corsa e camminata con la distanza il MET si ricava dalla velocità (formule ACSM in piano).
 */
import type { WorkoutIconId } from '../ui/workout-icons'
import { dayKey } from './calc'
import { fmtSec, kindOf, setKcal, setSeconds } from './measure'
import { workoutVolume } from './training'
import type { Activity, RoutineActivity, Workout } from './types'

export const SPORT_GROUPS = ['Cardio', 'Arti marziali', 'Sport di squadra', 'Racchetta', 'All’aperto e acqua', 'Corpo e mente'] as const
export type SportGroup = (typeof SPORT_GROUPS)[number]

export const SPORT_GROUP_COLOR: Record<SportGroup, string> = {
  Cardio: '#ff5a5f',
  'Arti marziali': '#ffa53d',
  'Sport di squadra': '#2fd27a',
  Racchetta: '#d6c53a',
  'All’aperto e acqua': '#4f8cff',
  'Corpo e mente': '#8f7bff',
}

export interface Sport {
  id: string
  name: string
  group: SportGroup
  icon: WorkoutIconId
  /** MET: intensità leggera, media, intensa */
  met: [number, number, number]
  /** si può indicare la distanza */
  km?: boolean
}

const sport = (id: string, name: string, group: SportGroup, icon: WorkoutIconId, met: Sport['met'], km?: boolean): Sport => ({ id, name, group, icon, met, km })

export const SPORTS: Sport[] = [
  sport('corsa', 'Corsa', 'Cardio', 'run', [7, 9.8, 11.8], true),
  sport('camminata', 'Camminata', 'Cardio', 'leg', [2.8, 3.5, 4.8], true),
  sport('bici', 'Ciclismo', 'Cardio', 'bike', [4, 7.5, 10], true),
  sport('cyclette', 'Cyclette e spinning', 'Cardio', 'bike', [5.5, 7, 11], true),
  sport('nuoto', 'Nuoto', 'Cardio', 'swim', [5.8, 8, 10], true),
  sport('vogatore', 'Vogatore', 'Cardio', 'anchor', [4.8, 7, 8.5], true),
  sport('ellittica', 'Ellittica', 'Cardio', 'cardio', [4.6, 5.5, 7.5], true),
  sport('corda', 'Salto con la corda', 'Cardio', 'power', [8.8, 11.8, 12.3]),
  sport('scale', 'Scale', 'Cardio', 'trend', [4, 6.8, 9]),
  sport('hiit', 'HIIT e circuito', 'Cardio', 'hiit', [6, 8, 10]),

  sport('judo', 'Judo', 'Arti marziali', 'swords', [5.3, 10.3, 11.3]),
  sport('karate', 'Karate', 'Arti marziali', 'swords', [5.3, 10.3, 11.3]),
  sport('taekwondo', 'Taekwondo', 'Arti marziali', 'swords', [5.3, 10.3, 11.3]),
  sport('bjj', 'Jiu-jitsu brasiliano', 'Arti marziali', 'swords', [5.3, 10.3, 11.3]),
  sport('lotta', 'Lotta', 'Arti marziali', 'strength', [4.5, 6, 8]),
  sport('boxe', 'Pugilato', 'Arti marziali', 'strength', [5.5, 7.8, 12]),
  sport('kickboxing', 'Kickboxing e muay thai', 'Arti marziali', 'strength', [5.3, 10.3, 11.3]),
  sport('mma', 'Arti marziali miste', 'Arti marziali', 'strength', [5.3, 10.3, 12]),
  sport('scherma', 'Scherma', 'Arti marziali', 'swords', [4, 6, 8]),

  sport('calcio', 'Calcio', 'Sport di squadra', 'goal', [7, 8, 10]),
  sport('calcetto', 'Calcetto', 'Sport di squadra', 'goal', [7, 8, 10]),
  sport('basket', 'Pallacanestro', 'Sport di squadra', 'volley', [4.5, 6.5, 8]),
  sport('pallavolo', 'Pallavolo', 'Sport di squadra', 'volley', [3, 4, 6]),
  sport('rugby', 'Rugby', 'Sport di squadra', 'shield2', [6.3, 8.3, 10]),
  sport('pallamano', 'Pallamano', 'Sport di squadra', 'volley', [8, 10, 12]),
  sport('pallanuoto', 'Pallanuoto', 'Sport di squadra', 'waves', [7, 10, 12]),

  sport('tennis', 'Tennis', 'Racchetta', 'crosshair', [5, 7.3, 8]),
  sport('padel', 'Padel', 'Racchetta', 'crosshair', [4.5, 6, 8]),
  sport('badminton', 'Badminton', 'Racchetta', 'feather', [4.5, 5.5, 7]),
  sport('pingpong', 'Tennis da tavolo', 'Racchetta', 'crosshair', [3, 4, 5]),
  sport('squash', 'Squash', 'Racchetta', 'crosshair', [5, 7.3, 12]),

  sport('trekking', 'Trekking', 'All’aperto e acqua', 'trek', [5.3, 6.5, 7.8], true),
  sport('arrampicata', 'Arrampicata', 'All’aperto e acqua', 'mountain', [5.8, 7.5, 8]),
  sport('sci', 'Sci', 'All’aperto e acqua', 'snow', [4.3, 5.3, 8], true),
  sport('snowboard', 'Snowboard', 'All’aperto e acqua', 'snow', [4.3, 5.3, 8]),
  sport('pattinaggio', 'Pattinaggio', 'All’aperto e acqua', 'wind', [5.5, 7, 9], true),
  sport('kayak', 'Kayak e canoa', 'All’aperto e acqua', 'sail', [3.5, 5, 12.5], true),
  sport('surf', 'Surf', 'All’aperto e acqua', 'waves', [3, 3.5, 5]),
  sport('golf', 'Golf', 'All’aperto e acqua', 'flag', [3.5, 4.8, 5.3]),
  sport('equitazione', 'Equitazione', 'All’aperto e acqua', 'compass', [3.8, 5.5, 7.3]),

  sport('yoga', 'Yoga', 'Corpo e mente', 'flower', [2.5, 3, 4]),
  sport('pilates', 'Pilates', 'Corpo e mente', 'mobility', [2.8, 3, 3.8]),
  sport('stretching', 'Stretching', 'Corpo e mente', 'infinity', [2.3, 2.5, 2.8]),
  sport('danza', 'Danza', 'Corpo e mente', 'sparkles', [3, 5, 7.8]),
  sport('ginnastica', 'Ginnastica', 'Corpo e mente', 'full', [3.5, 3.8, 6]),
  sport('pesi', 'Allenamento con pesi', 'Corpo e mente', 'strength', [3.5, 5, 6]),
  sport('altro', 'Altro sport', 'Corpo e mente', 'medal', [3.5, 5.5, 8]),
]

const BY_ID = new Map(SPORTS.map((s) => [s.id, s]))
export const sportOf = (id: string) => BY_ID.get(id) ?? BY_ID.get('altro')!

export const EFFORT = ['Leggera', 'Media', 'Intensa'] as const

/** velocità media (km/h), se ci sono distanza e durata */
export const speedOf = (km: number | undefined, minutes: number) => (km && km > 0 && minutes > 0 ? km / (minutes / 60) : undefined)

function metOf(s: Sport, effort: Activity['effort'], v: number | undefined) {
  if (v != null && s.id === 'corsa' && v >= 5 && v <= 24) return (0.2 * ((v * 1000) / 60) + 3.5) / 3.5
  if (v != null && s.id === 'camminata' && v >= 2 && v <= 8) return (0.1 * ((v * 1000) / 60) + 3.5) / 3.5
  return s.met[effort]
}

export const activityKcal = (sportId: string, effort: Activity['effort'], minutes: number, weightKg: number, km?: number) =>
  Math.round(metOf(sportOf(sportId), effort, speedOf(km, minutes)) * weightKg * (minutes / 60))

/** "5:24 /km" per corsa, camminata e trekking; per il resto la velocità in km/h */
export function paceText(sportId: string, km: number | undefined, minutes: number): string | undefined {
  const v = speedOf(km, minutes)
  if (v == null) return undefined
  if (sportId === 'corsa' || sportId === 'camminata' || sportId === 'trekking') {
    const sec = Math.round(3600 / v)
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} /km`
  }
  if (sportId === 'nuoto') {
    const sec = Math.round(360 / v)
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} /100 m`
  }
  return `${v.toLocaleString('it-IT', { maximumFractionDigits: 1 })} km/h`
}

/** In Salute la durata attiva può escludere le soste. Manteniamo intatti gli orari originali. */
export const workoutDurationMs = (w: Workout) => w.activity?.origin?.seconds ? w.activity.origin.seconds * 1000 : (w.end ?? w.start) - w.start
export const minutesOf = (w: Workout) => Math.max(0, Math.round(workoutDurationMs(w) / 60000))

/** pesi: allenamento di forza generale, MET 5 */
export const strengthKcal = (minutes: number, weightKg: number) => Math.round(5 * weightKg * (minutes / 60))
/** serie completate a tempo o a distanza (e il cardio a ripetizioni): secondi, km e calorie medie */
export function timedWork(w: Workout, weightKg: number) {
  let sec = 0
  let kcal = 0
  let km = 0
  for (const e of w.exercises) {
    const k = kindOf(e.exId)
    for (const s of e.sets) {
      if (!s.done) continue
      const t = setSeconds(k, s)
      if (!t) continue
      sec += t
      kcal += setKcal(k, s, weightKg)
      km += k.measure === 'distance' ? (s.km ?? 0) : 0
    }
  }
  return { sec, kcal, km }
}

/** quello che riassume il lavoro fatto: il volume; senza pesi, la distanza o il tempo */
export function workText(w: Workout): string {
  const vol = workoutVolume(w)
  const t = timedWork(w, 0)
  if (vol > 0 || !t.sec) return `${Math.round(vol).toLocaleString('it-IT')} kg`
  return t.km > 0 ? fmtKm(t.km) : fmtSec(t.sec)
}

/**
 * Stima di Flex per una sessione: gli esercizi a tempo e a distanza contano per la loro durata
 * con il proprio consumo medio, il resto della seduta come allenamento con i pesi.
 */
export function estimatedKcal(w: Workout, weightKg: number) {
  if (w.activity) return w.activity.kcal
  const t = timedWork(w, weightKg)
  return Math.round(t.kcal) + strengthKcal(Math.max(0, minutesOf(w) - t.sec / 60), weightKg)
}
/** calorie di una sessione: quelle scritte a mano, altrimenti la stima */
export const workoutKcal = (w: Workout, weightKg: number) => w.kcal ?? estimatedKcal(w, weightKg)

/** calorie bruciate in un giorno: si aggiungono a quelle che si possono ancora mangiare */
export const burnedOn = (workouts: Workout[], date: string, weightKg: number) => workouts.reduce((a, w) => (dayKey(w.start) === date ? a + workoutKcal(w, weightKg) : a), 0)

export const fmtKm = (km: number) => `${km.toLocaleString('it-IT', { maximumFractionDigits: 2 })} km`

/** "45 min · 8 km" di una routine */
export const routineSummary = (a: RoutineActivity) => [`${a.minutes} min`, a.km ? fmtKm(a.km) : '', a.kcal != null ? `${a.kcal.toLocaleString('it-IT')} kcal` : ''].filter(Boolean).join(' · ')

/** riga breve sotto il nome: "45 min · 8,2 km · 520 kcal" */
export function activitySummary(w: Workout) {
  if (!w.activity) return ''
  const kcal = w.kcal ?? w.activity.kcal
  return [`${minutesOf(w)} min`, w.activity.km ? fmtKm(w.activity.km) : '',
    w.activity.origin && !kcal ? '' : `${kcal.toLocaleString('it-IT')} kcal`].filter(Boolean).join(' · ')
}
