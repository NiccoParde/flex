/**
 * Mappatura deterministica di un prodotto Open Food Facts → alimento dell'app.
 * Senza dipendenze: usata dal client e dallo script Node che costruisce il pacchetto offline.
 */
import { catFromOff } from './cats.ts'
import type { Food, Portion } from './types'

/** sottoinsieme del payload OFF usato dall'app */
export interface OffProduct {
  code: string
  product_name?: string
  product_name_it?: string
  generic_name_it?: string
  brands?: string
  nutriments?: Record<string, number | string | undefined>
  serving_size?: string
  serving_quantity?: number | string
  image_url?: string
  image_front_small_url?: string
  nutriscore_grade?: string
  categories_tags?: string[]
  countries_tags?: string[]
}

/** "30 g", "1 biscotto (12,5 g)", "250 ml" → grammi (ml ≈ g) */
export function parseServing(s?: string, q?: number | string): number | null {
  const qn = Number(q)
  if (isFinite(qn) && qn > 0) return Math.round(qn * 10) / 10
  if (!s) return null
  const m = s.replace(',', '.').match(/(\d+(?:\.\d+)?)\s*(g|gr|ml|cl|l)\b/i)
  if (!m) return null
  const v = Number(m[1])
  const u = m[2].toLowerCase()
  const g = u === 'cl' ? v * 10 : u === 'l' ? v * 1000 : v
  return g > 0 && g < 5000 ? Math.round(g * 10) / 10 : null
}

const n = (o: OffProduct['nutriments'], k: string) => {
  const raw = o?.[k]
  if (raw == null || String(raw).trim() === '') return
  const v = Number(String(raw).replace(',', '.'))
  return Number.isFinite(v) && v >= 0 ? v : undefined
}

export function offToFood(p: OffProduct): Food | null {
  const nu = p.nutriments
  const name = (p.product_name_it || p.product_name || p.generic_name_it || '').trim()
  if (!nu || !name || !p.code) return null
  let kcal = n(nu, 'energy-kcal_100g')
  if (kcal == null) {
    const kj = n(nu, 'energy-kj_100g') ?? n(nu, 'energy_100g')
    if (kj != null) kcal = kj / 4.184
  }
  if (kcal == null || kcal > 1000) return null
  const sodium = n(nu, 'sodium_100g')
  const salt = n(nu, 'salt_100g') ?? (sodium == null ? undefined : sodium * 2.5)
  const portions: Portion[] = []
  const sg = parseServing(p.serving_size, p.serving_quantity)
  if (sg) portions.push({ label: 'porzione', g: sg })
  portions.push({ label: '100 g', g: 100 })
  return {
    id: 'off:' + p.code,
    name,
    brand: (p.brands ?? '').split(',')[0]?.trim() || undefined,
    cat: catFromOff(name, p.categories_tags),
    per100: {
      kcal: Math.round(kcal),
      p: n(nu, 'proteins_100g') ?? 0,
      c: n(nu, 'carbohydrates_100g') ?? 0,
      f: n(nu, 'fat_100g') ?? 0,
      fib: n(nu, 'fiber_100g'),
      sug: n(nu, 'sugars_100g'),
      sat: n(nu, 'saturated-fat_100g'),
      salt: salt != null && salt <= 100 ? salt : undefined,
    },
    portions,
    source: 'off',
    barcode: p.code,
    image: p.image_url || p.image_front_small_url,
    nutriscore: p.nutriscore_grade && p.nutriscore_grade.length === 1 ? p.nutriscore_grade : undefined,
  }
}
