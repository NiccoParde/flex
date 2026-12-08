/**
 * Ingredienti: elenco con valori nutrizionali, riconoscimento dei nomi italiani
 * e conversione delle misure in grammi. Serve a ricette, dispensa e lista della spesa.
 */
import IT_TABLE from './ingredients-it.txt?raw'
import { INGREDIENTS } from './recipe-data'
import type { Nutr } from './types'

export interface Ingredient {
  key: string
  name: string
  aliases: string
  cat: string
  density: number
  piece: number
  /** scorta di base (sale, olio, spezie, farina…) */
  base: boolean
  n: Nutr
}

export const ING: Ingredient[] = INGREDIENTS.map(([key, name, aliases, , cat, density, piece, , base, v]) => ({
  key,
  name,
  aliases,
  cat,
  density,
  piece,
  base: !!base,
  n: { kcal: v[0], p: v[1], c: v[2], f: v[3], fib: v[4], sug: v[5], sat: v[6], salt: v[7] },
}))
const BY_KEY = new Map(ING.map((i) => [i.key, i]))
export const ingredient = (key: string) => BY_KEY.get(key)

const IT_RULES = IT_TABLE.split(/\r?\n/)
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => {
    const at = l.indexOf('|')
    return [l.slice(0, at), new RegExp(l.slice(at + 1))] as const
  })
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, '.')

const matched = new Map<string, Ingredient | undefined>()
/** riconosce un nome scritto in italiano; vince la prima regola della tabella */
export function matchIt(name: string): Ingredient | undefined {
  if (matched.has(name)) return matched.get(name)
  const t = plain(name)
  const hit = IT_RULES.find(([, re]) => re.test(t))
  const found = hit ? ingredient(hit[0]) : undefined
  matched.set(name, found)
  return found
}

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
  if (has(/scatol|barattol|latt[ia]\b/)) return q * (i.key === 'tuna' ? 80 : 400)
  if (has(/confezion|pacc|rotol/)) return q * 250
  if (has(/fett[ae]/)) return q * Math.min(40, Math.max(15, i.piece * 0.25))
  if (has(/filett/)) return q * (i.key === 'anchovy' ? 4 : 150)
  if (has(/noce di|fiocc/)) return q * 10
  if (has(/filo d|goccio/)) return q * 10
  if (nums) return q > 20 ? q : q * i.piece
  return has(/q\.?\s?b\.?|quanto basta/) || i.base ? toTaste(i) : i.piece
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

/** porzioni stimate quando la ricetta non le indica */
export const estimateYield = (cooked: number) => Math.min(24, Math.max(1, Math.round(cooked / 380)))
