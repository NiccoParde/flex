/**
 * Connessione salute (HealthKit): lettura di misure, attività, passi e sonno.
 */
import { Capacitor } from '@capacitor/core'
import { Health, type HealthDataType } from '@capgo/capacitor-health'
import { dayKey, uid } from './calc'
import type { BodyEntry } from './types'
import { readWorkoutPages } from './workoutImport'
import { dailyHrv, sleepNights, sleepMinutes, type Vitals } from './vitals'


const native = Capacitor.isNativePlatform()
const iosSource = 'app.forma.fitness6589'
/** ciò che Flex stesso ha scritto non va riletto come dato di un'altra app */
const mine = (s: { sourceId?: string }) => s.sourceId === iosSource
const READ: HealthDataType[] = ['weight', 'bodyFat', 'steps', 'sleep', 'workouts', 'heartRate', 'restingHeartRate', 'heartRateVariability']

// il plugin si usa direttamente: restituirlo da una funzione async blocca l'attesa per sempre (vedi notify.ts)

export interface HealthAvail {
  ok: boolean
  reason?: string
}

export async function healthAvailable(): Promise<HealthAvail> {
  if (!native) return { ok: false, reason: 'Disponibile solo nell’app iOS' }
  try {
    const r = await Health.isAvailable()
    if (r.available) return { ok: true }
    return { ok: false, reason: r.reason || 'Salute non disponibile su questo dispositivo' }
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : 'Salute non disponibile' }
  }
}

/** Mostra la richiesta di permessi di Salute. `msg` spiega sempre l'esito, anche quando fallisce. */
export async function connectHealth(): Promise<{ ok: boolean; msg: string }> {
  const a = await healthAvailable()
  if (!a.ok) return { ok: false, msg: a.reason ?? 'Salute non disponibile' }
  try {
    await Health.requestAuthorization({ read: READ })
    return { ok: true, msg: "Verifica i dati condivisi nell’app Salute" }
  } catch (e) {
    return { ok: false, msg: 'Richiesta non riuscita' + (e instanceof Error && e.message ? ': ' + e.message : '') }
  }
}

export interface HealthSync {
  vitals: Vitals
  unavailable: string[]
  body: BodyEntry[]
  stepsAvg?: number
  sleepAvg?: number
  weights: number
  /** passi e ore di sonno per giorno (per l'anello Attività/Sonno della Home) */
  stepsByDay: Record<string, number>
  sleepByDay: Record<string, number>
}

/**
 * Passi per giorno da Salute, oggi compreso. Salute divide il periodo in blocchi di 24 ore
 * a partire dall'istante iniziale: si parte quindi dalla mezzanotte, e il giorno si legge a metà blocco
 * (con il cambio dell'ora legale l'inizio si sposta di un'ora). Errore se il permesso manca.
 */
export async function readHealthSteps(days = 7): Promise<Record<string, number>> {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - (days - 1))
  const st = await Health.queryAggregated({ dataType: 'steps', bucket: 'day', aggregation: 'sum', startDate: start.toISOString(), endDate: new Date().toISOString() })
  const out: Record<string, number> = {}
  for (const s of st.samples) if (s.value > 0) out[dayKey(new Date(new Date(s.startDate).getTime() + 12 * 3600_000))] = Math.round(s.value)
  return out
}

/** Legge gli ultimi `days` giorni. Il peso e il grasso diventano misure corpo; passi e sonno sono medie. */
export async function syncHealth(days = 30): Promise<HealthSync> {
  const h = Health
  const end = new Date()
  const start = new Date(Date.now() - days * 86_400_000)
  const opt = { startDate: start.toISOString(), endDate: end.toISOString() }
  const out: HealthSync = { body: [], weights: 0, stepsByDay: {}, sleepByDay: {}, vitals: {}, unavailable: [] }

  const byDay = new Map<string, BodyEntry>()
  const entry = (date: string) => {
    let e = byDay.get(date)
    if (!e) {
      e = { id: uid(), date, m: {} }
      byDay.set(date, e)
    }
    return e
  }
  try {
    const w = await h.readSamples({ dataType: 'weight', limit: 200, ascending: true, ...opt })
    for (const s of w.samples) {
      if (!mine(s) && s.value > 20 && s.value < 400) entry(dayKey(new Date(s.startDate))).weight = Math.round(s.value * 10) / 10
    }
    out.weights = w.samples.length
  } catch {
    /* permesso negato */
  }
  try {
    const f = await h.readSamples({ dataType: 'bodyFat', limit: 200, ascending: true, ...opt })
    for (const s of f.samples) {
      const v = s.value <= 1 ? s.value * 100 : s.value
      if (!mine(s) && v > 2 && v < 70) entry(dayKey(new Date(s.startDate))).bf = Math.round(v * 10) / 10
    }
  } catch {
    /* permesso negato */
  }
  out.body = [...byDay.values()].map(e => ({ ...e, fromHealth: { weight: e.weight, bf: e.bf } }))

  try {
    out.stepsByDay = await readHealthSteps(days)
    const v = Object.values(out.stepsByDay).filter((x) => x > 200)
    if (v.length) out.stepsAvg = Math.round(v.reduce((a, b) => a + b, 0) / v.length / 100) * 100
  } catch {
    /* permesso negato */
  }
  const first = new Date(end)
  first.setHours(0, 0, 0, 0)
  first.setDate(first.getDate() - 29)
  const previous = new Date(first)
  previous.setDate(previous.getDate() - 1)
  const period = { startDate: first.toISOString(), endDate: opt.endDate }
  const day = (k: string) => out.vitals[k] ??= {}
  try {
    const sl = await h.readSamples({ dataType: 'sleep', limit: 0, ...period, startDate: previous.toISOString() })
    for (const [k, stages] of Object.entries(sleepNights(sl.samples.filter(s => !mine(s))))) {
      if (k < dayKey(first) || k > dayKey(end)) continue
      day(k).stages = stages
      const minutes = sleepMinutes(stages)
      if (minutes >= 120) out.sleepByDay[k] = Math.round(minutes / 6) / 10
    }
    const hrs = Object.values(out.sleepByDay).filter(h => h >= 3)
    if (hrs.length) out.sleepAvg = Math.round(hrs.reduce((a, b) => a + b, 0) * 10 / hrs.length) / 10
  } catch { out.unavailable.push('sonno') }

  try {
    const heart = await h.queryAggregated({ ...period, dataType: 'heartRate', bucket: 'day', aggregation: ['average', 'min', 'max'] })
    for (const sample of heart.samples) {
      const row = day(dayKey(Date.parse(sample.startDate)))
      row.avg = Math.round(sample.values?.average ?? sample.value)
      if (sample.values?.min) row.min = Math.round(sample.values.min)
      if (sample.values?.max) row.max = Math.round(sample.values.max)
    }
  } catch { out.unavailable.push('frequenza cardiaca') }
  try {
    const rest = await h.queryAggregated({ ...period, dataType: 'restingHeartRate', bucket: 'day', aggregation: 'average' })
    for (const sample of rest.samples) day(dayKey(Date.parse(sample.startDate))).rest = Math.round(sample.value)
  } catch { out.unavailable.push('frequenza a riposo') }
  try {
    const hrv = await h.readSamples({ ...period, dataType: 'heartRateVariability', limit: 0 })
    for (const [k, value] of Object.entries(dailyHrv(hrv.samples))) day(k).hrv = value
  } catch { out.unavailable.push('HRV') }
  return out
}

export async function readHealthWorkouts(auto: boolean) {
  // Solo un gesto esplicito può mostrare la richiesta iOS. Una risposta vuota
  // non permette di distinguere un permesso negato da un archivio vuoto.
  if (!auto) await Health.requestAuthorization({ read: ['workouts'] })
  const until = new Date()
  const from = auto ? new Date(+until - 30 * 86_400_000) : new Date(0)
  return readWorkoutPages(options => Health.queryWorkouts(options), iosSource, from, until)
}
