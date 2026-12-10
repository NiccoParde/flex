/**
 * Ricette: si consultano su Giallo Zafferano, Fatto in casa da Benedetta, Tavolartegusto, Il Cucchiaio
 * d'Argento e Buonissimo quando servono (richiede la rete). Della ricetta scelta l'app legge solo i dati di fatto (nome,
 * ingredienti, porzioni, tempo, valori): il procedimento si legge sul sito.
 * I siti consentono l'uso privato: per distribuire l'app serve il consenso degli editori.
 */
import { cookedGrams, estimateYield, gramsIt, ingredient, matchIt, totalsOf, toTaste, type Ingredient } from './ingredients'
import { norm } from './nlp'
import { searchIndex } from './recipeIndex'
import { fetchText, RecipeError, siteOf, SITES, stems } from './recipeSites'
import { CUISINES, FOOD_TASTES } from './tastes'
import type { Kitchen, PlannedRecipe, Tastes } from '../store'
import type { Food, Nutr, Profile } from './types'

export { ingredient, matchIt, type Ingredient }
export { failText, RecipeError, siteOf, SITE_LIST, SITE_NAMES, SITES, type RecipeFail, type Site } from './recipeSites'
export { indexReady, warmIndex } from './recipeIndex'

export const MAX_SERVINGS = 12

/** una ricetta nei risultati di ricerca */
export interface Hit {
  url: string
  name: string
  image: string
}

export interface RecipeIng {
  name: string
  /** quantità come scritta sul sito, per tutta la ricetta */
  qty: string
  /** grammi per tutta la ricetta (0 = non stimabile) */
  grams: number
  ing?: Ingredient
}

export interface Recipe extends Hit {
  /** minuti totali, 0 se non indicati */
  minutes: number
  /** porzioni che escono con le quantità della ricetta */
  servings: number
  ingredients: RecipeIng[]
  /** valori di una porzione */
  per: Required<Nutr>
  /** true se i valori sono quelli pubblicati dal sito, false se stimati dagli ingredienti */
  fromSite: boolean
  /** peso stimato di una porzione */
  grams: number
}

/** true se in `text` compaiono tutte le parole di `food` */
const mentions = (text: Set<string>, food: string) => {
  const s = stems(food)
  return s.length > 0 && s.every((w) => text.has(w))
}

/* ---------- lettura delle pagine ---------- */

const clean = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim()

const absolute = (href: string) => {
  try {
    return new URL(href, 'https://ricette.giallozafferano.it/').href
  } catch {
    return ''
  }
}

const imageOf = (img: Element | null | undefined) => {
  if (!img) return ''
  const src = ['data-src', 'data-lazy-src', 'src'].map((a) => img.getAttribute(a) ?? '').find((v) => v && !v.startsWith('data:'))
  return src ? absolute(src) : ''
}

/** risultati di una pagina di ricerca: i collegamenti alle ricette, nell'ordine del sito */
export function parseSearch(html: string): Hit[] {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const out = new Map<string, Hit>()
  for (const a of doc.querySelectorAll('a[href]')) {
    const url = absolute(a.getAttribute('href')!)
    if (!SITES.gz.recipe.test(url)) continue
    const img = a.querySelector('img') ?? (a.closest('article') ?? a.closest('li'))?.querySelector('img')
    const name = clean(a.getAttribute('title') || a.querySelector('h1,h2,h3,h4')?.textContent || img?.getAttribute('alt') || a.textContent)
    const image = imageOf(img)
    const cur = out.get(url)
    if (!cur) out.set(url, { url, name, image })
    else {
      cur.name ||= name
      cur.image ||= image
    }
  }
  return [...out.values()].filter((h) => h.name.length > 2 && h.name.length < 120)
}

type Node = Record<string, unknown>

/** cerca l'oggetto schema.org "Recipe" nei dati strutturati della pagina */
function recipeNode(x: unknown): Node | null {
  if (Array.isArray(x)) {
    for (const y of x) {
      const r = recipeNode(y)
      if (r) return r
    }
    return null
  }
  if (!x || typeof x !== 'object') return null
  const o = x as Node
  const t = o['@type']
  if (t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'))) return o
  return recipeNode(o['@graph'] ?? o.mainEntity ?? null)
}

const minutesOf = (iso: unknown) => {
  const m = String(iso ?? '').match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/)
  return m ? Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0
}

const firstUrl = (x: unknown): string => {
  if (typeof x === 'string') return x
  if (Array.isArray(x)) return firstUrl(x[0])
  return x && typeof x === 'object' ? firstUrl((x as Node).url) : ''
}

const numberOf = (x: unknown) => {
  const m = String(x ?? '').replace(',', '.').match(/\d+(\.\d+)?/)
  return m ? Number(m[0]) : undefined
}

const UNIT = '(?:kg|g|gr|ml|cl|dl|l|litri|cucchiain[oi]|cucchiai[o]?|bicchier[ei]|tazzin[ae]|tazz[ae]|spicch[io]|rametti?|foglie|foglia|pizzico|pizzichi|bustin[ae]|mazzett[oi]|ciuff[oi]|fett[ae]|filett[io])'
const NUM = '(?:\\d+(?:[.,]\\d+)?(?:\\s*[-/]\\s*\\d+(?:[.,]\\d+)?)?|[½¼¾⅓⅔]|un|una|mezz[oa])'
/** quantità in coda: "Spaghetti 320 g", "Tuorli 6", "Pepe q.b." */
const TAIL = new RegExp(`\\s+(${NUM}\\s*${UNIT}?|q\\.?\\s?b\\.?|quanto basta)(\\s*\\([^)]*\\))?\\s*$`, 'i')
/** quantità in testa: "320 g di spaghetti" */
const HEAD = new RegExp(`^(${NUM}\\s*${UNIT}?)\\s+(?:di\\s+|d['’])?(.+)$`, 'i')

/** alcuni siti scrivono HTML nelle voci ("<sup>1</sup>&frasl;<sub>2</sub> tazza"): si legge solo il testo */
function unHtml(s: string): string {
  if (!/[<&]/.test(s)) return s
  const t = s.replace(/<sup>\s*(\d+)\s*<\/sup>\s*(?:&frasl;|⁄|\/)\s*<sub>\s*(\d+)\s*<\/sub>/gi, '$1/$2')
  return (new DOMParser().parseFromString(t, 'text/html').body.textContent ?? t).replace(/⁄/g, '/')
}

export function splitIngredient(line: string): { name: string; qty: string } {
  const s = clean(unHtml(line))
  const t = s.match(TAIL)
  if (t?.index) return { name: s.slice(0, t.index).trim(), qty: s.slice(t.index).trim() }
  const h = s.match(HEAD)
  if (h) return { name: h[2].trim(), qty: h[1].trim() }
  return { name: s, qty: '' }
}

export function toIngredient(name: string, qty: string): RecipeIng {
  const ing = matchIt(name)
  let grams = 0
  if (ing) grams = qty ? gramsIt(`${qty} di ${name}`, ing) : ing.base ? toTaste(ing) : 0
  else {
    const m = qty.toLowerCase().replace(',', '.').match(/(\d+(\.\d+)?)\s*(kg|g|gr|ml)\b/)
    if (m) grams = Number(m[1]) * (m[3] === 'kg' ? 1000 : 1)
  }
  // l'olio per friggere resta quasi tutto in padella
  if (ing?.cat === 'oli' && grams > 120) grams *= 0.15
  const label = name ? name[0].toUpperCase() + name.slice(1) : name
  return { name: label, qty, grams: Number.isFinite(grams) ? Math.min(5000, Math.round(grams * 10) / 10) : 0, ing }
}

/** "Waffle : Ricetta originale, Segreti e Varianti" → "Waffle" */
export const cleanTitle = (name: string) => name.replace(/\s*[:|–—]\s+[^:|–—]*(ricett|segreti|variant|originale|perfett)[^]*$/i, '').trim() || name

/** porzioni scritte dal sito; null per testi come "circa 350 g di prodotto" o "stampo da 24 cm" */
export function servingsOf(text: unknown): number | null {
  const s = String(text ?? '').trim()
  const m =
    s.match(/(\d{1,2})(?:\s*[-/]\s*\d{1,2})?\s*(?:persone|persona|porzion[ei])/i) ??
    s.match(/^(?:per\s+|dosi per\s+)?(?:circa\s+)?(\d{1,2})(?![\d.,])(?!\s*(?:g\b|gr|kg|ml|cl\b|dl\b|l\b|litr|cm))/i)
  return m && Number(m[1]) > 0 ? Number(m[1]) : null
}

/** porzioni da una resa scritta a peso ("circa 350 g di prodotto"): una ogni 100 g */
export function servingsFromWeight(text: unknown): number | null {
  const m = String(text ?? '').replace(',', '.').match(/(\d+(?:\.\d+)?)\s*(kg|g|gr|grammi)\b/i)
  const g = m ? Number(m[1]) * (m[2].toLowerCase() === 'kg' ? 1000 : 1) : 0
  return g > 0 ? Math.min(24, Math.max(1, Math.round(g / 100))) : null
}

/** dalla pagina di una ricetta ai dati che servono all'app */
export function parseRecipe(html: string, url: string): Recipe {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  let node: Node | null = null
  for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      // a capo e tabulazioni dentro le stringhe renderebbero il JSON non valido
      node = recipeNode(JSON.parse((s.textContent ?? '').replace(/[\u0000-\u001f]+/g, ' ')))
    } catch {
      /* blocco non leggibile: si prova il successivo */
    }
    if (node) break
  }

  let lines: { name: string; qty: string }[] = []
  if (node && Array.isArray(node.recipeIngredient)) lines = node.recipeIngredient.map((x) => splitIngredient(String(x)))
  // pagine senza dati strutturati JSON: attributi schema.org nel testo (Tavolartegusto, ricette meno recenti)
  if (!lines.length) lines = [...doc.querySelectorAll('[itemprop="recipeIngredient"], [itemprop="ingredients"]')].map((el) => splitIngredient(el.textContent ?? ''))
  if (!lines.length)
    lines = [...doc.querySelectorAll('.gz-ingredient')].map((el) => {
      const a = el.querySelector('a')
      const q = el.querySelector('span')
      return a ? { name: clean(a.textContent), qty: clean(q?.textContent) } : splitIngredient(el.textContent ?? '')
    })
  const ingredients = lines.filter((l) => l.name).map((l) => toIngredient(l.name, l.qty))
  const name = cleanTitle(clean(node?.name ?? doc.querySelector('[itemtype$="schema.org/Recipe"] meta[itemprop="name"]')?.getAttribute('content') ?? doc.querySelector('h1')?.textContent))
  if (!name || ingredients.length < 2) throw new RecipeError('sito')

  const cooked = cookedGrams(ingredients)
  const dosi = [...doc.querySelectorAll('.gz-name-featured-data')].map((e) => e.textContent ?? '').find((t) => /dosi/i.test(t))
  const yieldText = Array.isArray(node?.recipeYield) ? node.recipeYield[0] : node?.recipeYield
  const resa = yieldText ?? doc.querySelector('[itemprop="recipeYield"]')?.textContent
  const written = servingsOf(resa) ?? servingsOf(dosi?.replace(/dosi\s*(per)?:?/i, '')) ?? servingsFromWeight(resa)
  const servings = Math.min(48, Math.max(1, Math.round(written ?? estimateYield(cooked))))

  const n = (node?.nutrition ?? {}) as Node
  const kcal = numberOf(n.calories)
  const total = totalsOf(ingredients)
  const estimate = Object.fromEntries(Object.entries(total).map(([k, v]) => [k, v / servings])) as Required<Nutr>
  const sodium = numberOf(n.sodiumContent)
  const per: Required<Nutr> = kcal
    ? {
        kcal,
        p: numberOf(n.proteinContent) ?? estimate.p,
        c: numberOf(n.carbohydrateContent) ?? estimate.c,
        f: numberOf(n.fatContent) ?? estimate.f,
        fib: numberOf(n.fiberContent) ?? estimate.fib,
        sug: numberOf(n.sugarContent) ?? estimate.sug,
        sat: numberOf(n.saturatedFatContent) ?? estimate.sat,
        // sale = sodio × 2,5 (il sodio è in milligrammi)
        salt: sodium != null ? (sodium * 2.5) / 1000 : estimate.salt,
      }
    : estimate

  return {
    url,
    name,
    image: firstUrl(node?.image) || doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || imageOf(doc.querySelector('img[itemprop="image"]')),
    minutes: minutesOf(node?.totalTime) || minutesOf(node?.prepTime) + minutesOf(node?.cookTime) || minutesOf(doc.querySelector('.duration .value-title')?.getAttribute('title')),
    servings,
    ingredients,
    per,
    fromSite: !!kcal,
    grams: Math.max(1, Math.round(cooked / servings)),
  }
}

/* ---------- consultazione ---------- */

const searches = new Map<string, Promise<Hit[]>>()
const pages = new Map<string, Promise<Recipe>>()

function memo<T>(map: Map<string, Promise<T>>, key: string, make: () => Promise<T>) {
  let p = map.get(key)
  if (!p) {
    p = make()
    map.set(key, p)
    // una richiesta fallita si potrà ripetere
    p.catch(() => map.delete(key))
  }
  return p
}

/** quanto si aspetta l'elenco di un sito la prima volta: poi si mostra ciò che c'è */
const INDEX_WAIT = 9000
const within = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new RecipeError('rete')), ms))])

/** siti senza una ricerca leggibile dall'app: si cerca nel loro elenco di ricette */
const INDEXED = ['fb', 'tg', 'cu', 'bu'] as const

/** cerca su tutti i siti e alterna i risultati; `seed` varia l'ordine delle proposte da un giorno all'altro */
export const searchSites = (q: string, seed?: string) =>
  memo(searches, `${seed ?? ''}|${norm(q)}`, async () => {
    const lists = await Promise.allSettled([fetchText(SITES.gz.search(q)).then(parseSearch), ...INDEXED.map((s) => within(searchIndex(s, q, seed), INDEX_WAIT))])
    const ok = lists.flatMap((l) => (l.status === 'fulfilled' ? [l.value] : []))
    if (!ok.length) throw (lists[0] as PromiseRejectedResult).reason
    // se un sito non ha risposto, la prossima volta si riprova
    if (ok.length < lists.length) setTimeout(() => searches.delete(`${seed ?? ''}|${norm(q)}`))
    return interleave(ok, 60)
  })
export const loadRecipe = (url: string) =>
  memo(pages, url, async () => {
    if (!siteOf(url)) throw new RecipeError('sito')
    return parseRecipe(await fetchText(url), url)
  })

/** poche richieste alla volta: è un sito altrui */
async function pool<T>(items: T[], size: number, fn: (x: T) => Promise<void>) {
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) await fn(items[next++])
    }),
  )
}

/** unisce più elenchi alternandoli, senza doppioni */
function interleave(lists: Hit[][], max: number) {
  const out = new Map<string, Hit>()
  for (let i = 0; out.size < max && lists.some((l) => i < l.length); i++)
    for (const l of lists) if (l[i] && out.size < max) out.set(l[i].url, l[i])
  return [...out.values()]
}

/* ---------- gusti, dieta, intolleranze ---------- */

const MEAT = ['carne', 'salumi', 'pollame']
const AVOID_KEYS: Record<string, string[]> = {
  lattosio: ['butter', 'cream_double', 'cream_sour', 'cream_cheese', 'mascarpone', 'milk', 'milk_condensed', 'milk_evaporated', 'yogurt', 'yogurt_greek', 'ricotta', 'cottage', 'mozzarella', 'goat_cheese', 'brie', 'cheese', 'ice_cream', 'custard', 'chocolate_white', 'feta', 'blue_cheese'],
  glutine: ['pasta', 'pasta_filled', 'noodles_egg', 'gnocchi', 'bulgur', 'flour', 'semolina', 'bread', 'bread_whole', 'buns', 'pita', 'tortilla', 'breadcrumbs', 'pastry', 'biscuits', 'beer', 'sauce_soy', 'pretzel', 'egg_roll'],
  uova: ['egg', 'egg_white', 'egg_yolk', 'custard', 'sauce_garlic'],
  pesce: ['tuna', 'salmon', 'salmon_smoked', 'anchovy', 'sardines', 'cod_salt', 'prawns', 'squid', 'shellfish', 'fish', 'sauce_fish', 'sauce_oyster'],
  'frutta secca': ['almonds', 'walnuts', 'hazelnuts', 'pistachio', 'cashew', 'peanuts', 'peanut_butter', 'pine_nuts', 'flour_almond', 'chocolate_spread', 'marzipan'],
  soia: ['sauce_soy', 'tofu', 'milk_plant'],
}
const MEAT_WORDS = /pollo|manzo|maiale|vitello|carne|prosciutto|pancetta|guanciale|salsiccia|speck|tacchino|coniglio|agnello|salame|mortadella|bresaola|gelatina/i
const FISH_WORDS = /pesce|tonno|salmone|acciugh|alici|gamber|vongol|cozz|calamar|seppi|merluzz|baccal|orata|branzino|sgombr/i

/** false se la ricetta contiene qualcosa che dieta, intolleranze o gusti escludono */
export function allowed(r: Recipe, profile: Profile, tastes: Tastes | null) {
  const diet = profile.diet
  const banned = new Set((profile.avoid ?? []).flatMap((a) => AVOID_KEYS[a] ?? []))
  const dislikes = tastes?.dislikes ?? []
  for (const x of r.ingredients) {
    const i = x.ing
    if (i && banned.has(i.key)) return false
    const words = new Set(stems(x.name))
    if (dislikes.some((d) => mentions(words, d) || (i && matchIt(d)?.key === i.key))) return false
    if (!diet || diet === 'onnivora') continue
    if ((i && (MEAT.includes(i.cat) || i.key === 'lard' || i.key === 'gelatin')) || MEAT_WORDS.test(x.name)) return false
    if ((diet === 'vegetariana' || diet === 'vegana') && ((i && (i.cat === 'pesce' || i.key === 'sauce_fish' || i.key === 'sauce_oyster')) || FISH_WORDS.test(x.name))) return false
    if (diet === 'vegana' && i && (['latte', 'formaggi', 'uova'].includes(i.cat) || ['butter', 'honey', 'custard', 'chocolate_white', 'ice_cream'].includes(i.key))) return false
  }
  return true
}

/** scarto immediato dal solo nome, prima di aprire la ricetta: cibi non graditi e, se indicata, dieta */
const nameAllowed = (h: Hit, tastes: Tastes | null, diet?: Profile['diet']) => {
  const words = new Set(stems(h.name))
  if ((tastes?.dislikes ?? []).some((d) => mentions(words, d))) return false
  if (!diet || diet === 'onnivora') return true
  return !MEAT_WORDS.test(h.name) && !((diet === 'vegetariana' || diet === 'vegana') && FISH_WORDS.test(h.name))
}

/** cosa cercare sul sito per i gusti indicati */
export function tasteQueries(tastes: Tastes | null) {
  const foods = (tastes?.foods ?? []).map((f) => FOOD_TASTES.find((x) => x.v === f)?.q ?? f.toLowerCase())
  const cuisines = (tastes?.cuisines ?? []).filter((c) => c !== 'italiana').map((c) => CUISINES.find((x) => x.v === c)?.q ?? '')
  return [...new Set([...foods, ...cuisines].filter(Boolean))]
}

/** ricerche fatte anche al di fuori dei gusti, per variare le proposte */
const GENERAL = ['pasta', 'risotto', 'pollo', 'pesce', 'verdure', 'zuppa', 'insalata', 'legumi', 'uova', 'torta salata', 'patate', 'polpette', 'zucchine', 'gnocchi', 'dolci', 'secondi veloci']

/** le prime seguono i gusti, poi una dei gusti e una diversa */
function blend(liked: Hit[], rest: Hit[]) {
  const out = liked.slice(0, 4)
  for (let i = out.length, j = 0; i < liked.length || j < rest.length; i++, j++) {
    if (i < liked.length) out.push(liked[i])
    if (j < rest.length) out.push(rest[j])
  }
  return out
}

/** proposte del giorno: prima quelle dei gusti, poi mescolate ad altre; i nomi con cose non gradite sono esclusi */
export async function suggestions(tastes: Tastes | null, profile: Profile, day: string): Promise<Hit[]> {
  let seed = [...day].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7)
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  const some = (list: string[], n: number) =>
    list
      .map((q) => ({ q, s: rnd() }))
      .sort((a, b) => a.s - b.s)
      .slice(0, n)
      .map((x) => x.q)
  const mine = some(tasteQueries(tastes), 4)
  // fuori dai gusti non si cercano cose non gradite o escluse dalla dieta
  const usable = GENERAL.filter((q) => !mine.includes(q) && nameAllowed({ url: '', name: q, image: '' }, tastes, profile.diet))
  const queries = [...mine, ...some(usable, mine.length ? 3 : 6)]
  const results: PromiseSettledResult<Hit[]>[] = []
  await pool(
    queries.map((q, i) => ({ q, i })),
    3,
    async ({ q, i }) => {
      results[i] = (await Promise.allSettled([searchSites(q, day)]))[0]
    },
  )
  const lists = (from: number, to: number) => results.slice(from, to).flatMap((l) => (l.status === 'fulfilled' ? [l.value.filter((h) => nameAllowed(h, tastes, profile.diet))] : []))
  if (results.every((l) => l.status === 'rejected')) throw (results[0] as PromiseRejectedResult).reason
  const liked = interleave(lists(0, mine.length), 48)
  const seen = new Set(liked.map((h) => h.url))
  const rest = interleave(lists(mine.length, results.length), 96).filter((h) => !seen.has(h.url))
  return blend(liked, rest).slice(0, 96)
}

/** profilo o gusti escludono qualcosa: delle proposte vanno controllati anche gli ingredienti */
export const hasLimits = (profile: Profile, tastes: Tastes | null) => !!(tastes?.dislikes.length || profile.avoid?.length || (profile.diet && profile.diet !== 'onnivora'))

/**
 * Apre le ricette in ordine, poche alla volta, finché `enough` dice che bastano; di ciascuna dice se è adatta.
 * Una ricetta che non si riesce a leggere si scarta: non si sa cosa contiene.
 */
export async function checkHits(hits: Hit[], profile: Profile, tastes: Tastes | null, onResult: (url: string, ok: boolean) => void, enough: () => boolean) {
  let next = 0
  let read = 0
  let failed = 0
  let error: unknown
  await Promise.all(
    [0, 1, 2].map(async () => {
      // se non si legge nemmeno una pagina si smette: manca la rete o i siti non rispondono
      while (next < hits.length && !enough() && (read || failed < 6)) {
        const h = hits[next++]
        try {
          const r = await loadRecipe(h.url)
          read++
          onResult(h.url, allowed(r, profile, tastes))
        } catch (e) {
          failed++
          error = e
          onResult(h.url, false)
        }
      }
    }),
  )
  if (!read && failed >= 6) throw error
}

export async function searchByName(q: string, tastes: Tastes | null) {
  return (await searchSites(q)).filter((h) => nameAllowed(h, tastes)).slice(0, 60)
}

/* ---------- dispensa ---------- */

/** alimenti proposti per la dispensa */
export const COMMON = ['egg', 'pasta', 'rice', 'chicken_breast', 'tomato', 'onion', 'potato', 'cheese', 'tuna', 'milk', 'courgette', 'mince_beef'].map((k) => ingredient(k)!.name)

// avere un alimento copre anche le sue varianti
const GROUPS = [
  ['chicken', 'chicken_breast', 'chicken_thigh'],
  ['tomato', 'tomato_can', 'passata'],
  ['onion', 'red_onion'],
  ['lemon', 'lemon_juice', 'lemon_zest'],
  ['garlic', 'garlic_paste'],
  ['bread', 'bread_whole'],
  ['pasta', 'pasta_filled'],
  ['yogurt', 'yogurt_greek'],
]

/** risponde "questo ingrediente è tra gli alimenti indicati?" */
export function pantryTest(pantry: string[]) {
  const keys = new Set(pantry.flatMap((p) => matchIt(p)?.key ?? []))
  for (const g of GROUPS) if (g.some((k) => keys.has(k))) g.forEach((k) => keys.add(k))
  if (keys.has('egg')) ['egg_white', 'egg_yolk'].forEach((k) => keys.add(k))
  return (name: string, ing?: Ingredient) => {
    if (ing && keys.has(ing.key)) return true
    const words = new Set(stems(name))
    return pantry.some((p) => mentions(words, p))
  }
}

/** giorni che mancano alla scadenza (negativi = scaduto) */
export const daysLeft = (date: string, now = new Date()) => {
  const [y, m, d] = date.split('-').map(Number)
  return Math.round((new Date(y, m - 1, d).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000)
}
export const SOON_DAYS = 3
/** alimenti della dispensa da consumare per primi */
export const expiringSoon = (k: Kitchen) =>
  k.pantry
    .filter((p) => k.expiry[p] && daysLeft(k.expiry[p]) <= SOON_DAYS)
    .sort((a, b) => k.expiry[a].localeCompare(k.expiry[b]))

export interface Match {
  recipe: Recipe
  /** ingredienti coperti dalla dispensa */
  used: number
  /** alimenti in scadenza usati */
  soon: number
  /** cosa manca */
  missing: string[]
}

export const matchRecipe = (recipe: Recipe, pantry: string[], basics: boolean, soon: string[] = []): Match => {
  const have = pantryTest(pantry)
  const urgent = pantryTest(soon)
  let used = 0
  let hurry = 0
  const missing: string[] = []
  for (const x of recipe.ingredients) {
    if (have(x.name, x.ing)) {
      used++
      if (urgent(x.name, x.ing)) hurry++
    } else if (x.ing && (x.ing.key === 'water' || (basics && x.ing.base))) continue
    else if (/^acqua\b/i.test(x.name)) continue
    else missing.push(x.name)
  }
  return { recipe, used, soon: hurry, missing: [...new Set(missing)] }
}

/* ---------- ricerca con la dispensa ---------- */

export interface SearchResult {
  found: Match[]
  /** ricette esaminate e perché sono state scartate */
  seen: number
  overKcal: number
  overTime: number
  overMissing: number
}

/**
 * Cerca sul sito gli alimenti della dispensa (prima quelli in scadenza), apre al massimo 24 ricette
 * e tiene quelle che rispettano i limiti. `onUpdate` riceve i risultati man mano che arrivano.
 */
export async function searchWithPantry(k: Kitchen, profile: Profile, tastes: Tastes | null, onUpdate: (r: SearchResult) => void): Promise<SearchResult> {
  const soon = expiringSoon(k)
  const main = [...new Set([...soon, ...k.pantry])].filter((p) => !matchIt(p)?.base).slice(0, 4)
  const queries = main.length > 1 ? [`${main[0]} ${main[1]}`, ...main] : main
  const lists = await Promise.allSettled(queries.map((q) => searchSites(q)))
  const ok = lists.flatMap((l) => (l.status === 'fulfilled' ? [l.value.filter((h) => nameAllowed(h, tastes))] : []))
  if (!ok.length) throw (lists[0] as PromiseRejectedResult | undefined)?.reason ?? new RecipeError('rete')

  const res: SearchResult = { found: [], seen: 0, overKcal: 0, overTime: 0, overMissing: 0 }
  const liked = tasteQueries(tastes)
  const score = (m: Match) => m.soon * 12 + m.used * 5 - m.missing.length * 2 + liked.filter((q) => mentions(new Set(stems(m.recipe.name)), q)).length * 4
  let failed = 0
  const hits = interleave(ok, 24)
  await pool(hits, 3, async (h) => {
    let r: Recipe
    try {
      r = await loadRecipe(h.url)
    } catch {
      failed++
      return
    }
    if (!allowed(r, profile, tastes)) return
    res.seen++
    const m = matchRecipe(r, k.pantry, k.basics, soon)
    const kcal = r.per.kcal > k.maxKcal
    const time = k.maxMin > 0 && r.minutes > k.maxMin
    const miss = k.maxMissing >= 0 && m.missing.length > k.maxMissing
    if (kcal) res.overKcal++
    if (time) res.overTime++
    if (miss) res.overMissing++
    if (kcal || time || miss) return
    res.found = [...res.found, { ...m, recipe: { ...r, image: r.image || h.image } }].sort((a, b) => score(b) - score(a))
    onUpdate({ ...res })
  })
  if (hits.length && failed === hits.length) throw new RecipeError('sito')
  return { ...res }
}

/* ---------- porzioni, diario, spesa ---------- */

/** quantità riportata a un diverso numero di porzioni: "320 g" × ¼ → "80 g" */
export function scaleQty(qty: string, k: number): string {
  if (Math.abs(k - 1) < 1e-9) return qty
  return qty.replace(/(\d+)\s*\/\s*(\d+)|\d+([.,]\d+)?|[½¼¾]/g, (m, a, b) => {
    const v = a ? Number(a) / Number(b) : m === '½' ? 0.5 : m === '¼' ? 0.25 : m === '¾' ? 0.75 : Number(m.replace(',', '.'))
    const x = v * k
    const round = x >= 10 ? Math.round(x) : x >= 1 ? Math.round(x * 2) / 2 : Math.max(0.25, Math.round(x * 4) / 4)
    return String(round).replace('.', ',')
  })
}

export const recipeFood = (r: Recipe): Food => {
  const per100 = { ...r.per }
  for (const key of Object.keys(per100) as (keyof Nutr)[]) per100[key] = (r.per[key]! / r.grams) * 100
  const site = siteOf(r.url) ?? SITES.gz
  return {
    id: `${site.id}:${r.url.replace(/\.html$|\/$/, '').split('/').pop()}`,
    name: r.name,
    brand: r.fromSite ? site.name : `${site.name}, valori stimati`,
    cat: 'piatti',
    per100,
    portions: [{ label: 'Porzione', g: r.grams }],
    source: 'custom',
    image: r.image || undefined,
  }
}

/** quantità leggibile di un alimento da comprare */
export function fmtAmount(grams: number, i?: Ingredient): string {
  if (grams <= 0) return ''
  if (grams < 1) return 'q.b.'
  if (i?.key === 'egg') {
    const n = Math.round((grams / i.piece) * 2) / 2
    if (n >= 0.5) return `${String(n).replace('.', ',')} ${n === 1 ? 'uovo' : 'uova'}`
  }
  const v = grams < 10 ? Math.round(grams * 2) / 2 : grams < 100 ? Math.round(grams) : Math.round(grams / 5) * 5
  return v >= 1000 ? `${(v / 1000).toLocaleString('it-IT', { maximumFractionDigits: 2 })} kg` : `${String(v).replace('.', ',')} g`
}

export const toPlanned = (r: Recipe, servings: number): PlannedRecipe => ({
  id: r.url,
  name: r.name,
  servings,
  items: r.ingredients.map((x) => ({ key: x.ing?.key, name: x.ing?.name || x.name, grams: x.grams / r.servings })),
})

export interface ShopItem {
  id: string
  name: string
  /** grammi necessari (0 = non quantificato) */
  grams: number
  ing?: Ingredient
  /** da dove viene */
  from: string[]
}

export const shopId = (it: { key?: string; name: string }) => it.key ?? 'x:' + norm(it.name)

/** lista della spesa: ingredienti mancanti delle ricette pianificate, alimenti quasi finiti e voci a mano */
export function shoppingList(k: Kitchen): ShopItem[] {
  // un alimento quasi finito va ricomprato anche se risulta in dispensa
  const have = pantryTest(k.pantry.filter((p) => !k.low.includes(p)))
  const out = new Map<string, ShopItem>()
  const add = (id: string, name: string, grams: number, from: string, ing?: Ingredient) => {
    const cur = out.get(id) ?? { id, name, grams: 0, ing, from: [] }
    cur.grams += grams
    if (!cur.from.includes(from)) cur.from.push(from)
    out.set(id, cur)
  }
  for (const p of k.planned)
    for (const it of p.items) {
      const i = it.key ? ingredient(it.key) : undefined
      if (have(it.name, i) || (i && (i.key === 'water' || (k.basics && i.base))) || /^acqua\b/i.test(it.name)) continue
      add(shopId(it), it.name, it.grams * p.servings, p.name, i)
    }
  for (const name of k.low) {
    const i = matchIt(name)
    add(i?.key ?? 'x:' + norm(name), name, 0, 'Quasi esaurito', i)
  }
  for (const m of k.manual) add(m.id, m.name, 0, 'Aggiunta manuale')
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name, 'it'))
}

/** toglie una voce dalla lista, da qualunque parte arrivi */
export function removeFromList(k: Kitchen, id: string): Partial<Kitchen> {
  return {
    manual: k.manual.filter((m) => m.id !== id),
    low: k.low.filter((name) => (matchIt(name)?.key ?? 'x:' + norm(name)) !== id),
    planned: k.planned.map((p) => ({ ...p, items: p.items.filter((it) => shopId(it) !== id) })),
    checked: k.checked.filter((x) => x !== id),
  }
}
