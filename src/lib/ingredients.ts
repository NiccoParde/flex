/**
 * Ingredienti delle ricette: elenco con valori nutrizionali, riconoscimento dei nomi
 * e conversione delle misure in grammi. Usato dall'app e da scripts/build-recipes.mjs.
 */
import { INGREDIENTS } from './recipe-data'
import type { Nutr } from './types'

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
/** riconosce un nome inglese */
export const matchIngredient = (en: string) => ING.find((i) => i.re.test(en.trim()))

/* ---------- misure → grammi ---------- */

const FRACTIONS: Record<string, string> = { '½': ' 1/2', '¼': ' 1/4', '¾': ' 3/4', '⅓': ' 1/3', '⅔': ' 2/3', '⅛': ' 1/8' }

export const cleanNumbers = (s: string) =>
  s
    .toLowerCase()
    .replace(/[½¼¾⅓⅔⅛]/g, (c) => FRACTIONS[c])
    .replace(/(\d+)\s+(\d+)\/(\d+)/g, (_, a, b, c) => String(Number(a) + Number(b) / Number(c)))
    // "1/2" è una frazione, "320/350" un intervallo
    .replace(/(\d+)\/(\d+)(?!\d)/g, (m, a, b) => (Number(a) < Number(b) && Number(b) <= 16 ? String(Number(a) / Number(b)) : m))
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

  const nums = s.match(/(\d*\.?\d+)(?:\s*(?:-|–|to)\s*(\d*\.?\d+))?/)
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
  if (has(/to taste|to serve|garnish|sprinkl|topping|for frying|to glaze|as required|for greas|dusting|to fry/) && !nums) return toTaste(i)
  if (has(/large|big/)) return q * i.piece * 1.3
  if (has(/small/)) return q * i.piece * 0.7
  // solo un numero: pochi = pezzi, tanti = grammi
  if (nums) return q > 20 ? q : q * i.piece
  return i.piece
}

/** quantità "quanto basta" */
export function toTaste(i: Ingredient) {
  if (i.cat === 'oli') return 12
  if (i.cat === 'salse' || i.cat === 'altro') return 2
  return i.cat === 'dolci' ? 10 : 20
}

const IT_NUM: Record<string, string> = {
  un: '1', uno: '1', una: '1', mezzo: '0.5', mezza: '0.5', due: '2', tre: '3', quattro: '4', cinque: '5', sei: '6', otto: '8', dieci: '10', qualche: '3',
}

/** misure scritte in italiano: "320/350 g di riso", "un cucchiaio di zucchero", "4 uova" */
export function gramsIt(line: string, i: Ingredient): number {
  let s = cleanNumbers(line.replace(/\([^)]*\)/g, ' '))
  s = s.replace(/^(circa|ca\.?|almeno)\s+/, '').replace(/(\d)\.(\d{3})\b/g, '$1$2')
  if (!/\d/.test(s)) s = s.replace(/\b(un|uno|una|mezzo|mezza|due|tre|quattro|cinque|sei|otto|dieci|qualche)\b/, (w) => IT_NUM[w])
  // serve almeno una cifra: i puntini di "q.b." non sono un numero
  const nums = s.match(/(\d*\.?\d+)(?:\s*(?:-|–|\/|o|a)\s*(\d*\.?\d+))?/)
  const q = nums ? (nums[2] ? (Number(nums[1]) + Number(nums[2])) / 2 : Number(nums[1])) : 1
  const has = (re: RegExp) => re.test(s)
  const ml = (v: number) => v * i.density
  if (!nums && has(/q\.?\s?b\.?|quanto basta|a piacere|a gusto|per (guarnire|friggere|decorare|condire|ungere)/)) return toTaste(i)
  if (has(/\d\s*(kg|chil)/)) return q * 1000
  if (has(/\d\s*(g|gr|grammi|grammo)\b/)) return q
  if (has(/\d\s*(etto|etti|hg)\b/)) return q * 100
  if (has(/\d\s*ml\b/)) return ml(q)
  if (has(/\d\s*cl\b/)) return ml(q * 10)
  if (has(/\d\s*dl\b/)) return ml(q * 100)
  if (has(/\d\s*(l|lt|litro|litri)\b/)) return ml(q * 1000)
  if (has(/cucchiain/)) return ml(q * 5)
  if (has(/cucchia/)) return ml(q * 15)
  if (has(/bicchierin/)) return ml(q * 40)
  if (has(/bicchier/)) return ml(q * 180)
  if (has(/tazzin/)) return ml(q * 40)
  if (has(/tazz/)) return ml(q * 220)
  if (has(/spicch/)) return q * 5
  if (has(/pizzic|presa|punta/)) return q * 0.5
  if (has(/manciat/)) return q * 30
  if (has(/mazzett|mazzo|ciuff|rametto/)) return q * (has(/rametto|ciuff/) ? 4 : 40)
  if (has(/fogli(a|e)\b/)) return q * 0.5
  if (has(/bustin/)) return q * (i.key === 'leavening' ? 16 : i.key === 'turmeric' ? 0.15 : 8)
  if (has(/scatol|barattol|latt[ia]/)) return q * (i.key === 'tuna' ? 80 : 400)
  if (has(/confezion|pacc|rotol/)) return q * 250
  if (has(/fett[ae]/)) return q * Math.min(40, Math.max(15, i.piece * 0.25))
  if (has(/filett/)) return q * (i.key === 'anchovy' ? 4 : 150)
  if (has(/noce di|fiocc/)) return q * 10
  if (has(/filo d|goccio/)) return q * 10
  if (nums) return q > 20 ? q : q * i.piece
  return has(/q\.?\s?b\.?|quanto basta/) || i.base ? toTaste(i) : i.piece
}

/** minuti stimati da un testo (italiano o inglese) più la preparazione */
export function estimateMinutes(instructions: string, nIng: number) {
  const t = cleanNumbers(instructions)
  let sum = 0
  for (const m of t.matchAll(/([\d.]+)(?:\s*(?:-|–|—|to|or|a|o|\/)\s*([\d.]+))?\s*(hours?|hrs?\b|minutes?|mins?\b|ore\b|ora\b|minut[oi]|min\b)/g)) {
    const v = Number(m[2] ?? m[1])
    sum += /^(h|or)/.test(m[3]) ? v * 60 : v
  }
  sum += (t.match(/half an hour|mezz.ora/g)?.length ?? 0) * 30
  sum += (t.match(/(?<!half )\ban hour\b|\bun.ora\b/g)?.length ?? 0) * 60
  sum += (t.match(/(a few|a couple of) minutes|qualche minuto|pochi minuti/g)?.length ?? 0) * 3
  if (/overnight|tutta la notte/.test(t)) sum += 480
  const prep = 8 + Math.round(nIng * 1.2)
  const total = sum ? sum + prep : prep + 12 + (/oven|bake|roast|forno|infornare/.test(t) ? 25 : 0)
  return Math.round(total / 5) * 5
}

/* ---------- ricetta: porzioni, peso e valori ---------- */

const LIQUID = new Set(['water', 'stock'])
const DRY = new Set(['pasta', 'pasta_filled', 'rice', 'noodles_egg', 'lentils', 'quinoa', 'bulgur', 'gnocchi', 'oats', 'semolina', 'corn_flour'])

/** peso del piatto pronto: il secco in cottura cresce, l'acqua e il brodo di cottura non contano */
export const cookedGrams = (items: { grams: number; ing?: Ingredient }[]) =>
  items.reduce((a, x) => a + (x.ing && !LIQUID.has(x.ing.key) ? x.grams * (DRY.has(x.ing.key) ? 2.3 : 1) : 0), 0)

export function totalsOf(items: { grams: number; ing?: Ingredient }[]): Required<Nutr> {
  const total: Required<Nutr> = { kcal: 0, p: 0, c: 0, f: 0, fib: 0, sug: 0, sat: 0, salt: 0 }
  for (const x of items) {
    if (!x.ing) continue
    for (const key of Object.keys(total) as (keyof Nutr)[]) total[key] += (x.ing.n[key] ?? 0) * (x.grams / 100)
  }
  return total
}

/** peso tipico di una porzione, in grammi, per portata */
const PORTION_G: Record<string, number> = { dolce: 140, contorno: 220, antipasto: 180, colazione: 250, salsa: 60, zuppa: 400 }
export const estimateYield = (cooked: number, course: string) => Math.min(24, Math.max(1, Math.round(cooked / (PORTION_G[course] ?? 380))))
