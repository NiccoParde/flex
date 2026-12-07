/**
 * Ricette con quello che hai in casa. Ricette e foto da TheMealDB (servono la rete);
 * tempo, porzioni e valori nutrizionali sono stime di Flex (TheMealDB non li fornisce).
 */
import { INGREDIENTS } from './recipe-data'
import type { Food, Nutr } from './types'

export interface Ingredient {
  key: string
  name: string
  aliases: string
  re: RegExp
  cat: string
  density: number
  piece: number
  queries: string[]
  /** scorta di base (sale, olio, spezie, farina…) */
  base: boolean
  n: Nutr
}

export const ING: Ingredient[] = INGREDIENTS.map(([key, name, aliases, re, cat, density, piece, queries, base, v]) => ({
  key,
  name,
  aliases,
  re: new RegExp(re, 'i'),
  cat,
  density,
  piece,
  queries: queries ? queries.split(',') : [],
  base: !!base,
  n: { kcal: v[0], p: v[1], c: v[2], f: v[3], fib: v[4], sug: v[5], sat: v[6], salt: v[7] },
}))
const BY_KEY = new Map(ING.map((i) => [i.key, i]))
export const ingredient = (key: string) => BY_KEY.get(key)
export const matchIngredient = (en: string) => ING.find((i) => i.re.test(en.trim()))

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/** alimenti che si possono mettere in dispensa */
export function findPantry(q: string, skip: string[]) {
  const s = norm(q.trim())
  if (!s) return []
  const rank = (i: Ingredient) => {
    const words = [i.name, ...i.aliases.split(',')].map(norm).filter(Boolean)
    if (words.some((w) => w.startsWith(s))) return 0
    return words.some((w) => w.includes(s)) ? 1 : 9
  }
  return ING.filter((i) => i.name && !skip.includes(i.key) && rank(i) < 9)
    .sort((a, b) => rank(a) - rank(b) || a.name.length - b.name.length)
    .slice(0, 8)
}

export const COMMON = ['egg', 'pasta', 'rice', 'chicken_breast', 'tomato', 'onion', 'potato', 'cheese', 'tuna', 'milk', 'courgette', 'mince_beef']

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
export const covered = (pantry: string[]) => {
  const out = new Set(pantry)
  for (const g of GROUPS) if (g.some((k) => pantry.includes(k))) g.forEach((k) => out.add(k))
  if (out.has('egg')) ['egg_white', 'egg_yolk'].forEach((k) => out.add(k))
  return out
}

/* ---------- misure inglesi → grammi ---------- */

const FRACTIONS: Record<string, string> = { '½': ' 1/2', '¼': ' 1/4', '¾': ' 3/4', '⅓': ' 1/3', '⅔': ' 2/3', '⅛': ' 1/8' }

const cleanNumbers = (s: string) =>
  s
    .toLowerCase()
    .replace(/[½¼¾⅓⅔⅛]/g, (c) => FRACTIONS[c])
    .replace(/(\d+)\s+(\d+)\/(\d+)/g, (_, a, b, c) => String(Number(a) + Number(b) / Number(c)))
    .replace(/(\d+)\/(\d+)/g, (_, a, b) => String(Number(a) / Number(b)))
    .replace(/(\d),(\d)/g, '$1.$2')
    .trim()

export function gramsOf(measure: string, i: Ingredient): number {
  const s = cleanNumbers(measure)
  // "2 x 400g" → 800 g
  const times = s.match(/([\d.]+)\s*x\s*([\d.]+)\s*(kg|g|ml)/)
  if (times) return Number(times[1]) * Number(times[2]) * (times[3] === 'kg' ? 1000 : 1)
  // "1 (12 oz.)": quante confezioni e, tra parentesi, quanto pesa ciascuna
  const pack = s.match(/^([\d.]+)?[^(]*\(\s*([\d.]+)[\s-]*(oz|ounce|g|ml)/)
  if (pack) return Number(pack[1] ?? 1) * Number(pack[2]) * (pack[3] === 'oz' || pack[3] === 'ounce' ? 28.35 : 1)

  const nums = s.match(/([\d.]+)(?:\s*(?:-|–|to)\s*([\d.]+))?/)
  const q = nums ? (nums[2] ? (Number(nums[1]) + Number(nums[2])) / 2 : Number(nums[1])) : 1
  const has = (re: RegExp) => re.test(s)
  const ml = (v: number) => v * i.density

  if (has(/\d\s*kg\b|\bkilo/)) return q * 1000
  if (has(/\d\s*(g|gr|gm|grams?|gms)\b/)) return q
  if (has(/\d\s*mg\b/)) return q / 1000
  if (has(/fl\.?\s*oz/)) return ml(q * 29.6)
  if (has(/\d\s*(ml|millilit)/)) return ml(q)
  if (has(/\d\s*cl\b/)) return ml(q * 10)
  if (has(/\d\s*dl\b/)) return ml(q * 100)
  if (has(/\d\s*(l|lt|litres?|liters?)\b/)) return ml(q * 1000)
  if (has(/\d\s*(oz|ounces?)\b/)) return q * 28.35
  if (has(/\b(lb|lbs|pounds?)\b|\d\s*lbs?\b/)) return q * 453.6
  if (has(/pint/)) return ml(q * 568)
  if (has(/quart/)) return ml(q * 946)
  if (has(/\bcups?\b/)) return ml(q * 240)
  if (has(/\b(tbsp?s?|tbls|tblsps?|tablespoons?|tbspn)\b|\d\s*tbs/)) return ml(q * 15)
  if (has(/\b(tsps?|teaspoons?)\b|\d\s*tsp/)) return ml(q * 5)
  if (has(/clove/)) return q * 5
  if (has(/\b(cans?|tins?)\b/)) return q * 400
  if (has(/\bjar\b/)) return q * 300
  if (has(/\b(pack|packet|package)\b/)) return q * 250
  if (has(/\bbag\b/)) return q * 200
  if (has(/pinch|dash/)) return q * 0.5
  if (has(/handful/)) return q * 30
  if (has(/bunch/)) return q * (i.cat === 'verdura' && i.density < 0.3 ? 30 : 80)
  if (has(/sprig/)) return q * 2
  if (has(/knob/)) return q * 15
  if (has(/drizzle|splash|glug/)) return q * 12
  if (has(/rasher/)) return q * 25
  if (has(/slice/)) return q * Math.min(35, Math.max(10, i.piece * 0.25))
  if (has(/fillet/)) return q * 150
  if (has(/\b(leaf|leaves)\b/)) return q * 0.5
  if (has(/juice of/)) return q * 35
  if (has(/zest of/)) return q * 4
  if (has(/head/)) return q * Math.max(40, i.piece)
  if (has(/to taste|to serve|garnish|sprinkl|topping|for frying|to glaze|as required|for greas|dusting|to fry/) && !nums) {
    if (i.cat === 'oli') return 12
    if (i.cat === 'salse' || i.cat === 'altro') return 2
    return i.cat === 'verdura' || i.cat === 'formaggi' ? 20 : 40
  }
  if (has(/large|big/)) return q * i.piece * 1.3
  if (has(/small/)) return q * i.piece * 0.7
  // solo un numero: pochi = pezzi, tanti = grammi
  if (nums) return q > 20 ? q : q * i.piece
  return i.piece
}

/* ---------- ricetta ---------- */

export interface RecipeIng {
  en: string
  measure: string
  grams: number
  ing?: Ingredient
}

export interface Recipe {
  id: string
  name: string
  image: string
  area: string
  category: string
  instructions: string
  ingredients: RecipeIng[]
  minutes: number
  /** porzioni stimate */
  servings: number
  /** valori di tutta la ricetta */
  total: Required<Nutr>
  /** peso degli ingredienti (senza acqua) */
  grams: number
}

export function estimateMinutes(instructions: string, nIng: number) {
  const t = cleanNumbers(instructions)
  let sum = 0
  for (const m of t.matchAll(/([\d.]+)(?:\s*(?:-|–|—|to|or)\s*([\d.]+))?\s*(hours?|hrs?\b|minutes?|mins?\b)/g)) {
    const v = Number(m[2] ?? m[1])
    sum += m[3].startsWith('h') ? v * 60 : v
  }
  sum += (t.match(/half an hour/g)?.length ?? 0) * 30
  sum += (t.match(/(?<!half )\ban hour\b/g)?.length ?? 0) * 60
  sum += (t.match(/(a few|a couple of) minutes/g)?.length ?? 0) * 3
  if (t.includes('overnight')) sum += 480
  const prep = 8 + Math.round(nIng * 1.2)
  const total = sum ? sum + prep : prep + 12 + (/oven|bake|roast/.test(t) ? 25 : 0)
  return Math.round(total / 5) * 5
}

const SERVING_G: Record<string, number> = { Dessert: 140, Side: 220, Starter: 200, Breakfast: 280 }
const LIQUID = new Set(['water', 'stock'])
const DRY = new Set(['pasta', 'pasta_filled', 'rice', 'noodles_egg', 'lentils', 'quinoa', 'bulgur', 'gnocchi', 'oats', 'semolina', 'corn_flour'])

export function parseRecipe(m: Record<string, string | null>): Recipe {
  const ingredients: RecipeIng[] = []
  for (let n = 1; n <= 20; n++) {
    const en = (m[`strIngredient${n}`] ?? '').trim()
    if (!en) continue
    const measure = (m[`strMeasure${n}`] ?? '').trim()
    const ing = matchIngredient(en)
    let grams = ing ? gramsOf(measure, ing) : 0
    // l'olio per friggere resta quasi tutto in padella
    if (ing?.cat === 'oli' && grams > 120) grams = grams * 0.15
    ingredients.push({ en, measure, grams: Math.round(grams * 10) / 10, ing })
  }
  const total: Required<Nutr> = { kcal: 0, p: 0, c: 0, f: 0, fib: 0, sug: 0, sat: 0, salt: 0 }
  let grams = 0
  let size = 0
  for (const x of ingredients) {
    if (!x.ing) continue
    const k = x.grams / 100
    for (const key of Object.keys(total) as (keyof Nutr)[]) total[key] += (x.ing.n[key] ?? 0) * k
    if (x.ing.key !== 'water') grams += x.grams
    // per stimare le porzioni: il secco in cottura cresce, i liquidi di cottura non contano
    if (!LIQUID.has(x.ing.key)) size += x.grams * (DRY.has(x.ing.key) ? 2.3 : 1)
  }
  const category = m.strCategory ?? ''
  const servings = Math.min(12, Math.max(1, Math.round(size / (SERVING_G[category] ?? 400))))
  const instructions = (m.strInstructions ?? '').trim()
  return {
    id: m.idMeal!,
    name: m.strMeal!,
    image: m.strMealThumb ?? '',
    area: m.strArea ?? m.strCountry ?? '',
    category,
    instructions,
    ingredients,
    minutes: estimateMinutes(instructions, ingredients.length),
    servings,
    total,
    grams,
  }
}

export const perServing = (r: Recipe, servings = r.servings): Required<Nutr> => {
  const out = { ...r.total }
  for (const k of Object.keys(out) as (keyof Nutr)[]) out[k] = r.total[k]! / servings
  return out
}

export const recipeFood = (r: Recipe, servings: number): Food => {
  const per100 = perServing(r, r.grams / 100)
  return {
    id: `mealdb:${r.id}`,
    name: r.name,
    brand: 'Ricetta, valori stimati',
    cat: 'piatti',
    per100,
    portions: [{ label: '1 porzione', g: Math.round(r.grams / servings) }],
    source: 'custom',
    image: r.image ? `${r.image}/small` : undefined,
  }
}

export interface Match {
  recipe: Recipe
  /** alimenti della tua dispensa usati */
  used: number
  /** cosa manca (nomi italiani) */
  missing: string[]
}

export const matchRecipe = (recipe: Recipe, pantry: string[], basics: boolean): Match => {
  const have = covered(pantry)
  const used = new Set<string>()
  const missing: string[] = []
  for (const x of recipe.ingredients) {
    const i = x.ing
    if (i && have.has(i.key)) used.add(i.key)
    else if (i && (i.key === 'water' || (basics && i.base))) continue
    else missing.push(i?.name || x.en)
  }
  return { recipe, used: used.size, missing: [...new Set(missing)] }
}

/* ---------- rete ---------- */

const API = 'https://www.themealdb.com/api/json/v1/1/'
const cache = new Map<string, Promise<Record<string, string | null>[]>>()

function meals(path: string) {
  let p = cache.get(path)
  if (!p) {
    p = fetch(API + path, { signal: AbortSignal.timeout(15000) }).then(async (r) => {
      if (!r.ok) throw new Error('rete')
      return ((await r.json()) as { meals: Record<string, string | null>[] | null }).meals ?? []
    })
    cache.set(path, p)
    p.catch(() => cache.delete(path))
  }
  return p
}

async function pool<T, R>(items: T[], size: number, fn: (x: T) => Promise<R>, onStep?: (done: number) => void) {
  const out: R[] = []
  let next = 0
  let done = 0
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        out[i] = await fn(items[i])
        onStep?.(++done)
      }
    }),
  )
  return out
}

export interface SearchOptions {
  pantry: string[]
  basics: boolean
  maxKcal: number
  /** minuti disponibili (0 = senza limite) */
  maxMin: number
  /** quanti ingredienti al massimo si possono comprare (-1 = quanti serve) */
  maxMissing: number
}

export interface SearchResult {
  found: Match[]
  /** ricette esaminate e perché sono state scartate */
  seen: number
  overKcal: number
  overTime: number
  overMissing: number
}

export async function searchRecipes(o: SearchOptions, onProgress?: (done: number, total: number) => void): Promise<SearchResult> {
  const queries = o.pantry.flatMap((k) => {
    const i = ingredient(k)
    // le scorte di base sono in quasi tutte le ricette: non si cercano
    return i && !i.base ? i.queries.slice(0, 3).map((q) => ({ k, q })) : []
  })
  const hits = new Map<string, Set<string>>()
  await pool(queries.slice(0, 30), 6, async ({ k, q }) => {
    for (const m of await meals(`filter.php?i=${encodeURIComponent(q.toLowerCase().replace(/ /g, '_'))}`)) {
      const set = hits.get(m.idMeal!) ?? new Set<string>()
      set.add(k)
      hits.set(m.idMeal!, set)
    }
  })
  // prima le ricette che usano più cose tue; a parità, ordine casuale per variare
  const ids = [...hits.entries()]
    .map(([id, set]) => ({ id, score: set.size + Math.random() * 0.5 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 60)
    .map((x) => x.id)

  const recipes = await pool(
    ids,
    8,
    async (id) => {
      const [m] = await meals(`lookup.php?i=${id}`)
      return m ? parseRecipe(m) : null
    },
    (done) => onProgress?.(done, ids.length),
  )

  const res: SearchResult = { found: [], seen: 0, overKcal: 0, overTime: 0, overMissing: 0 }
  for (const r of recipes) {
    if (!r || r.total.kcal <= 0) continue
    res.seen++
    const m = matchRecipe(r, o.pantry, o.basics)
    const kcal = r.total.kcal / r.servings > o.maxKcal
    const time = o.maxMin > 0 && r.minutes > o.maxMin
    const miss = o.maxMissing >= 0 && m.missing.length > o.maxMissing
    if (kcal) res.overKcal++
    if (time) res.overTime++
    if (miss) res.overMissing++
    if (!kcal && !time && !miss) res.found.push(m)
  }
  res.found.sort((a, b) => a.missing.length - b.missing.length || b.used - a.used || a.recipe.minutes - b.recipe.minutes)
  return res
}
