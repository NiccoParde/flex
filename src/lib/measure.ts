/**
 * Come si misura ogni esercizio (ripetizioni, tempo o distanza) e quanto consuma in media.
 * I MET vengono dal 2024 Compendium of Physical Activities (pacompendium.com): accanto a ogni
 * valore c'è il codice della voce. Sono medie: il consumo reale dipende da chi si allena e da come.
 */
import type { Exercise, WSet } from './types'

/** ripetizioni (con peso) · tempo · peso e tempo · distanza e tempo */
export type Measure = 'reps' | 'time' | 'load' | 'distance'

/** quello che si può scegliere per un esercizio: «count» sono ripetizioni senza peso */
export type Track = Measure | 'count'

export const TRACKS: Track[] = ['reps', 'count', 'time', 'load', 'distance']
export const MEASURE_LABEL: Record<Track, string> = {
  reps: 'Peso e ripetizioni',
  count: 'Solo ripetizioni',
  time: 'Durata',
  load: 'Peso e durata',
  distance: 'Distanza e durata',
}

export interface Kind {
  cardio: boolean
  measure: Measure
  met: number
  /** ripetizioni senza peso: la colonna dei chili non serve */
  bare?: boolean
  /** velocità media in km/h: stima il tempo quando c'è solo la distanza */
  speed?: number
  /** per corsa e camminata il consumo si ricava dalla velocità (formule ACSM in piano) */
  gait?: 'run' | 'walk'
}

const cardio = (measure: Measure, met: number, speed?: number, gait?: Kind['gait']): Kind => ({ cardio: true, measure, met, speed, gait })

/** nomi che indicano un'attività cardio, nell'ordine in cui vanno provati: [serve, non deve, tipo] */
const CARDIO: [RegExp, RegExp | null, Kind][] = [
  [/burpee/, null, cardio('reps', 7.5)], // 02020
  [/jump(ing)? rope|rope (jump|skip)|salt(o|are)( con| della)?( la)? corda/, null, cardio('time', 11.8)], // 15551
  [/battl(e|ing) rope/, null, cardio('time', 7.5)], // 02020
  [/kick ?box|muay/, null, cardio('time', 7.3)], // 15457
  [/punching bag|heavy bag|sacco/, /sacco a pelo/, cardio('time', 5.8)], // 15110
  [/sparring/, null, cardio('time', 7.8)], // 15120
  [/\bbox(e|ing)?\b|pugil|shadow box/, /box (jump|squat|step)|on box|to box|step ?box|from box/, cardio('time', 9.3)], // 15125
  [/judo|karate|taekwondo|tae kwon|jiu ?jitsu|\bbjj\b/, /flip/, cardio('time', 10.3)], // 15430
  [/ellipt|ellittica|cross ?trainer/, null, cardio('distance', 5, 8)], // 02048
  [/ski ?erg/, null, cardio('distance', 6.8, 10)], // 02080
  [/hands? ?bike|arm ergomet|ergometro (a )?braccia/, null, cardio('distance', 4.3, 10)], // 02119
  [/vogatore|remoergometro|rowing machine|rowing ergomet|\brower\b/, null, cardio('distance', 5, 10)], // 02071
  [/step ?mill|stair ?(mill|master|climb)|salire le scale|\bscale\b/, null, cardio('time', 9.3)], // 02065
  [/\bbike\b|\bbici\b|bicicletta|ciclismo|cyclette|spinning|stationary cycl/, /air bike/, cardio('distance', 6.8, 20)], // 01200
  [/incline treadmill|treadmill incline|camminata in salita/, null, cardio('distance', 5.3, 5)], // 17034
  [/\bwalk(ing)?\b|camminata|passeggiata/, /lunge|affondi|farmer|monster|crab|\bbear\b|\borso\b/, cardio('distance', 3.8, 5, 'walk')], // 17190
  [/\brun(ning)?\b|\bcorsa\b|\bcorrere\b|\bjog(ging)?\b|treadmill|tapis/, /wheel|push to run|release|stride|lunge|affondi/, cardio('distance', 8.5, 8, 'run')], // 12030
  [/\bswim(ming)?\b|\bnuoto\b/, null, cardio('distance', 5.8, 2.5)], // 18240
  [/\bhiit\b|tabata|circuito/, null, cardio('time', 7.5)], // 02040
  [/wind sprints|quick feet|jumping jack|jack jump/, null, cardio('time', 7.5)], // 02020
]

/** cardio della libreria senza una voce propria: corpo libero intenso */
const OTHER_CARDIO = cardio('time', 7.5) // 02020

const STRETCH: Kind = { cardio: false, measure: 'time', met: 2.3 } // 02101
/** tenute: a corpo libero conta solo la durata, con un attrezzo o una zavorra anche il peso */
const HOLD: Kind = { cardio: false, measure: 'time', met: 2.8 } // 02024
const HOLD_LOADED: Kind = { cardio: false, measure: 'load', met: 2.8 } // 02024
const LOADED = ['Bilanciere', 'Manubri', 'Macchina', 'Cavi', 'Kettlebell', 'Elastici']
const CARRY: Kind = { cardio: false, measure: 'load', met: 6.5 } // 17019
const REPS: Kind = { cardio: false, measure: 'reps', met: 5 } // 02052

const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

type Input = Pick<Exercise, 'name' | 'nameEn' | 'category' | 'primaryMuscles' | 'custom' | 'measure'>

const byName = (text: string): Kind | undefined => CARDIO.find(([yes, no]) => yes.test(text) && !no?.test(text))?.[2]

function byShape(text: string, category: string): Kind {
  if (/\bstretch|\bpose\b|yoga|allungamento|sphinx|upward facing dog|one arm against wall|hug keens/.test(text) && !/stretch lunge/.test(text)) return STRETCH
  if (/farmer|\bcarry\b/.test(text)) return CARRY
  const hold =
    /plank|\bhold\b|wall sit|march sit|sedia al muro|isometri|\b[lv][- ]sit\b|(front|back) lever|planche|maltese|\bflag\b|handstand|dead hang|sospensione alla sbarra|side bridge v|balance board|tenuta/
  const moving = /push.?up|\breps\b|press|raise|\bfly\b|adduction|\bclean\b|\btap\b|wipers|\bcurl\b/
  if (hold.test(text) && !moving.test(text)) return LOADED.includes(category) || /weighted|zavorrat/.test(text) ? HOLD_LOADED : HOLD
  return REPS
}

/** tipo di un esercizio: dal muscolo, dal nome e, per quelli personali, dalla scelta fatta alla creazione */
export function kindFor(e: Input): Kind {
  const text = plain(`${e.name} ${e.nameEn ?? ''}`)
  const declared = e.primaryMuscles[0] === 'cardio' || e.category === 'Cardio'
  // chi ha scelto il tipo creando l'esercizio ha l'ultima parola; per gli altri contano anche i nomi
  const named = e.custom && e.measure ? undefined : byName(text)
  const base = named ?? (declared ? (byName(text) ?? OTHER_CARDIO) : byShape(text, e.category))
  if (e.measure === 'count') return { ...base, measure: 'reps', bare: true, gait: undefined }
  return e.measure && e.measure !== base.measure ? { ...base, measure: e.measure, gait: undefined } : base
}

/** gli esercizi cardio non si dividono per muscolo: il loro "muscolo" è Cardio */
export function classify(e: Exercise): Exercise {
  const k = kindFor(e)
  KINDS.set(e.id, k)
  return { ...e, measure: k.bare ? 'count' : k.measure, ...(k.cardio ? { primaryMuscles: ['cardio'], secondaryMuscles: [] } : {}) }
}

const KINDS = new Map<string, Kind>()
/** tipo di un esercizio già caricato dalla libreria */
export const kindOf = (exId: string): Kind => KINDS.get(exId) ?? REPS
export const trackOf = (exId: string): Track => {
  const k = kindOf(exId)
  return k.bare ? 'count' : k.measure
}

/** valori di una serie, o gli obiettivi di una routine */
type SetLike = Partial<Pick<WSet, 'sec' | 'km' | 'reps'>>

/** secondi di lavoro da conteggiare a parte (0 per le serie a ripetizioni di forza) */
export function setSeconds(k: Kind, s: SetLike): number {
  if (k.measure === 'reps') return k.cardio ? (s.reps ?? 0) * 4 : 0
  if (s.sec) return s.sec
  return s.km && k.speed ? Math.round((s.km / k.speed) * 3600) : 0
}

export function setMet(k: Kind, s: SetLike): number {
  const v = s.km && s.sec ? s.km / (s.sec / 3600) : 0
  if (k.gait === 'run' && v >= 5 && v <= 24) return (0.2 * ((v * 1000) / 60) + 3.5) / 3.5
  if (k.gait === 'walk' && v >= 2 && v <= 8) return (0.1 * ((v * 1000) / 60) + 3.5) / 3.5
  return k.met
}

/** calorie di una serie a tempo o a distanza */
export const setKcal = (k: Kind, s: SetLike, weightKg: number) => (setMet(k, s) * weightKg * setSeconds(k, s)) / 3600

/** obiettivi iniziali quando un esercizio entra in una routine */
export function defaultTarget(k: Kind): { sets: number; reps: number; sec?: number } {
  if (k.measure === 'distance') return { sets: 1, reps: 10, sec: 20 * 60 }
  if (k.measure === 'load') return { sets: 3, reps: 10, sec: 30 }
  // il cardio è una sola durata, non una successione di serie
  if (k.measure === 'time') return k.cardio ? { sets: 1, reps: 10, sec: 10 * 60 } : { sets: 3, reps: 10, sec: 30 }
  return { sets: 3, reps: 10 }
}

/** quante serie si preparano quando si aggiunge un esercizio a un allenamento */
export const startingSets = (k: Kind) => (k.cardio ? 1 : 3)

/** durata e calorie medie di una routine di esercizi: serie, tempi di lavoro e recuperi */
export function routineEstimate(list: { exId: string; sets: number; reps: number; sec?: number; km?: number; rest?: number }[], weightKg: number, restSec: number) {
  let timed = 0
  let other = 0
  let kcal = 0
  for (const e of list) {
    const k = kindOf(e.exId)
    const t = setSeconds(k, e) || (k.measure === 'reps' ? 0 : (defaultTarget(k).sec ?? 0))
    if (t) {
      timed += t * e.sets
      kcal += (setMet(k, e) * weightKg * t * e.sets) / 3600
    } else other += e.reps * 3 * e.sets
    other += (e.rest ?? restSec) * e.sets
  }
  return { minutes: Math.round((timed + other) / 60), kcal: Math.round(kcal + (REPS.met * weightKg * other) / 3600) }
}

/** "1:30", "25:00", "1:02:05" */
export function fmtSec(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = String(Math.round(sec % 60)).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/**
 * Tempo scritto sulla tastiera numerica: "1:30", "1.30" e "1,30" sono un minuto e mezzo;
 * un numero senza separatore vale nell'unità dell'esercizio (secondi per le tenute, minuti per la corsa).
 */
export function parseSec(text: string, unit: 'sec' | 'min'): number | null {
  const parts = text
    .trim()
    .split(/[:.,]/)
    .map((p) => (p === '' ? 0 : Number(p)))
  if (!text.trim() || parts.some((p) => !Number.isFinite(p) || p < 0) || parts.length > 3) return null
  const total = parts.length === 1 ? parts[0] * (unit === 'min' ? 60 : 1) : parts.reduce((a, p) => a * 60 + p, 0)
  return total > 0 ? Math.min(Math.round(total), 24 * 3600) : null
}

const num = (n: number) => n.toLocaleString('it-IT', { maximumFractionDigits: 2 })

/** una serie in breve: "80 × 8", "1:30", "20 kg · 0:45", "5 km · 25:00" */
export function setText(measure: Track, s: Partial<Pick<WSet, 'kg' | 'reps' | 'sec' | 'km'>>): string {
  if (measure === 'count') return s.reps == null ? '' : `${s.reps} rip.`
  if (measure === 'reps') return s.reps == null ? '' : `${num(s.kg ?? 0)} × ${s.reps}`
  // serie registrate a ripetizioni prima che l'esercizio passasse a tempo o distanza
  if (!s.sec && !s.km && s.reps) return s.kg ? `${num(s.kg)} kg × ${s.reps}` : `${s.reps} rip.`
  return [measure === 'load' && s.kg ? `${num(s.kg)} kg` : '', measure === 'distance' && s.km ? `${num(s.km)} km` : '', s.sec ? fmtSec(s.sec) : ''].filter(Boolean).join(' · ')
}
