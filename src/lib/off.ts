/**
 * Open Food Facts — API REST v2 pubbliche (nessun token).
 * Prodotto:  https://world.openfoodfacts.org/api/v2/product/{barcode}.json
 * Ricerca:   https://world.openfoodfacts.org/cgi/search.pl?search_terms=…&search_simple=1&action=process&json=1
 *            di riserva https://search.openfoodfacts.org/search?q=… (meno risultati, ma risponde quando l'altra è satura)
 * Ogni prodotto ottenuto con successo viene salvato in `cached_foods` (record completo) e in `foods` (riga ricercabile).
 */
import { cacheOffProducts, foodByBarcode } from '../db/repo'
import type { Food } from './types'
import { offToFood, type OffProduct } from './off-map'

export { offToFood, parseServing, type OffProduct } from './off-map'

export const OFF_BASE = 'https://world.openfoodfacts.org'
const FIELDS = [
  'code',
  'product_name',
  'product_name_it',
  'generic_name_it',
  'brands',
  'nutriments',
  'serving_size',
  'serving_quantity',
  'image_url',
  'image_front_small_url',
  'nutriscore_grade',
  'categories_tags',
  'countries_tags',
].join(',')

const EU = new Set(
  'austria belgium bulgaria croatia cyprus czechia denmark estonia finland france germany greece hungary ireland latvia lithuania luxembourg malta netherlands norway poland portugal romania san-marino slovakia slovenia spain sweden switzerland united-kingdom vatican-city'
    .split(' ')
    .map((c) => 'en:' + c),
)

const online = () => typeof navigator === 'undefined' || navigator.onLine !== false

async function getJson(url: string, signal?: AbortSignal) {
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(url, { signal, headers: { Accept: 'application/json' } })
      if (r.status === 404) return null
      if (!r.ok) throw new Error('OFF ' + r.status)
      return await r.json()
    } catch (e) {
      if (signal?.aborted || attempt >= 1) throw e
      await new Promise((res) => setTimeout(res, 900))
    }
  }
}

/** prodotti da salvare in cache (record completo + alimento normalizzato) */
const toCache = (ps: OffProduct[]) =>
  ps.flatMap((p) => {
    const food = offToFood(p)
    return food ? [{ code: p.code, payload: p, food }] : []
  })

async function searchBackup(q: string, signal?: AbortSignal): Promise<OffProduct[]> {
  const j = await getJson(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=40&langs=it,en&fields=${FIELDS}`, signal)
  // qui le marche arrivano come elenco ("xx:coop")
  return ((j?.hits ?? []) as (Omit<OffProduct, 'brands'> & { brands?: string | string[] })[]).map((h) => ({
    ...h,
    brands: Array.isArray(h.brands) ? h.brands.map((b) => b.replace(/^[a-z]{2}:/, '').replace(/^./, (c) => c.toUpperCase())).join(', ') : h.brands,
  }))
}

/**
 * Ricerca online (fallback). I prodotti venduti in Italia vengono prima;
 * tutti i risultati validi finiscono nella cache locale per l'uso offline.
 */
export async function searchOFF(q: string, signal?: AbortSignal): Promise<Food[]> {
  const url =
    `${OFF_BASE}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1` +
    `&page_size=40&sort_by=unique_scans_n&fields=${FIELDS}&lc=it&cc=it`
  let products: OffProduct[]
  try {
    products = (await getJson(url, signal))?.products ?? []
  } catch (e) {
    if (signal?.aborted) throw e
    // la ricerca classica a volte è sovraccarica (errore 503): si passa a quella nuova
    products = await searchBackup(q, signal)
  }
  const items = toCache(products)
  void cacheOffProducts(items).catch((e) => console.warn('[off] cache', e))
  const byCode = new Map(products.map((p) => [p.code, p]))
  // prima i prodotti venduti in Italia, poi quelli del resto d'Europa, poi il resto del mondo (ordine di popolarità invariato)
  const rank = (p?: OffProduct) => {
    const c = p?.countries_tags ?? []
    return c.includes('en:italy') ? 0 : c.some((t) => EU.has(t)) ? 1 : 2
  }
  return items
    .map((x) => x.food)
    .sort((a, b) => rank(byCode.get(a.barcode!)) - rank(byCode.get(b.barcode!)))
}

export type BarcodeResult = { food: Food; from: 'cache' | 'online' } | { food: null; reason: 'not-found' | 'offline' }

/** EAN: prima cache/pacchetto locale, poi API v2 (se online); il risultato online va in cache */
export async function lookupBarcode(code: string, signal?: AbortSignal): Promise<BarcodeResult> {
  const local = await foodByBarcode(code)
  if (local) return { food: local, from: 'cache' }
  if (!online()) return { food: null, reason: 'offline' }
  try {
    const j = await getJson(`${OFF_BASE}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`, signal)
    const p: OffProduct | undefined = j && (j.status === 1 || j.product) ? { ...j.product, code: j.product?.code ?? code } : undefined
    const items = p ? toCache([p]) : []
    if (!items.length) return { food: null, reason: 'not-found' }
    await cacheOffProducts(items)
    return { food: items[0].food, from: 'online' }
  } catch (e) {
    // fetch fallita (rete assente o irraggiungibile) ≠ prodotto inesistente
    return { food: null, reason: e instanceof TypeError || !online() ? 'offline' : 'not-found' }
  }
}
