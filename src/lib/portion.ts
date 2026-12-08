/**
 * Peso di partenza di un alimento: quello di un pezzo medio (una cipolla, un uovo, un cornetto);
 * se un "pezzo medio" non esiste (tonno, pasta, formaggio) si parte da 100 g.
 * Piatti pronti, alimenti creati a mano e ricette hanno la loro porzione.
 */
import type { Food, Portion } from './types'

const DISHES = new Set(['piatti', 'zuppe', 'insalate', 'pizza', 'panini', 'dolci', 'gelato'])
const DRINKS = new Set(['caffe', 'bibite', 'birra', 'vino', 'spirits', 'acqua', 'latte'])

/** parole che indicano un pezzo intero */
const PIECE =
  /^(uovo|frutto|pezzo|media|medio|piccola|pallina|cono|biscotto|barretta|galletta|grissino|cornetto|panino|rosetta|piadina|pizza|toast|tramezzino|muffin|hamburger|cotoletta|bistecca|braciola|salsiccia|würstel|coscia|trancio|arancino|supplì|kebab|mozzarella|burrata|carciofo|pomodoro|pomodorino|zucchina|peperone|carota|cipolla|cetriolo|finocchio|avocado|mela|banana|arancia|limone|kiwi|patata|oliva|peperoncino|vasetto|misurino|bastoncino|filetto|noce|pera|pesca|mandarino|fico|albicocca|prugna|susina|grappolo|foglio|dado)$/
const GLASS = /^(bicchiere|bicchierino|tazza|tazzina|calice|flute|pinta|lattina|bottiglia|bottiglietta|brick)$/

/** peso medio di frutta e verdura quando la voce non lo riporta (es. "Cipolle crude") */
const AVERAGE: [string, number][] = [
  ['cipoll', 150], ['carot', 80], ['patat', 180], ['pomodor', 120], ['zucchin', 200], ['melanzan', 300], ['peperon', 180],
  ['cetriol', 250], ['finocch', 300], ['carciof', 150], ['avocad', 200], ['mel', 180], ['per', 170], ['banan', 120], ['aranc', 200],
  ['mandarin', 80], ['clementin', 80], ['kiw', 75], ['pesch', 150], ['pesc', 150], ['albicocc', 40], ['prugn', 40], ['susin', 40],
  ['agl', 5], ['limon', 100], ['pompelm', 300], ['porr', 150], ['scalogn', 30], ['uov', 55], ['fic', 50], ['cach', 200],
]
/** aggettivi che non cambiano il pezzo ("cipolle rosse crude") */
const PLAIN = /^(crud|fresc|ross|bianc|giall|verd|dorat|matur|intier|inter)/

const root = (w: string) => (w.length > 3 ? w.replace(/[aeiouàèéìòù]+$/, '') : w)

function averageByName(name: string) {
  const [first, ...rest] = name.toLowerCase().split(/\s+/)
  if (!rest.every((w) => PLAIN.test(w))) return null
  const stem = root(first)
  // "pesche" è un frutto, "pesce" no
  if (/^pesce?$|^pesci$/.test(first)) return null
  return AVERAGE.find(([k]) => k === stem)?.[1] ?? null
}

/** la porzione che vale come "uno", se esiste */
export function unitPortion(f: Food): Portion | null {
  const cat = f.cat ?? ''
  if (f.source === 'custom' || DISHES.has(cat)) return f.portions[0] ?? null
  const unit = f.portions.find((p) => {
    const word = p.label.toLowerCase().split(' ')[0]
    return PIECE.test(word) || (DRINKS.has(cat) && GLASS.test(word)) || (word === 'fetta' && cat === 'pane')
  })
  if (unit) return unit
  const g = averageByName(f.name)
  return g ? { label: 'pezzo medio', g } : null
}

export const defaultGrams = (f: Food) => unitPortion(f)?.g ?? 100
