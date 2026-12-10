/**
 * Scrittura su Health Connect di ciò che si registra in Flex: peso, grasso corporeo, sonno, acqua,
 * allenamenti e pasti degli ultimi 30 giorni. Si inviano solo le differenze rispetto all'ultimo invio.
 */
import { Capacitor, registerPlugin } from '@capacitor/core'
import { addDays, dayKey, entryN, fromKey } from './calc'
import { slotOf, slotsFor } from './meals'
import type { NotifSettings } from './theme'
import type { BodyEntry, LogEntry, Meal, MealSlot, Workout } from './types'

export type HcType = 'weight' | 'bodyFat' | 'sleep' | 'water' | 'workout' | 'food'

export interface HcRecord {
  type: HcType
  /** identificativo stabile: riscriverlo aggiorna il dato invece di duplicarlo */
  id: string
  date: string
  start: number
  end: number
  value?: number
  title?: string
  /** disciplina di cardio o sport (lib/sports.ts); senza, la sessione è di pesi */
  sport?: string
  meal?: Meal
  p?: number
  c?: number
  f?: number
  /** se cambia, il dato va riscritto */
  sig: string
}

/** la parte dello stato dell'app che finisce in Health Connect */
export interface HealthData {
  body: BodyEntry[]
  sleep: Record<string, number>
  sleepAuto: Record<string, true>
  water: Record<string, number>
  workouts: Workout[]
  log: LogEntry[]
  mealSlots: Record<string, MealSlot[]>
  settings: { notif: Pick<NotifSettings, 'mealTimes'> }
}

const DAYS = 30
const MINUTE = 60_000
export const healthSince = () => addDays(dayKey(), 1 - DAYS)

const round1 = (v: number) => Math.round(v * 10) / 10

const at = (date: string, hours: number, minutes = 0) => {
  const d = fromKey(date)
  d.setHours(hours, minutes, 0, 0)
  return d.getTime()
}

/** Health Connect non accetta dati nel futuro */
const span = (start: number, length: number, now: number) => {
  const end = Math.min(start + length, now)
  return { start: end - length, end }
}

/** `read`: valori arrivati da Health Connect da altre app, da non riscrivere (chiave "weight:data") */
export function healthRecords(s: HealthData, read: Record<string, number> = {}, since = healthSince(), now = Date.now()): HcRecord[] {
  const out: HcRecord[] = []

  for (const b of s.body) {
    if (b.date < since) continue
    for (const [type, value, name] of [['weight', b.weight, 'peso'], ['bodyFat', b.bf, 'grasso']] as const) {
      if (!value || read[`${type}:${b.date}`] === round1(value)) continue
      out.push({ type, id: `flex-${name}-${b.date}`, date: b.date, ...span(at(b.date, 8), MINUTE, now), value, sig: String(value) })
    }
  }
  for (const [date, hours] of Object.entries(s.sleep)) {
    if (date < since || !hours || s.sleepAuto[date]) continue
    // si registrano le ore, non gli orari: il risveglio è fissato alle 7
    out.push({ type: 'sleep', id: `flex-sonno-${date}`, date, ...span(at(date, 7) - hours * 3_600_000, hours * 3_600_000, now), sig: String(hours) })
  }
  for (const [date, ml] of Object.entries(s.water)) {
    if (date < since || !ml) continue
    out.push({ type: 'water', id: `flex-acqua-${date}`, date, ...span(at(date, 12), MINUTE, now), value: ml / 1000, sig: String(ml) })
  }
  for (const w of s.workouts) {
    const date = dayKey(w.start)
    if (date < since || !w.end) continue
    const length = Math.max(MINUTE, w.end - w.start)
    const sport = w.activity?.sport
    out.push({ type: 'workout', id: `flex-allenamento-${w.id}`, date, ...span(w.start, length, now), title: w.name, sport, sig: `${w.start}|${w.end}|${w.name}${sport ? `|${sport}` : ''}` })
  }
  for (const e of s.log) {
    if (e.date < since) continue
    // l'ora del pasto; se non se ne conosce una (voce aggiunta in un altro giorno), quella del promemoria
    const time = slotsFor(s.mealSlots[e.date], s.settings.notif.mealTimes, s.log.filter((x) => x.date === e.date)).find((x) => x.id === slotOf(e))?.time || s.settings.notif.mealTimes[e.meal] || '12:00'
    const [h, m] = time.split(':').map(Number)
    const n = entryN(e)
    out.push({
      type: 'food',
      id: `flex-cibo-${e.id}`,
      date: e.date,
      ...span(at(e.date, h, m), MINUTE, now),
      value: n.kcal,
      p: n.p,
      c: n.c,
      f: n.f,
      title: e.food.name,
      meal: e.meal,
      sig: `${e.food.id}|${e.grams}|${e.meal}|${time}`,
    })
  }
  return out
}

/** ciò che è già stato scritto: identificativo → tipo, firma, data */
export type Ledger = Record<string, [type: HcType, sig: string, date: string]>

export function healthChanges(records: HcRecord[], ledger: Ledger, since = healthSince()) {
  const ids = new Set(records.map((r) => r.id))
  return {
    write: records.filter((r) => ledger[r.id]?.[1] !== r.sig),
    remove: Object.entries(ledger)
      .filter(([id, [, , date]]) => date >= since && !ids.has(id))
      .map(([id, [type]]) => ({ type, id })),
  }
}

/* ---------- collegamento con Android ---------- */

interface FlexHealthPlugin {
  writeStatus(): Promise<{ granted: HcType[] }>
  requestWrite(): Promise<{ granted: HcType[] }>
  push(o: { records: Omit<HcRecord, 'sig' | 'date'>[]; remove: { type: HcType; id: string }[] }): Promise<{ written: string[]; removed: string[]; error: string }>
}

// il plugin si usa direttamente: restituirlo da una funzione async blocca l'attesa per sempre
const plugin = registerPlugin<FlexHealthPlugin>('FlexHealth')
const native = Capacitor.isNativePlatform()

const OUT = 'flex-hc-out'
const IN = 'flex-hc-in'
const load = <T>(key: string): T => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}') as T
  } catch {
    return {} as T
  }
}

/** valori letti da Health Connect (scritti da altre app) */
export function markHealthRead(body: BodyEntry[]) {
  const since = healthSince()
  const read = load<Record<string, number>>(IN)
  for (const b of body) {
    if (b.weight) read[`weight:${b.date}`] = round1(b.weight)
    if (b.bf) read[`bodyFat:${b.date}`] = round1(b.bf)
  }
  for (const key of Object.keys(read)) if (key.split(':')[1] < since) delete read[key]
  localStorage.setItem(IN, JSON.stringify(read))
}

export function forgetHealthLedger() {
  localStorage.removeItem(OUT)
  localStorage.removeItem(IN)
}

/** chiede il permesso di scrittura; vero se almeno un tipo di dato è stato concesso */
export async function requestHealthWrite(): Promise<boolean> {
  if (!native) return false
  return (await plugin.requestWrite()).granted.length > 0
}

let queue: Promise<unknown> = Promise.resolve()

async function send(data: HealthData) {
  const since = healthSince()
  const ledger = load<Ledger>(OUT)
  const { write, remove } = healthChanges(healthRecords(data, load(IN), since), ledger, since)
  if (!write.length && !remove.length) return 0
  const r = await plugin.push({ records: write.map(({ sig: _s, date: _d, ...x }) => x), remove })
  const ok = new Set(r.written)
  for (const x of write) if (ok.has(x.id)) ledger[x.id] = [x.type, x.sig, x.date]
  for (const id of r.removed) delete ledger[id]
  // ciò che ha più di un mese resta in Health Connect: non serve ricordarlo
  for (const [id, v] of Object.entries(ledger)) if (v[2] < since) delete ledger[id]
  localStorage.setItem(OUT, JSON.stringify(ledger))
  return r.written.length
}

/** invia le differenze, un invio alla volta; restituisce quanti dati sono stati scritti */
export function pushHealth(data: HealthData): Promise<number> {
  if (!native) return Promise.resolve(0)
  const next = queue.then(() => send(data))
  queue = next.catch(() => {})
  return next
}
