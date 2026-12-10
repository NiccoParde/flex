/** Pasti della giornata: i quattro predefiniti (id = tipo) più quelli aggiunti, ognuno con l'ora in cui è stato registrato. */
import { dayKey } from './calc'
import type { LogEntry, Meal, MealSlot } from './types'
import type { NotifSettings } from './theme'

export const MEAL_TYPES: Meal[] = ['colazione', 'pranzo', 'spuntino', 'cena']
export const MEAL_LABEL: Record<Meal, string> = { colazione: 'Colazione', pranzo: 'Pranzo', spuntino: 'Spuntino', cena: 'Cena' }

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0)
}

export interface DaySlot extends MealSlot {
  /** nome da mostrare: "Spuntino", "Spuntino 2"… */
  label: string
  /** pasto aggiunto a mano (si può eliminare) */
  extra: boolean
}

const hhmm = (t: number) => {
  const d = new Date(t)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** due aggiunte a meno di 45 minuti l'una dall'altra fanno parte dello stesso pasto */
const SAME_MEAL_MS = 45 * 60_000

/**
 * Dove va un alimento aggiunto oggi senza scegliere un pasto: in quello dello stesso tipo in cui si è appena
 * aggiunto qualcosa; altrimenti nel predefinito, se è vuoto; altrimenti in un pasto nuovo con l'ora attuale.
 * `day` sono le voci già registrate oggi.
 */
export function placeFood(day: LogEntry[], type: Meal, now = Date.now()): { slot?: string; create?: MealSlot } {
  const recent = day.filter((e) => e.meal === type && e.at <= now && now - e.at < SAME_MEAL_MS).sort((a, b) => b.at - a.at)[0]
  if (recent) return { slot: recent.slot }
  if (!day.some((e) => slotOf(e) === type)) return {}
  const id = `m${now.toString(36)}`
  return { slot: id, create: { id, type, time: hhmm(now) } }
}

/**
 * Pasti di un giorno, in ordine di orario. `saved` contiene gli orari scritti a mano e i pasti aggiunti; gli altri
 * prendono l'ora della prima voce di `day` registrata quel giorno stesso. Senza nessuna delle due, l'orario è vuoto.
 */
export function slotsFor(saved: MealSlot[] | undefined, times: NotifSettings['mealTimes'], day: LogEntry[] = []): DaySlot[] {
  const byId = new Map((saved ?? []).map((s) => [s.id, s]))
  const list: MealSlot[] = MEAL_TYPES.map((t) => ({ id: t, type: t, time: byId.get(t)?.time ?? '' }))
  for (const s of saved ?? []) if (!MEAL_TYPES.includes(s.id as Meal)) list.push(s)
  const ids = new Set(list.map((s) => s.id))
  for (const s of list) {
    if (s.time) continue
    // una voce aggiunta in un altro giorno non dice a che ora si è mangiato
    const first = day.filter((e) => (ids.has(slotOf(e)) ? slotOf(e) : e.meal) === s.id && e.at && dayKey(e.at) === e.date).sort((a, b) => a.at - b.at)[0]
    if (first) s.time = hhmm(first.at)
  }
  // un pasto senza orario si ordina come il suo promemoria, senza mostrarlo
  const when = (s: MealSlot) => toMin(s.time || times[s.type])
  list.sort((a, b) => when(a) - when(b) || MEAL_TYPES.indexOf(a.type) - MEAL_TYPES.indexOf(b.type))
  const seen: Partial<Record<Meal, number>> = {}
  return list.map((s) => {
    const n = (seen[s.type] = (seen[s.type] ?? 0) + 1)
    return { ...s, label: n > 1 ? `${MEAL_LABEL[s.type]} ${n}` : MEAL_LABEL[s.type], extra: !MEAL_TYPES.includes(s.id as Meal) }
  })
}

/** id del pasto a cui appartiene una voce (se non ha `slot` è il pasto predefinito del suo tipo) */
export const slotOf = (e: Pick<LogEntry, 'meal' | 'slot'>) => e.slot ?? e.meal

/** orario di default per un nuovo pasto: l'ora attuale arrotondata ai 5 minuti */
export const nowTime = () => {
  const d = new Date()
  const m = Math.round(d.getMinutes() / 5) * 5
  const h = (d.getHours() + (m === 60 ? 1 : 0)) % 24
  return `${String(h).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
