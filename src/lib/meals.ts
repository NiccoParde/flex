/** Pasti della giornata: i quattro predefiniti (id = tipo) più quelli aggiunti dall'utente, ognuno con il suo orario. */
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

/**
 * Pasti di un giorno, in ordine di orario.
 * `saved` contiene solo le modifiche: orari cambiati dei predefiniti e pasti extra.
 * Un pasto extra senza voci registrate e di un giorno passato resta comunque visibile finché non viene eliminato.
 */
export function slotsFor(saved: MealSlot[] | undefined, times: NotifSettings['mealTimes']): DaySlot[] {
  const byId = new Map((saved ?? []).map((s) => [s.id, s]))
  const list: MealSlot[] = MEAL_TYPES.map((t) => ({ id: t, type: t, time: byId.get(t)?.time ?? times[t] }))
  for (const s of saved ?? []) if (!MEAL_TYPES.includes(s.id as Meal)) list.push(s)
  list.sort((a, b) => toMin(a.time) - toMin(b.time) || MEAL_TYPES.indexOf(a.type) - MEAL_TYPES.indexOf(b.type))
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
