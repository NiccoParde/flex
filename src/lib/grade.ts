/**
 * Voto del pasto, da A a F: regole fisse e spiegate, nessuna IA.
 * Si parte da 62 punti, si aggiungono i punti forti e si tolgono quelli deboli in base all'obiettivo.
 */
import { catOf } from './cats'
import { scaleN } from './calc'
import type { Food, Goal, Meal, Targets } from './types'

export type GradeId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F'

export const GRADES: Record<GradeId, { label: string; color: string; ink: string; min: number }> = {
  A: { label: 'Eccellente', color: '#0b7a3e', ink: '#ffffff', min: 82 },
  B: { label: 'Buono', color: '#4d9221', ink: '#ffffff', min: 69 },
  C: { label: 'Discreto', color: '#b98900', ink: '#ffffff', min: 56 },
  D: { label: 'Migliorabile', color: '#d9640a', ink: '#ffffff', min: 43 },
  E: { label: 'Scarso', color: '#d32f33', ink: '#ffffff', min: 30 },
  F: { label: 'Pessimo', color: '#8e1538', ink: '#ffffff', min: 0 },
}
export const GRADE_IDS = Object.keys(GRADES) as GradeId[]
export const gradeOf = (score: number) => GRADE_IDS.find((g) => score >= GRADES[g].min) ?? 'F'

/** quota delle calorie del giorno attesa per ciascun pasto */
const SHARE: Record<Meal, number> = { colazione: 0.22, pranzo: 0.35, spuntino: 0.1, cena: 0.33 }

const FRUIT_VEG = new Set(['frutta', 'verdura', 'insalate'])
const TREATS = new Set(['dolci', 'biscotti', 'cioccolato', 'gelato', 'snack', 'bibite', 'birra', 'vino', 'spirits', 'salumi', 'miele'])

export interface GradeItem {
  food: Pick<Food, 'name' | 'cat' | 'aliases' | 'per100'>
  grams: number
}

export interface MealGrade {
  grade: GradeId
  score: number
  kcal: number
  good: string[]
  bad: string[]
  /** alcuni alimenti non hanno fibre, zuccheri, saturi o sale */
  partial: boolean
}

export function gradeMeal(items: GradeItem[], type: Meal, goal: Goal, t: Targets, burned = 0): MealGrade | null {
  const list = items.map((i) => ({ cat: catOf(i.food), n: scaleN(i.food.per100, i.grams), per100: i.food.per100, g: i.grams }))
  const kcal = list.reduce((a, x) => a + x.n.kcal, 0)
  if (kcal < 50) return null // un caffè o un bicchiere d'acqua non sono un pasto

  const p = list.reduce((a, x) => a + x.n.p, 0)
  const f = list.reduce((a, x) => a + x.n.f, 0)

  // un nutriente conta solo se è noto per almeno metà delle calorie
  let partial = false
  const known = (key: 'fib' | 'sug' | 'sat' | 'salt') => {
    const has = list.filter((x) => x.per100[key] != null)
    const k = has.reduce((a, x) => a + x.n.kcal, 0)
    if (k < kcal * 0.9) partial = true
    return k >= kcal * 0.5 ? { has, kcal: k } : null
  }

  let score = 62
  const good: [number, string][] = []
  const bad: [number, string][] = []
  const add = (pts: number, text?: string) => {
    score += pts
    if (text) (pts >= 0 ? good : bad).push([Math.abs(pts), text])
  }
  const smallSnack = type === 'spuntino' && kcal < 260

  // proteine, rispetto alla quota del tuo piano
  const pr = (p * 4) / kcal / Math.max(0.12, (t.p * 4) / t.kcal)
  const pw = goal === 'cut' ? 1.2 : 1
  if (pr >= 0.9) add(Math.round(12 * pw), 'Ricco di proteine')
  else if (pr >= 0.65) add(6, 'Buona quota di proteine')
  else if (pr < 0.4) add(Math.round(-10 * pw * (smallSnack ? 0.3 : 1)), 'Poche proteine')
  else add(smallSnack ? 0 : -3, 'Proteine leggermente basse')

  // frutta e verdura
  const fv = list.reduce((a, x) => a + (FRUIT_VEG.has(x.cat) ? x.g : 0), 0)
  if (fv >= 150) add(10, 'Tanta frutta e verdura')
  else if (fv >= 60) add(5, 'C’è frutta o verdura')
  else if (type === 'pranzo' || type === 'cena') add(-4, 'Manca la verdura')

  // fibre
  const fib = known('fib')
  if (fib) {
    const ref = Math.max(10, (t.fib / t.kcal) * 1000)
    const v = (fib.has.reduce((a, x) => a + x.n.fib!, 0) / fib.kcal) * 1000
    if (v >= ref) add(10, 'Ricco di fibre')
    else if (v >= ref * 0.6) add(5, 'Buona quantità di fibre')
    else if (v < ref * 0.3) add(smallSnack ? -2 : -6, 'Poche fibre')
  }

  // zuccheri: quelli di frutta, verdura e del latte non sono aggiunti
  const sug = known('sug')
  if (sug) {
    const s = sug.has.reduce((a, x) => {
      if (FRUIT_VEG.has(x.cat) || x.cat === 'legumi') return a
      return a + Math.max(0, x.n.sug! - (x.cat === 'latte' ? x.g * 0.047 : 0))
    }, 0)
    const share = (s * 4) / sug.kcal
    if (share > 0.3) add(-22, 'Troppi zuccheri')
    else if (share > 0.18) add(-14, 'Tanti zuccheri')
    else if (share > 0.1) add(-6, 'Zuccheri leggermente alti')
    else if (share <= 0.05) add(5, 'Pochi zuccheri')
  }

  // grassi saturi
  const sat = known('sat')
  let satShare: number | null = null
  if (sat) {
    satShare = (sat.has.reduce((a, x) => a + x.n.sat!, 0) * 9) / sat.kcal
    if (satShare > 0.2) add(-16, 'Troppi grassi saturi')
    else if (satShare > 0.14) add(-10, 'Tanti grassi saturi')
    else if (satShare > 0.1) add(-4, 'Grassi saturi leggermente alti')
    else if (satShare <= 0.07) add(5, 'Pochi grassi saturi')
  }
  // tanti grassi pesano solo se non sono quasi tutti "buoni" (olio d'oliva, pesce, frutta secca)
  if ((f * 9) / kcal > 0.45 && (satShare == null || satShare > 0.1)) add(-6, 'Molto grasso')

  // sale
  const salt = known('salt')
  if (salt) {
    const g = salt.has.reduce((a, x) => a + x.n.salt!, 0)
    const per1000 = (g / salt.kcal) * 1000
    if (per1000 > 4) add(-12, 'Molto salato')
    else if (per1000 > 2.8) add(-7, 'Salato')
    else if (per1000 > 2.2) add(-3, 'Sale leggermente alto')
    else if (per1000 <= 1.2) add(4, 'Poco sale')
    if (g > 3.5) add(-5, 'Più di metà del sale del giorno')
  }

  // dolci, snack, alcol e salumi
  const treats = list.reduce((a, x) => a + (TREATS.has(x.cat) ? x.n.kcal : 0), 0) / kcal
  if (treats > 0.5) add(-Math.round(treats * 26), 'Soprattutto dolci, snack, salumi o alcol')
  else if (treats > 0.15) add(-Math.round(treats * 22), 'Contiene dolci, snack, salumi o alcol')

  // calorie rispetto al pasto che dovrebbe essere
  const ratio = kcal / (t.kcal * SHARE[type])
  // nei giorni di allenamento il margine in alto si allarga delle calorie bruciate, il minimo resta quello
  const over = kcal / ((t.kcal + burned) * SHARE[type])
  if (over > 1.6) add(goal === 'cut' ? -18 : goal === 'maintain' ? -12 : -4, 'Troppe calorie per questo pasto')
  else if (over > 1.25) add(goal === 'cut' ? -10 : goal === 'maintain' ? -6 : 0, goal === 'bulk' ? undefined : 'Porzione leggermente abbondante')
  else if (ratio >= 0.5) add(6, 'Calorie giuste per il tuo obiettivo')
  else if (goal === 'bulk' && (type === 'pranzo' || type === 'cena')) add(-8, 'Poche calorie per mettere massa')

  score = Math.max(0, Math.min(100, Math.round(score)))
  const top = (a: [number, string][]) => a.sort((x, y) => y[0] - x[0]).map((x) => x[1])
  return { grade: gradeOf(score), score, kcal, good: top(good), bad: top(bad), partial }
}
