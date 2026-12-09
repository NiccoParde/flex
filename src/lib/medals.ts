/**
 * Obiettivi (come le medaglie di Samsung Health): traguardi calcolati dai dati che hai già, senza server.
 * Struttura: categoria → sottocategoria → obiettivo (una riga). Ogni obiettivo ha fino a 8 livelli
 * (bronzo → diamante), uno per colore; un livello sbloccato resta tuo anche se poi i dati scendono.
 */
import {
  AlarmClock,
  ArrowLeftRight,
  Beef,
  CalendarCheck,
  Camera,
  ChefHat,
  CookingPot,
  FileText,
  Video,
  CalendarRange,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  GlassWater,
  Hourglass,
  LayoutGrid,
  Layers,
  MapPin,
  Moon,
  Mountain,
  Repeat,
  Ruler,
  Scale,
  Sunrise,
  Target,
  Timer,
  Trophy,
  Utensils,
  Weight,
  type LucideIcon,
} from 'lucide-react'
import { addDays, dayKey, dayTotals, fmtN, weekStart } from './calc'
import { burnedOn } from './sports'
import { bestsOf, type Bests } from './training'
import type { BodyEntry, LogEntry, Targets, Workout } from './types'

export type Tier = 'bronzo' | 'argento' | 'oro' | 'platino' | 'smeraldo' | 'rubino' | 'ametista' | 'diamante'
export const TIER_ORDER: Tier[] = ['bronzo', 'argento', 'oro', 'platino', 'smeraldo', 'rubino', 'ametista', 'diamante']
export const TIER_COLOR: Record<Tier, string> = {
  bronzo: '#d98a4e',
  argento: '#c9ced6',
  oro: '#ffd60a',
  platino: '#7dd3fc',
  smeraldo: '#2fd27a',
  rubino: '#ff5a5f',
  ametista: '#b57bff',
  diamante: '#eaf6ff',
}

export interface Medal {
  id: string
  /** chiave della riga (stesso obiettivo, livelli diversi) */
  series: string
  group: string
  sub: string
  /** nome della riga, es. "Allenamenti" */
  name: string
  title: string
  desc: string
  icon: LucideIcon
  tier: Tier
  /** livello (1 = bronzo) e numero di livelli della riga */
  level: number
  levels: number
  /** valore attuale e obiettivo (stessa unità) */
  value: number
  target: number
  unlocked: boolean
}

export interface MedalInput {
  workouts: Workout[]
  log: LogEntry[]
  water: Record<string, number>
  body: BodyEntry[]
  /** peso attuale, per le calorie degli allenamenti */
  weight: number
  targets: Targets
  steps: Record<string, number>
  stepGoal: number
  /** azioni contate (ricette, piatti composti, confronti, timer, riepiloghi) */
  counters?: Record<string, number>
  /** foto e video salvati per gli esercizi */
  clips?: number
}

/** record personali totali (stessi criteri del salvataggio): un esercizio mai fatto prima non conta */
export function countPRs(workouts: Workout[]) {
  const best = new Map<string, Bests>()
  let n = 0
  for (const w of [...workouts].sort((a, b) => a.start - b.start)) {
    const byEx = new Map<string, WorkoutSets>()
    for (const e of w.exercises) byEx.set(e.exId, [...(byEx.get(e.exId) ?? []), ...e.sets])
    for (const [exId, sets] of byEx) {
      const b = bestsOf(sets)
      if (!b.maxReps) continue
      const prev = best.get(exId)
      if (prev?.maxReps) {
        if (b.maxWeight > prev.maxWeight + 1e-6 || b.e1rm > prev.e1rm + 0.05 || b.maxVolumeSet > prev.maxVolumeSet + 1e-6 || b.maxReps > prev.maxReps) n++
        best.set(exId, {
          maxWeight: Math.max(prev.maxWeight, b.maxWeight),
          maxVolumeSet: Math.max(prev.maxVolumeSet, b.maxVolumeSet),
          maxReps: Math.max(prev.maxReps, b.maxReps),
          e1rm: Math.max(prev.e1rm, b.e1rm),
        })
      } else best.set(exId, b)
    }
  }
  return n
}
type WorkoutSets = Workout['exercises'][number]['sets']

/** serie più lunga di periodi consecutivi (settimane o giorni) che contengono almeno una data */
function bestRun(keys: string[], next: (k: string) => string) {
  const d = [...new Set(keys)].sort()
  let best = 0
  let run = 0
  let prev = ''
  for (const k of d) {
    run = prev && next(prev) === k ? run + 1 : 1
    best = Math.max(best, run)
    prev = k
  }
  return best
}
const weekRun = (days: string[]) => bestRun(days.map((k) => weekStart(k)), (k) => addDays(k, 7))
const dayRun = (days: string[]) => bestRun(days, (k) => addDays(k, 1))

interface Series {
  key: string
  group: string
  sub: string
  name: string
  icon: LucideIcon
  steps: number[]
  title: (n: number) => string
  desc: (n: number) => string
  value: number
}

const one = (n: number, s: string, p: string) => (n === 1 ? s : p.replace('{n}', String(n)))

export function computeMedals(d: MedalInput): Medal[] {
  const sessions = d.workouts.filter((w) => w.exercises.length || w.activity)
  const doneSets = sessions.flatMap((w) => w.exercises.flatMap((e) => e.sets.filter((s) => s.done)))
  const vol = doneSets.reduce((a, s) => a + (s.kg ?? 0) * (s.reps ?? 0), 0)
  const reps = doneSets.reduce((a, s) => a + (s.reps ?? 0), 0)
  const maxKg = Math.max(0, ...doneSets.map((s) => ((s.reps ?? 0) > 0 ? (s.kg ?? 0) : 0)))
  const mins = (w: Workout) => ((w.end ?? w.start) - w.start) / 60000
  const longest = Math.max(0, ...sessions.map(mins))
  const hours = sessions.reduce((a, w) => a + (w.activity ? 0 : mins(w)), 0) / 60
  const early = sessions.filter((w) => new Date(w.start).getHours() < 7).length
  const late = sessions.filter((w) => new Date(w.start).getHours() >= 21).length
  const exSet = new Set(sessions.flatMap((w) => w.exercises.map((e) => e.exId)))
  const days = [...new Set(d.log.map((e) => e.date))]
  const waterDays = Object.entries(d.water).filter(([, ml]) => ml >= d.targets.water * 0.95).length
  const waterL = Object.values(d.water).reduce((a, ml) => a + ml, 0) / 1000
  const proteinDays = days.filter((k) => dayTotals(d.log, k).p >= d.targets.p * 0.9).length
  const kcalDays = days.filter((k) => {
    const t = dayTotals(d.log, k).kcal
    return d.targets.kcal > 0 && t >= d.targets.kcal * 0.9 && t <= (d.targets.kcal + burnedOn(d.workouts, k, d.weight)) * 1.05
  }).length
  const weighDates = d.body.filter((b) => b.weight).map((b) => b.date)
  const measures = d.body.filter((b) => Object.keys(b.m).length > 0).length
  const stepValues = Object.values(d.steps)
  const stepMax = Math.max(0, ...stepValues)
  const stepTotal = stepValues.reduce((a, v) => a + v, 0)
  const goalDays = Object.keys(d.steps).filter((k) => d.steps[k] >= d.stepGoal)

  const series: Series[] = [
    // ── Allenamenti
    { key: 'sess', group: 'Allenamenti', sub: 'Costanza', name: 'Allenamenti', icon: Dumbbell, steps: [1, 10, 25, 50, 100, 250, 500, 1000], value: sessions.length, title: (n) => (n === 1 ? 'Primo allenamento' : `${n} allenamenti`), desc: (n) => `Completa ${n === 1 ? 'un allenamento' : n + ' allenamenti'}` },
    { key: 'wk', group: 'Allenamenti', sub: 'Costanza', name: 'Settimane consecutive', icon: Flame, steps: [2, 4, 8, 12, 26, 52, 78, 104], value: weekRun(sessions.map((w) => dayKey(w.start))), title: (n) => `${n} settimane consecutive`, desc: (n) => `Allenati almeno una volta a settimana per ${n} settimane` },
    { key: 'long', group: 'Allenamenti', sub: 'Durata', name: 'Sessione più lunga', icon: Timer, steps: [45, 60, 90, 120, 150, 180], value: Math.round(longest), title: (n) => `Sessione da ${n} min`, desc: (n) => `Una sola sessione di almeno ${n} minuti` },
    { key: 'time', group: 'Allenamenti', sub: 'Durata', name: 'Tempo in palestra', icon: Hourglass, steps: [5, 10, 25, 50, 100, 250, 500, 1000], value: Math.round(hours * 10) / 10, title: (n) => `${n} ore di allenamento`, desc: (n) => `Allenati per ${n} ore in totale` },
    { key: 'early', group: 'Allenamenti', sub: 'Orari', name: 'Mattiniero', icon: Sunrise, steps: [1, 10, 25, 50, 100, 250], value: early, title: (n) => one(n, 'Mattiniero', 'Mattiniero ×{n}'), desc: (n) => `${n === 1 ? 'Inizia un allenamento' : 'Inizia ' + n + ' allenamenti'} prima delle 7` },
    { key: 'late', group: 'Allenamenti', sub: 'Orari', name: 'Nottambulo', icon: Moon, steps: [1, 10, 25, 50, 100, 250], value: late, title: (n) => one(n, 'Nottambulo', 'Nottambulo ×{n}'), desc: (n) => `${n === 1 ? 'Inizia un allenamento' : 'Inizia ' + n + ' allenamenti'} dopo le 21` },
    { key: 'timer', group: 'Allenamenti', sub: 'Strumenti', name: 'Sessioni a intervalli', icon: AlarmClock, steps: [1, 10, 25, 50, 100, 250], value: d.counters?.timer ?? 0, title: (n) => (n === 1 ? 'Primo circuito' : `${n} circuiti`), desc: (n) => `Completa ${n === 1 ? 'un timer' : n + ' timer'} a intervalli, EMOM, AMRAP o a cronometro` },
    { key: 'clips', group: 'Allenamenti', sub: 'Strumenti', name: 'Riprese dell’esecuzione', icon: Video, steps: [1, 10, 25, 50, 100], value: d.clips ?? 0, title: (n) => (n === 1 ? 'Prima ripresa' : `${n} riprese`), desc: (n) => `Salva ${n === 1 ? 'una foto o un video' : n + ' foto o video'} di un esercizio` },
    // ── Forza
    { key: 'vol', group: 'Forza', sub: 'Carichi', name: 'Tonnellate sollevate', icon: Weight, steps: [10, 50, 100, 250, 500, 1000, 2500, 5000], value: Math.round(vol / 100) / 10, title: (n) => `${n} t sollevate`, desc: (n) => `Solleva ${n} tonnellate in totale (peso × ripetizioni)` },
    { key: 'maxkg', group: 'Forza', sub: 'Carichi', name: 'Carico massimo', icon: Mountain, steps: [40, 60, 80, 100, 120, 150, 180, 200], value: Math.round(maxKg), title: (n) => `Serie da ${n} kg`, desc: (n) => `Completa una serie con almeno ${n} kg` },
    { key: 'pr', group: 'Forza', sub: 'Carichi', name: 'Record personali', icon: Trophy, steps: [1, 5, 10, 25, 50, 100, 250, 500], value: countPRs(sessions), title: (n) => (n === 1 ? 'Primo record' : `${n} record`), desc: (n) => `Batti ${n === 1 ? 'un record personale' : n + ' record personali'}` },
    { key: 'sets', group: 'Forza', sub: 'Volume', name: 'Serie completate', icon: Layers, steps: [10, 50, 100, 250, 500, 1000, 2500, 5000], value: doneSets.length, title: (n) => `${n} serie`, desc: (n) => `Completa ${n} serie in totale` },
    { key: 'reps', group: 'Forza', sub: 'Volume', name: 'Ripetizioni', icon: Repeat, steps: [100, 500, 1000, 2500, 5000, 10000, 25000, 50000], value: reps, title: (n) => `${n} ripetizioni`, desc: (n) => `Esegui ${n} ripetizioni in totale` },
    { key: 'ex', group: 'Forza', sub: 'Varietà', name: 'Esercizi provati', icon: LayoutGrid, steps: [5, 20, 50, 100, 150, 200], value: exSet.size, title: (n) => `${n} esercizi provati`, desc: (n) => `Usa ${n} esercizi diversi` },
    // ── Passi
    { key: 'stepday', group: 'Passi', sub: 'In un giorno', name: 'Record giornaliero', icon: Footprints, steps: [5000, 8000, 10000, 12000, 15000, 20000, 25000, 30000], value: stepMax, title: (n) => `${fmtN(n)} passi in un giorno`, desc: (n) => `Compi ${fmtN(n)} passi in un solo giorno` },
    { key: 'steptot', group: 'Passi', sub: 'In totale', name: 'Passi totali', icon: MapPin, steps: [50000, 100000, 250000, 500000, 1000000, 2000000, 5000000, 10000000], value: stepTotal, title: (n) => `${fmtN(n)} passi`, desc: (n) => `Compi ${fmtN(n)} passi in totale` },
    { key: 'stepgoal', group: 'Passi', sub: 'Costanza', name: 'Giorni a obiettivo', icon: Target, steps: [1, 7, 14, 30, 60, 100, 200, 365], value: goalDays.length, title: (n) => one(n, 'Obiettivo passi', 'Passi ×{n}'), desc: (n) => `Raggiungi l’obiettivo di passi in ${n === 1 ? 'un giorno' : n + ' giorni'}` },
    { key: 'steprun', group: 'Passi', sub: 'Costanza', name: 'Obiettivo consecutivo', icon: Flame, steps: [3, 7, 14, 30, 60, 100, 200, 365], value: dayRun(goalDays), title: (n) => `${n} giorni consecutivi a obiettivo`, desc: (n) => `Raggiungi l’obiettivo di passi per ${n} giorni consecutivi` },
    // ── Alimentazione
    { key: 'diary', group: 'Alimentazione', sub: 'Diario', name: 'Giorni di diario', icon: Utensils, steps: [1, 7, 30, 100, 200, 365, 500, 730], value: days.length, title: (n) => (n === 1 ? 'Primo diario' : `${n} giorni di diario`), desc: (n) => `Registra i pasti in ${n === 1 ? 'un giorno' : n + ' giorni'}` },
    { key: 'dstreak', group: 'Alimentazione', sub: 'Diario', name: 'Giorni consecutivi', icon: CalendarCheck, steps: [3, 7, 14, 30, 60, 100, 200, 365], value: dayRun(days), title: (n) => `${n} giorni consecutivi`, desc: (n) => `Registra i pasti per ${n} giorni consecutivi` },
    { key: 'pro', group: 'Alimentazione', sub: 'Nutrienti', name: 'Proteine al target', icon: Beef, steps: [1, 7, 30, 100, 200, 365], value: proteinDays, title: (n) => one(n, 'Obiettivo proteico', 'Proteine ×{n}'), desc: (n) => `Raggiungi il 90% delle proteine in ${n === 1 ? 'un giorno' : n + ' giorni'}` },
    { key: 'kcal', group: 'Alimentazione', sub: 'Nutrienti', name: 'Calorie nel target', icon: Target, steps: [1, 7, 30, 100, 200, 365], value: kcalDays, title: (n) => one(n, 'Obiettivo calorico', 'Calorie ×{n}'), desc: (n) => `Chiudi ${n === 1 ? 'un giorno' : n + ' giorni'} tra il 90% e il 105% delle calorie` },
    { key: 'water', group: 'Alimentazione', sub: 'Idratazione', name: 'Acqua al target', icon: Droplets, steps: [1, 7, 30, 100, 200, 365], value: waterDays, title: (n) => one(n, 'Idratazione', 'Acqua ×{n}'), desc: (n) => `Raggiungi l’obiettivo di acqua in ${n === 1 ? 'un giorno' : n + ' giorni'}` },
    { key: 'waterL', group: 'Alimentazione', sub: 'Idratazione', name: 'Litri bevuti', icon: GlassWater, steps: [10, 50, 100, 250, 500, 1000], value: Math.round(waterL * 10) / 10, title: (n) => `${n} litri d’acqua`, desc: (n) => `Registra ${n} litri d’acqua in totale` },
    // ── Corpo
    { key: 'weigh', group: 'Corpo', sub: 'Pesate', name: 'Pesate', icon: Scale, steps: [1, 10, 30, 100, 200, 365], value: weighDates.length, title: (n) => (n === 1 ? 'Prima pesata' : `${n} pesate`), desc: (n) => `Registra il peso ${n === 1 ? 'una volta' : n + ' volte'}` },
    { key: 'wkweigh', group: 'Corpo', sub: 'Pesate', name: 'Settimane di pesate', icon: CalendarRange, steps: [2, 4, 8, 12, 26, 52], value: weekRun(weighDates), title: (n) => `${n} settimane di pesate`, desc: (n) => `Pesati almeno una volta a settimana per ${n} settimane` },
    { key: 'meas', group: 'Corpo', sub: 'Misure', name: 'Misurazioni', icon: Ruler, steps: [1, 5, 10, 25, 50, 100], value: measures, title: (n) => (n === 1 ? 'Prime misure' : `${n} misurazioni`), desc: (n) => `Registra le circonferenze ${n === 1 ? 'una volta' : n + ' volte'}` },
    { key: 'photos', group: 'Corpo', sub: 'Progressi', name: 'Foto dei progressi', icon: Camera, steps: [1, 5, 10, 25, 50, 100], value: d.body.filter((b) => b.photos?.length).length, title: (n) => (n === 1 ? 'Prima foto' : `${n} registrazioni con foto`), desc: (n) => `Aggiungi foto a ${n === 1 ? 'una misurazione' : n + ' misurazioni'}` },
    { key: 'export', group: 'Corpo', sub: 'Progressi', name: 'Riepiloghi condivisi', icon: FileText, steps: [1, 5, 12, 24, 52], value: d.counters?.export ?? 0, title: (n) => (n === 1 ? 'Primo riepilogo' : `${n} riepiloghi`), desc: (n) => `Esporta o condividi ${n === 1 ? 'un riepilogo' : n + ' riepiloghi'}` },
    // ── Cucina
    { key: 'recipe', group: 'Cucina', sub: 'Ricette', name: 'Ricette nel diario', icon: ChefHat, steps: [1, 5, 10, 25, 50, 100, 250], value: d.counters?.recipe ?? 0, title: (n) => (n === 1 ? 'Prima ricetta' : `${n} ricette`), desc: (n) => `Aggiungi al diario ${n === 1 ? 'una ricetta' : n + ' ricette'}` },
    { key: 'dish', group: 'Cucina', sub: 'Ricette', name: 'Piatti composti', icon: CookingPot, steps: [1, 5, 10, 25, 50], value: d.counters?.dish ?? 0, title: (n) => (n === 1 ? 'Primo piatto' : `${n} piatti`), desc: (n) => `Calcola ${n === 1 ? 'un piatto composto' : n + ' piatti composti'}` },
    { key: 'compare', group: 'Cucina', sub: 'Scelte', name: 'Confronti tra alimenti', icon: ArrowLeftRight, steps: [1, 10, 25, 50, 100], value: d.counters?.compare ?? 0, title: (n) => (n === 1 ? 'Primo confronto' : `${n} confronti`), desc: (n) => `Metti a confronto ${n === 1 ? 'due alimenti' : n + ' coppie di alimenti'}` },
  ]

  const out: Medal[] = []
  for (const s of series)
    s.steps.forEach((n, i) =>
      out.push({
        id: `${s.key}-${n}`,
        series: s.key,
        group: s.group,
        sub: s.sub,
        name: s.name,
        title: s.title(n),
        desc: s.desc(n),
        icon: s.icon,
        tier: TIER_ORDER[i] ?? 'diamante',
        level: i + 1,
        levels: s.steps.length,
        value: s.value,
        target: n,
        unlocked: s.value >= n,
      }),
    )
  return out
}

export const MEDAL_GROUPS = ['Allenamenti', 'Forza', 'Passi', 'Alimentazione', 'Cucina', 'Corpo']

export interface MedalRow {
  series: string
  name: string
  medals: Medal[]
}
export interface MedalSub {
  sub: string
  rows: MedalRow[]
}
export interface MedalGroup {
  group: string
  subs: MedalSub[]
  medals: Medal[]
}

/** albero categoria → sottocategoria → riga (un obiettivo con i suoi livelli, dal più basso al più alto) */
export function medalTree(medals: Medal[]): MedalGroup[] {
  return MEDAL_GROUPS.map((group) => {
    const inGroup = medals.filter((m) => m.group === group)
    const subs: MedalSub[] = []
    for (const m of inGroup) {
      let sub = subs.find((x) => x.sub === m.sub)
      if (!sub) subs.push((sub = { sub: m.sub, rows: [] }))
      let row = sub.rows.find((r) => r.series === m.series)
      if (!row) sub.rows.push((row = { series: m.series, name: m.name, medals: [] }))
      row.medals.push(m)
    }
    return { group, subs, medals: inGroup }
  })
}
