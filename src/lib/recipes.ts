/**
 * Ricette: ricettario offline (Wikibooks, italiano e inglese) più TheMealDB quando c'è rete.
 * Tempo, porzioni, peso e valori nutrizionali sono stime di Flex.
 * Gli ingredienti di una ricetta sono riferiti alla sua resa; nell'app si mostrano per le porzioni scelte.
 */
import { cookedGrams, estimateMinutes, estimateYield, gramsOf, ING, ingredient, matchIngredient, totalsOf, type Ingredient } from './ingredients'
import type { Kitchen, PlannedRecipe, Tastes } from '../store'
import type { Food, Nutr, Profile } from './types'

export { ING, ingredient, type Ingredient }

export interface RecipeIng {
  /** come è scritto nella ricetta, senza la quantità */
  text: string
  /** grammi per l'intera resa */
  grams: number
  ing?: Ingredient
}

export interface Recipe {
  id: string
  src: 'wbi' | 'wbe' | 'mealdb'
  name: string
  image: string
  course: string
  cuisine: string
  minutes: number
  /** porzioni che escono con le quantità della ricetta */
  servings: number
  ingredients: RecipeIng[]
  steps: string[]
  /** valori di tutta la resa */
  total: Required<Nutr>
  /** peso stimato del piatto pronto, tutta la resa */
  cooked: number
}

export const MAX_SERVINGS = 12

export const CUISINES: { v: string; label: string }[] = [
  { v: 'italiana', label: 'Italiana' },
  { v: 'mediterranea', label: 'Mediterranea' },
  { v: 'francese', label: 'Francese' },
  { v: 'spagnola', label: 'Spagnola' },
  { v: 'greca', label: 'Greca' },
  { v: 'britannica', label: 'Britannica' },
  { v: 'tedesca', label: 'Tedesca' },
  { v: 'europea', label: 'Altre europee' },
  { v: 'mediorientale', label: 'Mediorientale' },
  { v: 'indiana', label: 'Indiana' },
  { v: 'asiatica', label: 'Asiatica' },
  { v: 'latina', label: 'Latinoamericana' },
  { v: 'americana', label: 'Anglosassone' },
]
const EUROPEAN = new Set(['italiana', 'mediterranea', 'francese', 'spagnola', 'greca', 'britannica', 'tedesca', 'europea'])

export const FOOD_TASTES: { v: string; label: string }[] = [
  { v: 'pasta', label: 'Pasta' },
  { v: 'riso', label: 'Riso e cereali' },
  { v: 'carne', label: 'Carne rossa' },
  { v: 'pollo', label: 'Carni bianche' },
  { v: 'pesce', label: 'Pesce' },
  { v: 'verdure', label: 'Verdure' },
  { v: 'legumi', label: 'Legumi' },
  { v: 'formaggi', label: 'Formaggi' },
  { v: 'uova', label: 'Uova' },
  { v: 'zuppe', label: 'Zuppe' },
  { v: 'dolci', label: 'Dolci' },
  { v: 'piccante', label: 'Piccante' },
]

export const COURSE_LABEL: Record<string, string> = {
  antipasto: 'Antipasto',
  primo: 'Primo piatto',
  secondo: 'Secondo piatto',
  contorno: 'Contorno',
  zuppa: 'Zuppa',
  dolce: 'Dolce',
  pane: 'Pane e lievitati',
  colazione: 'Colazione',
  salsa: 'Salsa',
  altro: 'Piatto',
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/* ---------- dispensa ---------- */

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

/* ---------- valori ---------- */

export const perServing = (r: Recipe): Required<Nutr> => {
  const out = { ...r.total }
  for (const k of Object.keys(out) as (keyof Nutr)[]) out[k] = r.total[k]! / r.servings
  return out
}
export const portionGrams = (r: Recipe) => Math.max(1, Math.round(r.cooked / r.servings))

export const recipeFood = (r: Recipe): Food => {
  const k = r.cooked > 0 ? 100 / r.cooked : 0
  const per100 = { ...r.total }
  for (const key of Object.keys(per100) as (keyof Nutr)[]) per100[key] = r.total[key]! * k
  return {
    id: r.id,
    name: r.name,
    brand: 'Ricetta, valori stimati',
    cat: 'piatti',
    per100,
    portions: [{ label: 'Porzione', g: portionGrams(r) }],
    source: 'custom',
    image: r.image || undefined,
  }
}

/** quantità leggibile per un ingrediente */
export function fmtAmount(grams: number, i?: Ingredient): string {
  if (!i || grams <= 0) return ''
  if (grams < 1) return 'q.b.'
  if (i.key === 'egg') {
    const n = Math.round((grams / i.piece) * 2) / 2
    if (n >= 0.5) return `${String(n).replace('.', ',')} ${n === 1 ? 'uovo' : 'uova'}`
  }
  const v = grams < 10 ? Math.round(grams * 2) / 2 : grams < 100 ? Math.round(grams) : Math.round(grams / 5) * 5
  return v >= 1000 ? `${(v / 1000).toLocaleString('it-IT', { maximumFractionDigits: 2 })} kg` : `${String(v).replace('.', ',')} g`
}

const QTY_IT = /^(circa |ca\.? )?((\d+([.,/]\d+)?|[½¼¾⅓⅔]|un|uno|una|mezzo|mezza|due|tre|quattro|qualche)(\s*[-/–]\s*\d+([.,]\d+)?)?\s*)?((kg|g|gr|grammi|ml|cl|dl|l|litri?|etti?|cucchiain[oi]|cucchiai[oa]?|bicchier[ei]|tazz(a|e|ina|ine)|spicch[io]|pizzic[oh]i?|bustin[ae]|mazzett[oi]|fett[ae]|scatol[ae]|confezion[ei])\b\.?\s*)?(di |d['’])?/i
const QTY_EN = /^((about |approximately )?([\d½¼¾⅓⅔⅛.,/–-]+\s*)+)?((kg|g|ml|l|cups?|tbsps?|tsps?|tablespoons?|teaspoons?|oz|ounces?|lbs?|pounds?|cloves?|cans?|slices?|pinch(es)?)\b\.?\s*)?(of )?/i
const stripQty = (line: string, lang: 'it' | 'en') => {
  const s = line.replace(lang === 'it' ? QTY_IT : QTY_EN, '').replace(/^\([^)]*\)\s*/, '').trim()
  const t = s.length > 1 ? s : line
  return t[0].toUpperCase() + t.slice(1)
}

/* ---------- ricettario offline ---------- */

type Row = [id: string, name: string, course: string, cuisine: string, minutes: number, servings: number, image: string, ing: [string, number, string][], steps: string[]]

const wiki = (id: string) => (id.startsWith('wbi:') ? 'https://it.wikibooks.org/wiki/' : 'https://en.wikibooks.org/wiki/')
const wikiTitle = (id: string) => (id.startsWith('wbi:') ? 'Libro di cucina/Ricette/' : 'Cookbook:') + id.slice(4)
export const sourceUrl = (r: Recipe) => (r.src === 'mealdb' ? 'https://www.themealdb.com/meal/' + r.id.slice(7) : wiki(r.id) + encodeURI(wikiTitle(r.id).replace(/ /g, '_')))
export const sourceLabel = (r: Recipe) => (r.src === 'mealdb' ? 'TheMealDB' : r.src === 'wbi' ? 'Wikibooks · Libro di cucina' : 'Wikibooks · Cookbook (in inglese)')

function fromRow([id, name, course, cuisine, minutes, servings, image, ing, steps]: Row): Recipe {
  const lang = id.startsWith('wbi:') ? 'it' : 'en'
  const ingredients = ing.map(([key, grams, text]) => ({ text: stripQty(text, lang), grams, ing: key ? ingredient(key) : undefined }))
  return {
    id,
    src: lang === 'it' ? 'wbi' : 'wbe',
    name,
    image: image ? `${wiki(id)}Special:FilePath/${encodeURIComponent(image)}?width=480` : '',
    course,
    cuisine,
    minutes,
    servings,
    ingredients,
    steps,
    total: totalsOf(ingredients),
    cooked: cookedGrams(ingredients),
  }
}

let book: Promise<Recipe[]> | null = null
export function loadBook(): Promise<Recipe[]> {
  book ??= fetch(import.meta.env.BASE_URL + 'recipes/book.json')
    .then((r) => {
      if (!r.ok) throw new Error('ricettario ' + r.status)
      return r.json() as Promise<{ recipes: Row[] }>
    })
    .then((j) => j.recipes.map(fromRow))
  book.catch(() => (book = null))
  return book
}

/* ---------- TheMealDB ---------- */

const AREA: Record<string, string> = {
  Italian: 'italiana', French: 'francese', Spanish: 'spagnola', Greek: 'greca', British: 'britannica', Irish: 'britannica',
  Polish: 'europea', Russian: 'europea', Ukrainian: 'europea', Dutch: 'europea', Croatian: 'europea', Portuguese: 'europea', Norwegian: 'europea',
  Indian: 'indiana', Chinese: 'asiatica', Japanese: 'asiatica', Thai: 'asiatica', Vietnamese: 'asiatica', Malaysian: 'asiatica', Filipino: 'asiatica',
  Mexican: 'latina', Jamaican: 'latina', Argentinian: 'latina', Uruguayan: 'latina', Venezuelan: 'latina',
  American: 'americana', Canadian: 'americana', Australian: 'americana',
  Turkish: 'mediorientale', Moroccan: 'mediorientale', Egyptian: 'mediorientale', Tunisian: 'mediorientale', 'Saudi Arabian': 'mediorientale', Syrian: 'mediorientale', Kenyan: 'mediorientale', Algerian: 'mediorientale',
}
const COURSE: Record<string, string> = { Dessert: 'dolce', Side: 'contorno', Starter: 'antipasto', Breakfast: 'colazione', Pasta: 'primo', Soup: 'zuppa' }

export function parseMeal(m: Record<string, string | null>): Recipe {
  const ingredients: RecipeIng[] = []
  for (let n = 1; n <= 20; n++) {
    const en = (m[`strIngredient${n}`] ?? '').trim()
    if (!en) continue
    const measure = (m[`strMeasure${n}`] ?? '').trim()
    const ing = matchIngredient(en)
    let grams = ing ? gramsOf(measure, ing) : 0
    // l'olio per friggere resta quasi tutto in padella
    if (ing?.cat === 'oli' && grams > 120) grams *= 0.15
    ingredients.push({ text: ing?.name || en, grams: Math.round(grams * 10) / 10, ing })
  }
  const course = COURSE[m.strCategory ?? ''] ?? 'secondo'
  const cooked = cookedGrams(ingredients)
  const text = (m.strInstructions ?? '').trim()
  return {
    id: `mealdb:${m.idMeal}`,
    src: 'mealdb',
    name: m.strMeal!,
    image: m.strMealThumb ? `${m.strMealThumb}/medium` : '',
    course,
    cuisine: AREA[m.strArea ?? ''] ?? '',
    minutes: estimateMinutes(text, ingredients.length),
    servings: estimateYield(cooked, course),
    ingredients,
    steps: text.split(/\r?\n+/).map((p) => p.trim()).filter((p) => p.length > 2 && !/^step \d+$/i.test(p)),
    total: totalsOf(ingredients),
    cooked,
  }
}

const API = 'https://www.themealdb.com/api/json/v1/1/'
const cache = new Map<string, Promise<Record<string, string | null>[]>>()

function meals(path: string) {
  let p = cache.get(path)
  if (!p) {
    p = fetch(API + path, { signal: AbortSignal.timeout(12000) }).then(async (r) => {
      if (!r.ok) throw new Error('rete')
      return ((await r.json()) as { meals: Record<string, string | null>[] | null }).meals ?? []
    })
    cache.set(path, p)
    p.catch(() => cache.delete(path))
  }
  return p
}

async function pool<T, R>(items: T[], size: number, fn: (x: T) => Promise<R>) {
  const out: R[] = []
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        out[i] = await fn(items[i])
      }
    }),
  )
  return out
}

/** ricette con foto da TheMealDB per gli alimenti scelti (al massimo 40) */
async function onlineRecipes(pantry: string[]): Promise<Recipe[]> {
  const queries = pantry.flatMap((k) => {
    const i = ingredient(k)
    // le scorte di base sono in quasi tutte le ricette: non si cercano
    return i && !i.base ? i.queries.slice(0, 2) : []
  })
  const hits = new Map<string, number>()
  await pool(queries.slice(0, 16), 6, async (q) => {
    for (const m of await meals(`filter.php?i=${encodeURIComponent(q.toLowerCase().replace(/ /g, '_'))}`)) hits.set(m.idMeal!, (hits.get(m.idMeal!) ?? 0) + 1)
  })
  const ids = [...hits].sort((a, b) => b[1] - a[1] || Math.random() - 0.5).slice(0, 40)
  const found = await pool(ids, 8, async ([id]) => {
    const [m] = await meals(`lookup.php?i=${id}`)
    return m ? parseMeal(m) : null
  })
  return found.filter((r): r is Recipe => !!r && r.total.kcal > 0)
}

/* ---------- gusti, dieta, intolleranze ---------- */

const PASTA = new Set(['pasta', 'pasta_filled', 'noodles_egg', 'gnocchi'])
const GRAIN = new Set(['rice', 'bulgur', 'quinoa', 'oats', 'corn_flour', 'semolina'])
const SPICY = new Set(['chili', 'chili_flakes', 'sauce_hot', 'curry_paste'])

export function tagsOf(r: Recipe): Set<string> {
  const t = new Set<string>()
  let veg = 0
  for (const x of r.ingredients) {
    const i = x.ing
    if (!i) continue
    if (PASTA.has(i.key)) t.add('pasta')
    if (GRAIN.has(i.key)) t.add('riso')
    if (i.cat === 'carne' || i.cat === 'salumi') t.add('carne')
    if (i.cat === 'pollame') t.add('pollo')
    if (i.cat === 'pesce') t.add('pesce')
    if (i.cat === 'legumi') t.add('legumi')
    if (i.cat === 'formaggi' && x.grams / r.servings > 20) t.add('formaggi')
    if (i.key.startsWith('egg') && i.key !== 'eggplant') t.add('uova')
    if (i.cat === 'verdura') veg += x.grams
    if (SPICY.has(i.key)) t.add('piccante')
  }
  if (veg / r.servings > 120) t.add('verdure')
  if (r.course === 'dolce') t.add('dolci')
  if (r.course === 'zuppa') t.add('zuppe')
  return t
}

const MEAT = ['carne', 'salumi', 'pollame']
const AVOID_KEYS: Record<string, string[]> = {
  lattosio: ['butter', 'cream_double', 'cream_sour', 'cream_cheese', 'mascarpone', 'milk', 'milk_condensed', 'milk_evaporated', 'yogurt', 'yogurt_greek', 'ricotta', 'cottage', 'mozzarella', 'goat_cheese', 'brie', 'cheese', 'ice_cream', 'custard', 'chocolate_white', 'feta', 'blue_cheese'],
  glutine: ['pasta', 'pasta_filled', 'noodles_egg', 'gnocchi', 'bulgur', 'flour', 'semolina', 'bread', 'bread_whole', 'buns', 'pita', 'tortilla', 'breadcrumbs', 'pastry', 'biscuits', 'beer', 'sauce_soy', 'pretzel', 'egg_roll'],
  uova: ['egg', 'egg_white', 'egg_yolk', 'custard', 'sauce_garlic'],
  pesce: ['tuna', 'salmon', 'salmon_smoked', 'anchovy', 'sardines', 'cod_salt', 'prawns', 'squid', 'shellfish', 'fish', 'sauce_fish', 'sauce_oyster'],
  'frutta secca': ['almonds', 'walnuts', 'hazelnuts', 'pistachio', 'cashew', 'peanuts', 'peanut_butter', 'pine_nuts', 'flour_almond', 'chocolate_spread', 'marzipan'],
  soia: ['sauce_soy', 'tofu', 'milk_plant'],
}

/** false se la ricetta contiene qualcosa che dieta, intolleranze o gusti escludono */
export function allowed(r: Recipe, profile: Profile, tastes: Tastes | null) {
  const diet = profile.diet
  const banned = new Set([...(profile.avoid ?? []).flatMap((a) => AVOID_KEYS[a] ?? []), ...(tastes?.dislikes ?? [])])
  for (const x of r.ingredients) {
    const i = x.ing
    if (!i) {
      if ((diet === 'vegetariana' || diet === 'vegana') && /pollo|carne|prosciutto|pancetta|pesce|chicken|beef|pork|bacon|fish|meat|gelatin/i.test(x.text)) return false
      continue
    }
    if (banned.has(i.key)) return false
    if (!diet || diet === 'onnivora') continue
    if (MEAT.includes(i.cat) || i.key === 'lard' || i.key === 'gelatin') return false
    if ((diet === 'vegetariana' || diet === 'vegana') && (i.cat === 'pesce' || i.key === 'sauce_fish' || i.key === 'sauce_oyster')) return false
    if (diet === 'vegana' && (['latte', 'formaggi', 'uova'].includes(i.cat) || ['butter', 'honey', 'custard', 'chocolate_white', 'ice_cream'].includes(i.key))) return false
  }
  return true
}

/** quanto una ricetta corrisponde ai gusti: più alto = prima */
export function tasteScore(r: Recipe, tastes: Tastes | null) {
  const cuisines = tastes?.cuisines.length ? tastes.cuisines : ['italiana', 'mediterranea']
  let s = cuisines.includes(r.cuisine) ? 4 : EUROPEAN.has(r.cuisine) ? 1 : 0
  if (tastes?.foods.length) {
    const tags = tagsOf(r)
    s += Math.min(3, tastes.foods.filter((f) => tags.has(f)).length) * 2
  }
  return s
}

/* ---------- ricerca ---------- */

export interface Match {
  recipe: Recipe
  /** alimenti della dispensa usati */
  used: number
  /** alimenti in scadenza usati */
  soon: number
  /** cosa manca (nomi italiani) */
  missing: string[]
}

export const matchRecipe = (recipe: Recipe, pantry: string[], basics: boolean, soon: string[] = []): Match => {
  const have = covered(pantry)
  const urgent = covered(soon)
  const used = new Set<string>()
  const missing: string[] = []
  let hurry = 0
  for (const x of recipe.ingredients) {
    const i = x.ing
    if (i && have.has(i.key)) {
      used.add(i.key)
      if (urgent.has(i.key)) hurry++
    } else if (i && (i.key === 'water' || (basics && i.base))) continue
    else missing.push(i?.name || x.text)
  }
  return { recipe, used: used.size, soon: hurry, missing: [...new Set(missing)] }
}

export interface SearchResult {
  found: Match[]
  /** ricette esaminate e perché sono state scartate */
  seen: number
  overKcal: number
  overTime: number
  overMissing: number
  /** true se TheMealDB non ha risposto */
  offline: boolean
}

export async function searchRecipes(k: Kitchen, profile: Profile, tastes: Tastes | null): Promise<SearchResult> {
  let offline = false
  const [local, online] = await Promise.all([
    loadBook(),
    onlineRecipes(k.pantry).catch(() => {
      offline = true
      return [] as Recipe[]
    }),
  ])
  const real = new Set(k.pantry.filter((p) => !ingredient(p)?.base))
  const have = covered([...real])
  const soon = expiringSoon(k)
  const res: SearchResult = { found: [], seen: 0, overKcal: 0, overTime: 0, overMissing: 0, offline }
  const scored: { m: Match; score: number }[] = []
  for (const r of [...local, ...online]) {
    if (!r.ingredients.some((x) => x.ing && have.has(x.ing.key))) continue
    if (!allowed(r, profile, tastes)) continue
    res.seen++
    const m = matchRecipe(r, k.pantry, k.basics, soon)
    const kcal = r.total.kcal / r.servings > k.maxKcal
    const time = k.maxMin > 0 && r.minutes > k.maxMin
    const miss = k.maxMissing >= 0 && m.missing.length > k.maxMissing
    if (kcal) res.overKcal++
    if (time) res.overTime++
    if (miss) res.overMissing++
    if (kcal || time || miss) continue
    const score = tasteScore(r, tastes) * 6 + m.soon * 12 + m.used * 5 - m.missing.length * 2 + (r.image ? 2 : 0) + (r.src === 'wbi' ? 1 : 0)
    scored.push({ m, score })
  }
  res.found = scored.sort((a, b) => b.score - a.score || a.m.recipe.minutes - b.m.recipe.minutes).slice(0, 200).map((x) => x.m)
  return res
}

/** proposte in base ai gusti, diverse ogni giorno */
export async function suggestions(profile: Profile, tastes: Tastes | null, day: string, n = 6): Promise<Recipe[]> {
  const list = (await loadBook()).filter((r) => r.image && r.course !== 'altro' && allowed(r, profile, tastes))
  let seed = [...day].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7)
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  return list
    .map((r) => ({ r, s: tasteScore(r, tastes) + rnd() * 5 }))
    .sort((a, b) => b.s - a.s)
    .slice(0, n)
    .map((x) => x.r)
}

export async function searchByName(q: string, profile: Profile, tastes: Tastes | null): Promise<Recipe[]> {
  const words = norm(q.trim()).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  return (await loadBook())
    .filter((r) => words.every((w) => norm(r.name).includes(w)) && allowed(r, profile, tastes))
    .sort((a, b) => tasteScore(b, tastes) - tasteScore(a, tastes) || a.name.length - b.name.length)
    .slice(0, 60)
}

/* ---------- lista della spesa ---------- */

export const toPlanned = (r: Recipe, servings: number): PlannedRecipe => ({
  id: r.id,
  name: r.name,
  servings,
  items: r.ingredients.map((x) => ({ key: x.ing?.key, name: x.ing?.name || x.text, grams: x.grams / r.servings })),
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

/** lista della spesa: ingredienti mancanti delle ricette pianificate, alimenti quasi finiti e voci a mano */
export function shoppingList(k: Kitchen): ShopItem[] {
  // un alimento quasi finito va ricomprato anche se risulta in dispensa
  const have = covered(k.pantry.filter((p) => !k.low.includes(p)))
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
      if (i && (have.has(i.key) || i.key === 'water' || (k.basics && i.base))) continue
      add(i?.key ?? 'x:' + norm(it.name), it.name, it.grams * p.servings, p.name, i)
    }
  for (const key of k.low) {
    const i = ingredient(key)
    if (i) add(i.key, i.name, 0, 'Quasi esaurito', i)
  }
  for (const m of k.manual) add(m.id, m.name, 0, 'Aggiunta manuale')
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name, 'it'))
}
