import { addDays, dayKey } from './calc.ts'
import type { HealthSample, SleepState } from '@capgo/capacitor-health'

export type Stages = Record<'light' | 'deep' | 'rem' | 'asleep', number>
export interface DayVitals {
  stages?: Stages
  avg?: number
  min?: number
  max?: number
  rest?: number
  hrv?: number
}
export type Vitals = Record<string, DayVitals>
const empty = (): Stages => ({ light: 0, deep: 0, rem: 0, asleep: 0 })
export const sleepMinutes = (s: Stages) => s.deep + s.light + s.rem + s.asleep

/** Un intervallo conta una volta sola anche se due dispositivi lo registrano.
 * La veglia prevale sui riepiloghi generici. Fasi discordanti restano senza dettaglio.
 * Uniamo i frammenti della stessa notte e li assegniamo alla data del risveglio. */
export function sleepNights(samples: HealthSample[]) {
  const events: { at: number; stage: Exclude<SleepState, 'inBed'>; delta: number }[] = []
  for (const s of samples) {
    const stage = s.sleepState
    const start = Date.parse(s.startDate)
    const end = Date.parse(s.endDate)
    if (!stage || stage === 'inBed' || !(end > start) || end - start > 86400000) continue
    events.push({ at: start, stage, delta: 1 }, { at: end, stage, delta: -1 })
  }
  events.sort((a, b) => a.at - b.at)
  const nights: Record<string, Stages> = {}
  const active = { ...empty(), awake: 0 }
  let prev = 0
  let last = 0
  let session = empty()
  function flush() {
    if (!last) return
    const total = nights[dayKey(last)] ??= empty()
    for (const key of Object.keys(total) as (keyof Stages)[]) total[key] += session[key]
    session = empty()
  }
  for (const { at, stage, delta } of events) {
    if (at > prev && !active.awake) {
      const detailed = (['rem', 'deep', 'light'] as const).filter(k => active[k] > 0)
      if (detailed.length || active.asleep) {
        if (prev - last > 90 * 60000) flush()
        session[detailed.length === 1 ? detailed[0] : 'asleep'] += (at - prev) / 60000
        last = at
      }
    }
    active[stage] += delta
    prev = at
  }
  flush()
  return nights
}

export function dailyHrv(samples: HealthSample[]) {
  const days: Record<string, number[]> = {}
  for (const s of samples) {
    const at = Date.parse(s.startDate)
    if (Number.isFinite(at) && Number.isFinite(s.value) && s.value > 0)
      (days[dayKey(at)] ??= []).push(s.value)
  }
  return Object.fromEntries(Object.entries(days).map(([k, v]) => [k, Math.round(v.reduce((a, b) => a + b, 0) / v.length)]))
}

/** Indice descrittivo di Flex, non una misura fisiologica o una prescrizione.
 * Metà sonno, metà posizione relativa ai giorni precedenti per i dati cardiaci disponibili. */
export function recoveryIndex(days: Vitals, date: string, goal: number) {
  const now = days[date]
  if (!now?.stages || !(goal > 0) || sleepMinutes(now.stages) < 120) return
  const start = addDays(date, -28)
  const history = Object.keys(days).filter(k => k >= start && k < date)
  function percentile(key: 'rest' | 'hrv') {
    const value = now[key]
    if (!value) return
    const samples = history.map(k => days[k][key]).filter((n): n is number => !!n)
    if (samples.length < 7) return
    const sum = samples.reduce((n, v) => n + (v === value ? 0.5 : Number(key === 'rest' ? v > value : v < value)), 0)
    return sum / samples.length
  }
  const rest = percentile('rest')
  const hrv = percentile('hrv')
  const factors = [rest, hrv].filter((v): v is number => v != null)
  if (!factors.length) return
  const sleep = Math.min(1, sleepMinutes(now.stages) / (goal * 60))
  const score = Math.round(50 * (sleep + factors.reduce((a, b) => a + b, 0) / factors.length))
  return { score, rest, hrv }
}
