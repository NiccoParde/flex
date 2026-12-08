import { catOf } from './cats'
import { unitPortion } from './portion'
import type { Food, Meal } from './types'

/* ------------------------------------------------------------------ */
/* Normalizzazione e matching                                          */
/* ------------------------------------------------------------------ */

const STOP = new Set([
  'di', 'del', 'della', 'dello', 'dei', 'degli', 'delle', 'con', 'col', 'al', 'alla', 'allo', 'ai', 'agli',
  'alle', 'il', 'lo', 'la', 'i', 'gli', 'le', 'un', 'una', 'uno', 'in', 'da', 'per', 'd', 'l', 'a', 'e', 'ed',
  'po', 'poco', 'circa', 'tipo', 'ho', 'mangiato', 'bevuto', 'preso', 'mi', 'sono', 'fatto',
])

export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’`]/g, ' ')
    .replace(/[^a-z0-9.,%\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export const stem = (t: string) => (t.length > 3 ? t.replace(/[aeiou]+$/, '') : t)

const tokens = (s: string) =>
  norm(s)
    .replace(/(?<!\d)[.,]|[.,](?!\d)/g, ' ')
    .split(' ')
    .filter((t) => t && !STOP.has(t))
    .map(stem)

/** alimenti generici caricati dal database locale all'avvio (seed SQLite) */
let FOODS: Food[] = []
export function setNlpFoods(list: Food[]) {
  FOODS = list
  INDEX = null
  IDS = new Set(list.map((f) => f.id))
}

interface Indexed {
  food: Food
  cands: { toks: string[]; full: string; isName: boolean }[]
}

let INDEX: Indexed[] | null = null
let IDS = new Set<string>()
const index = () =>
  (INDEX ??= FOODS.map((food) => ({
    food,
    cands: [food.name, ...(food.aliases ? food.aliases.split(',') : [])].map((n, i) => ({ toks: tokens(n), full: norm(n), isName: i === 0 })),
  })))

const tokMatch = (q: string, c: string) => q === c || (q.length >= 4 && c.startsWith(q)) || (c.length >= 4 && q.startsWith(c))

const scoreCand = (qToks: string[], qFull: string, cand: Indexed['cands'][number]) => {
  // una percentuale che l'alimento non riporta non deve penalizzarlo ("latte 1,5%")
  if (qToks.some((q) => q.endsWith('%') && !cand.toks.includes(q))) {
    qToks = qToks.filter((q) => !q.endsWith('%') || cand.toks.includes(q))
    qFull = qFull.replace(/\s*[\d.,]+\s*%/g, '').trim()
  }
  if (!qToks.length || !cand.toks.length) return 0
  // corrispondenza esatta: vince sempre su una semplice parola che inizia uguale ("caffè" ≠ "caffellatte")
  if (qFull === cand.full) return 110
  let hit = 0
  for (const q of qToks) if (cand.toks.some((c) => tokMatch(q, c))) hit++
  if (!hit) return 0
  const qCov = hit / qToks.length
  let cHit = 0
  for (const c of cand.toks) if (qToks.some((q) => tokMatch(q, c))) cHit++
  const cCov = cHit / cand.toks.length
  let s = qCov * 55 + cCov * 35
  if (cand.full.startsWith(qFull)) s += 8
  if (cand.isName) s += 2
  return s
}

export function searchLocal(query: string, limit = 30, extra: Food[] = [], min = 30): { food: Food; score: number }[] {
  const qToks = tokens(query)
  const qFull = norm(query)
  if (!qToks.length) return []
  const out: { food: Food; score: number }[] = []
  for (const it of index()) {
    let best = 0
    for (const c of it.cands) best = Math.max(best, scoreCand(qToks, qFull, c))
    // a parità di testo vincono gli alimenti curati (nomi e porzioni pensati per l'Italia)
    if (best > 0 && it.food.source === 'crea') best += 6
    if (best > min) out.push({ food: it.food, score: best })
  }
  const seen = new Set<string>()
  for (const f of extra) {
    // già tra gli alimenti generici, o ripetuto da più ricerche
    if (IDS.has(f.id) || seen.has(f.id)) continue
    seen.add(f.id)
    const s = scoreCand(qToks, qFull, { toks: tokens(f.name + ' ' + (f.brand ?? '')), full: norm(f.name), isName: true })
    if (s > min) out.push({ food: f, score: s + 3 })
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit)
}

/* ------------------------------------------------------------------ */
/* Parser testo libero → alimenti                                      */
/* ------------------------------------------------------------------ */

const WORD_NUM: Record<string, number> = {
  un: 1, uno: 1, una: 1, mezzo: 0.5, mezza: 0.5, meta: 0.5, due: 2, tre: 3, quattro: 4, cinque: 5,
  sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10, paio: 2, qualche: 3, doppio: 2, doppia: 2,
}

/** unità di massa/volume → grammi */
const MASS: Record<string, number> = {
  g: 1, gr: 1, grammi: 1, grammo: 1, kg: 1000, chilo: 1000, chili: 1000, etto: 100, etti: 100,
  ml: 1, cl: 10, dl: 100, l: 1000, lt: 1000, litro: 1000, litri: 1000,
}

/** unità a porzione (stem) → grammi generici se l'alimento non la definisce */
const GENERIC: Record<string, number> = {
  fett: 30, cucchi: 12, cucchiain: 5, tazz: 200, tazzin: 30, bicchier: 200, vasett: 125, scatolett: 56,
  scatol: 240, porzion: 0, piatt: 0, pezz: 0, manciat: 30, lattin: 330, bottigl: 500,
  bottigliett: 500, brick: 200, misurin: 30, noc: 10, fil: 5, quadrett: 6, barrett: 30, coppett: 100,
  tranc: 120, spicch: 5, ciotol: 150, bowl: 400, flut: 120, boccal: 400,
}

const SIZE: Record<string, number> = {
  piccol: 0.7, abbondant: 1.3, grand: 1.3, grande: 1.3, medi: 1, scars: 0.8, mini: 0.5, maxi: 1.5,
}

const MEALS: [RegExp, Meal][] = [
  [/\b(colazione)\b/, 'colazione'],
  [/\b(pranzo)\b/, 'pranzo'],
  [/\b(cena)\b/, 'cena'],
  [/\b(spuntino|merenda|snack|aperitivo)\b/, 'spuntino'],
]

export interface ParsedItem {
  raw: string
  food: Food | null
  grams: number
  qtyLabel: string
  score: number
  alts: Food[]
  meal?: Meal
}

const NUM_RE = /(\d+(?:[.,]\d+)?)(?![\d.,]*\s*%)/

function extractQty(chunk: string) {
  let s = ' ' + norm(chunk) + ' '
  let qty: number | null = null
  let unit: string | null = null
  let mult = 1

  // "un etto", "mezzo chilo", "mezzo litro"
  const m1 = s.match(/\b(\d+(?:[.,]\d+)?|un|uno|una|mezzo|mezza|due|tre|quattro|cinque)\s*(g|gr|grammi|grammo|kg|chilo|chili|etto|etti|ml|cl|dl|l|lt|litro|litri)\b/)
  if (m1) {
    const n = WORD_NUM[m1[1]] ?? Number(m1[1].replace(',', '.'))
    return { rest: s.replace(m1[0], ' '), grams: n * MASS[m1[2]], qty: n, unit: m1[2], unitWord: m1[2], mult, all: [] as string[] }
  }

  // numero (cifre o parole)
  const nm = s.match(NUM_RE)
  if (nm && Number(nm[1].replace(',', '.')) > 0) {
    qty = Number(nm[1].replace(',', '.'))
    s = s.replace(nm[0], ' ')
  } else {
    const wm = s.match(/\b(un paio|un|uno|una|mezzo|mezza|meta|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|qualche|doppio|doppia)\b/)
    if (wm) {
      qty = wm[1] === 'un paio' ? 2 : WORD_NUM[wm[1]]
      s = s.replace(wm[0], ' ')
    }
  }

  // unità a porzione
  const words = s.trim().split(' ')
  const all = words.map(stem)
  let unitWord = ''
  for (let i = 0; i < Math.min(words.length, 1); i++) {
    const st = stem(words[i])
    if (st in GENERIC && words.length > 1) {
      unit = st
      unitWord = words[i]
      words.splice(i, 1)
      break
    }
  }
  // modificatori di dimensione
  for (let i = words.length - 1; i >= 0; i--) {
    const st = stem(words[i])
    if (st in SIZE) {
      mult *= SIZE[st]
      words.splice(i, 1)
    }
  }
  return { rest: words.join(' '), grams: null as number | null, qty, unit, unitWord, mult, all }
}

function resolveGrams(food: Food, q: ReturnType<typeof extractQty>) {
  const n = q.qty ?? 1
  if (q.grams != null) {
    // "80 g di pasta al pomodoro": in Italia si pesa la pasta a crudo
    if (catOf(food) === 'piatti' && q.grams <= 130 && /^(g|gr|grammi|grammo|etto|etti)$/.test(q.unitWord))
      return { grams: q.grams * 3.4, label: `${Math.round(q.grams)} g a crudo` }
    return { grams: q.grams, label: `${Math.round(q.grams)} g` }
  }
  const portions = food.portions.length ? food.portions : [{ label: 'porzione', g: 100 }]
  if (q.unit) {
    const p = portions.find((p) => stem(norm(p.label).split(' ')[0]) === q.unit)
    if (p) return { grams: n * p.g * q.mult, label: `${fmtQ(n)} ${p.label}` }
  }
  // porzione nominata dall'alimento stesso (es. "birra media", "lattina", "pizza intera")
  const named = portions.find((p) => q.all.includes(stem(norm(p.label).split(' ')[0])))
  if (named) {
    const isSize = stem(norm(named.label).split(' ')[0]) in SIZE
    const m = isSize ? 1 : q.mult
    const sz = m !== 1 ? (m < 1 ? ' piccola' : ' grande') : ''
    return { grams: n * named.g * m, label: `${fmtQ(n)} ${named.label}${sz}` }
  }
  if (q.unit) {
    const g = GENERIC[q.unit]
    if (g) return { grams: n * g * q.mult, label: `${fmtQ(n)} ${q.unitWord}` }
  }
  // senza un numero: un pezzo medio, altrimenti 100 g
  const unit = unitPortion(food)
  if (!unit && q.qty == null) return { grams: 100 * q.mult, label: `${Math.round(100 * q.mult)} g` }
  const p = unit ?? portions[0]
  const sz = q.mult !== 1 ? (q.mult < 1 ? ' piccola' : ' abbondante') : ''
  return { grams: n * p.g * q.mult, label: `${fmtQ(n)} ${p.label}${sz}` }
}

/** grammi per un alimento scelto a mano, se nel testo c'era una quantità ("2 uova", "80 g di pasta") */
export function gramsFor(text: string, food: Food) {
  const q = extractQty(text)
  if (q.qty == null && q.grams == null && !q.unit && q.mult === 1) return undefined
  // un numero enorme o zero senza unità è parte del nome ("coca cola 330", "birra 0,0")
  if (q.grams == null && q.qty != null && (q.qty <= 0 || q.qty > 30)) return undefined
  return Math.round(resolveGrams(food, q).grams)
}

const fmtQ = (n: number) => (n === 0.5 ? '½' : String(n).replace('.', ','))

function matchChunk(chunk: string, extra: Food[]): ParsedItem | null {
  const q = extractQty(chunk)
  if (!q.rest.trim()) return null
  let res = searchLocal(q.rest, 10, extra)
  if (q.unitWord && q.grams == null) {
    const alt = searchLocal(q.unitWord + ' ' + q.rest, 10, extra)
    const top = alt[0]
    if (top && norm(top.food.name).split(' ').map(stem).includes(stem(q.unitWord)) && top.score >= (res[0]?.score ?? 0) - 25) {
      res = alt
      q.unit = null
    }
  }
  const food = res[0]?.food ?? null
  const { grams, label } = food ? resolveGrams(food, q) : { grams: q.grams ?? 100, label: '' }
  return {
    raw: chunk.trim(),
    food,
    grams: Math.round(grams),
    qtyLabel: label,
    score: res[0]?.score ?? 0,
    alts: res.slice(1).map((r) => r.food),
  }
}

/** dividi per righe, virgole, punto e virgola, "+", "poi", "più" */
const splitParts = (text: string) =>
  text
    .split(/[\n;+]|,(?!\d)|\bpoi\b|\bpiù\b|\bpiu\b|\.(?!\d)/i)
    // "spaghetti con ragù e un tiramisù": una "e" seguita da una nuova quantità apre sempre un nuovo alimento
    .flatMap((p) => p.split(/\s+(?:e|ed)\s+(?=(?:\d|(?:un|uno|una|mezzo|mezza|due|tre|quattro|cinque|qualche)\b))/i))
    .map((s) => s.trim())
    .filter(Boolean)

/** parole da cercare in tutti i database per un testo libero (senza quantità, unità e pasto) */
export function queryTerms(text: string): string[] {
  const out = new Set<string>()
  for (let part of splitParts(text)) {
    for (const [re] of MEALS) part = norm(part).replace(re, ' ')
    for (const chunk of [part, ...part.split(/\s+(?:e|ed|con|insieme a)\s+/i)]) {
      const term = extractQty(chunk)
        .rest.split(' ')
        .filter((w) => w && !STOP.has(w))
        .join(' ')
      if (term.length >= 2) out.add(term)
    }
  }
  return [...out].slice(0, 10)
}

export function parseFoodText(text: string, extra: Food[] = []): ParsedItem[] {
  const out: ParsedItem[] = []
  let meal: Meal | undefined

  for (let part of splitParts(text)) {
    for (const [re, m] of MEALS) {
      if (re.test(norm(part))) {
        meal = m
        part = norm(part).replace(re, ' ').replace(/\b(a|per|di)\b/g, ' ').replace(/:/g, ' ').trim()
      }
    }
    if (!part) continue
    const whole = matchChunk(part, extra)
    // prova a dividere su " e " / " con " se il match intero è debole
    const sub = part.split(/\s+(?:e|ed|con|insieme a)\s+/i)
    if (sub.length > 1) {
      const items = sub.map((s) => matchChunk(s, extra)).filter((x): x is ParsedItem => !!x && !!x.food)
      const avg = items.reduce((a, b) => a + b.score, 0) / (items.length || 1)
      const exact = !!whole && whole.score >= 110 // "pasta e fagioli" è un piatto, non due alimenti
      // "pane integrale e un caffè", "yogurt e 30 g di mandorle": dopo la "e" c'è una nuova quantità o ogni pezzo è un alimento chiaro
      const onlyE = /\s(?:e|ed)\s/i.test(part) && !/\s(?:con|insieme a)\s/i.test(part)
      const newQty = sub.slice(1).every((x) => /^\s*(?:\d|(?:un|uno|una|mezzo|mezza|due|tre|quattro|cinque|qualche)\b)/i.test(x))
      const clear = items.length === sub.length && items.every((i) => i.score >= 85)
      // il nome intero copre solo in parte il testo, mentre i pezzi sono alimenti chiari
      const partial = clear && !!whole && whole.score < 90 && avg > whole.score + 8
      const split = items.length > 1 && !exact && (((newQty || clear) && onlyE) || partial || (!!whole && whole.score < 75 && avg > whole.score) || !whole)
      if (split) {
        items.forEach((i) => out.push({ ...i, meal }))
        continue
      }
    }
    if (whole) out.push({ ...whole, meal })
  }
  return out
}

export const guessMeal = (d = new Date()): Meal => {
  const h = d.getHours()
  if (h < 11) return 'colazione'
  if (h < 15) return 'pranzo'
  if (h < 18.5) return 'spuntino'
  return 'cena'
}
