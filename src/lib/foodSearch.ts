/** Ricerca di un alimento ovunque: database del telefono e Open Food Facts in rete. */
import { searchFoodsLocal } from '../db/repo'
import { sameFoodKey } from './baseFoods'
import { norm } from './nlp'
import { searchOFF } from './off'
import type { Food } from './types'

/** "Cipolla" e "Cipolle crude" sono la stessa voce: si tiene quella italiana curata */
export function dedupeFoods(list: Food[]) {
  const out = new Map<string, Food>()
  for (const f of list) {
    const key = f.barcode ? 'ean:' + f.barcode : `${sameFoodKey(f.name)}|${norm(f.brand ?? '')}`
    const cur = out.get(key)
    if (!cur || (cur.source === 'usda' && f.source === 'crea')) out.set(key, f)
  }
  return [...out.values()]
}

export const localFoods = async (q: string, limit = 30) => dedupeFoods((await searchFoodsLocal(q, limit).catch(() => [])).map((h) => h.food))

export interface OnlineResult {
  foods: Food[]
  /** perché la ricerca in rete non ha dato risposta */
  problem?: 'offline' | 'errore'
}

/** solo i prodotti in rete che il telefono non ha già */
export async function onlineFoods(q: string, have: Food[], signal?: AbortSignal, worldwide = false): Promise<OnlineResult> {
  if (navigator.onLine === false) return { foods: [], problem: 'offline' }
  if (q.trim().length < 2) return { foods: [] }
  try {
    const known = new Set(have.map((f) => f.id))
    return { foods: dedupeFoods((await searchOFF(q.trim(), signal, worldwide)).filter((f) => !known.has(f.id))) }
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    return { foods: [], problem: 'errore' }
  }
}
