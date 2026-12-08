/**
 * Dati salvati fino alla Alpha 1.5 → formato attuale. Si può applicare più volte senza effetti.
 * La dispensa usava codici interni, ora usa i nomi; le ricette del vecchio ricettario vengono tolte.
 */
import type { Kitchen, Tastes } from '../store'
import { ingredient } from './ingredients'

const nameOf = (k: string) => ingredient(k)?.name || k
const unique = (list: string[]) => [...new Set(list)]

const OLD_TASTES: Record<string, string> = {
  pasta: 'Pasta',
  riso: 'Riso e cereali',
  carne: 'Carne rossa',
  pollo: 'Carni bianche',
  pesce: 'Pesce',
  verdure: 'Verdure',
  legumi: 'Legumi',
  formaggi: 'Formaggi',
  uova: 'Uova',
  zuppe: 'Zuppe',
  dolci: 'Dolci',
  piccante: 'Piccante',
}
const OLD_CUISINES = ['britannica', 'tedesca', 'europea']

export function upgradeKitchen<T extends Partial<Kitchen>>(k: T): T {
  return {
    ...k,
    ...(k.pantry && { pantry: unique(k.pantry.map(nameOf)) }),
    ...(k.low && { low: unique(k.low.map(nameOf)) }),
    ...(k.expiry && { expiry: Object.fromEntries(Object.entries(k.expiry).map(([key, v]) => [nameOf(key), v])) }),
    ...(k.planned && { planned: k.planned.filter((p) => p.id.startsWith('https://')) }),
  }
}

export function upgradeTastes(t: Tastes): Tastes {
  return {
    cuisines: t.cuisines.filter((c) => !OLD_CUISINES.includes(c)),
    foods: unique(t.foods.map((f) => OLD_TASTES[f] ?? f)),
    dislikes: unique(t.dislikes.map(nameOf)),
  }
}
