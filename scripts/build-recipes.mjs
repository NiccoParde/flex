/**
 * Converte le pagine di Wikibooks scaricate da fetch-wikibooks.mjs nel ricettario offline dell'app.
 * Uso: node scripts/build-recipes.mjs <cartella con wb-it.json e wb-en.json> [--report]
 * Produce public/recipes/book.json. Testi CC BY-SA 4.0, © autori di Wikibooks.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const dir = process.argv[2]
const report = process.argv.includes('--report')
if (!dir) throw new Error('indica la cartella con wb-it.json e wb-en.json')

const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const lib = await server.ssrLoadModule('/src/lib/ingredients.ts')
await server.close()
const { ING, ingredient, matchIngredient, gramsOf, gramsIt, toTaste, estimateMinutes, cookedGrams, totalsOf, estimateYield } = lib

const IT = readFileSync(join(ROOT, 'scripts/data/recipe-ingredients-it.txt'), 'utf8')
  .split(/\r?\n/)
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => {
    const at = l.indexOf('|')
    const key = l.slice(0, at)
    if (!ingredient(key)) throw new Error('chiave sconosciuta: ' + key)
    return [key, new RegExp(l.slice(at + 1))]
  })
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/’/g, "'")
const matchIt = (s) => {
  const t = plain(s).replace(/'/g, '.')
  const hit = IT.find(([, re]) => re.test(t))
  return hit ? ingredient(hit[0]) : undefined
}

/* ---------- testo wiki → testo semplice ---------- */

function templates(s) {
  for (let i = 0; i < 6 && s.includes('{{'); i++)
    s = s.replace(/\{\{([^{}]*)\}\}/g, (_, body) => {
      const [name, ...args] = body.split('|').map((x) => x.trim())
      const n = name.toLowerCase()
      const pos = args.filter((a) => !a.includes('='))
      if (n === 'convert' || n === 'cvt') return `${pos[0] ?? ''} ${pos[1] ?? ''}`
      if (n === 'frac' || n === 'fraction') return pos.length === 3 ? `${pos[0]} ${pos[1]}/${pos[2]}` : pos.length === 2 ? `${pos[0]}/${pos[1]}` : `1/${pos[0] ?? 2}`
      if (n === 'w' || n === 'wp' || n === 'nowrap') return pos[pos.length - 1] ?? ''
      return ''
    })
  return s
}

const links = (s) =>
  s
    .replace(/\[\[(?:file|image|immagine|category|categoria):[^\[\]]*(?:\[\[[^\]]*\]\][^\[\]]*)*\]\]/gi, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]|]*)\]\]/g, (_, t) => t.replace(/^(cookbook|w|wikipedia):/i, ''))
    .replace(/\[https?:[^\s\]]+\s?([^\]]*)\]/g, '$1')

const clean = (s) =>
  links(templates(s))
    .replace(/'{2,}/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&frac12;/g, '½')
    .replace(/&frac14;/g, '¼')
    .replace(/&frac34;/g, '¾')
    .replace(/&ndash;|&mdash;/g, '–')
    .replace(/&amp;/g, '&')
    .replace(/&deg;/g, '°')
    .replace(/\s+/g, ' ')
    .trim()

/** contenuto della sezione con uno dei titoli dati, sottosezioni comprese */
function section(text, names) {
  const re = /^(={2,4})\s*(.*?)\s*\1\s*$/gm
  const heads = [...text.matchAll(re)].map((m) => ({ level: m[1].length, title: plain(clean(m[2])), start: m.index, end: m.index + m[0].length }))
  const i = heads.findIndex((h) => names.test(h.title))
  if (i < 0) return ''
  const next = heads.slice(i + 1).find((h) => h.level <= heads[i].level)
  return text.slice(heads[i].end, next ? next.start : text.length)
}

/** righe di ingredienti: elenchi puntati oppure righe di tabella */
function ingredientLines(body) {
  // le varianti ripetono l'elenco: si tiene solo la prima versione
  const variant = body.search(/^={3,5}[^=\n]*(variant|alternativ|variazion|variation)[^=\n]*=+\s*$/im)
  if (variant > 0 && (body.slice(0, variant).match(/^\s*[*#|]/gm)?.length ?? 0) >= 3) body = body.slice(0, variant)
  const lines = body.split('\n')
  const bullets = lines.filter((l) => /^\s*[*#:;]/.test(l)).map((l) => clean(l.replace(/^\s*[*#:;]+/, '')))
  const rows = []
  if (/\{\|/.test(body)) {
    for (const row of body.split(/\n\|-[^\n]*/)) {
      const cells = row
        .split('\n')
        .filter((l) => /^\s*\|(?![}+\-])/.test(l))
        .flatMap((l) => l.replace(/^\s*\|/, '').split('||'))
        .map((c) => clean(c.replace(/^[^|\[{]*=\s*"[^"]*"\s*\|/, '')))
        .filter((c) => c)
      if (cells.length < 2 || /^(total|ingredient)/i.test(cells[0])) continue
      const metric = cells.slice(1).find((c) => /\d\s*(g|kg|ml|l)\b/i.test(c))
      rows.push(`${metric ?? cells[1]} ${cells[0]}`)
    }
  }
  return [...bullets, ...rows].filter((l) => l.length > 1 && l.length < 160 && !/:$/.test(l))
}

function stepsOf(body) {
  const out = []
  for (const raw of body.split('\n')) {
    const head = raw.match(/^(={3,5})\s*(.*?)\s*\1/)
    if (head) {
      if (/alternativ|variant|variazion|variation|consigli|note|tips/.test(plain(head[2]))) break
      continue
    }
    if (/^\s*(\{\||\||!|__)/.test(raw)) continue
    const t = clean(raw.replace(/^\s*[*#:;]+/, ''))
    // le righe delle gallerie di immagini non sono passaggi
    if (t.length > 3 && !/^(thumb|right|left)\b|^(file|image|immagine)\s*:|\.(jpe?g|png)\s*\|/i.test(t)) out.push(t)
  }
  return out.slice(0, 40)
}

const imageOf = (text) => {
  const m = text.match(/\[\[\s*(?:file|image|immagine)\s*:\s*([^|\]]+)/i)
  const name = (m ? m[1] : (text.match(/\|\s*image\s*=\s*([^|\n\[\]{}]+\.(?:jpe?g|png|webp))/i)?.[1] ?? '')).trim()
  return /\.(jpe?g|png|webp)$/i.test(name) ? name : ''
}

/* ---------- portata e cucina ---------- */

function courseOf(labels) {
  const s = plain(labels.join(' | '))
  const rules = [
    [/bevand|cocktail|liquor|beverage|drink|smoothie/, 'bevanda'],
    [/spice mix|seasoning|marinade|dressing|sauce|condiment|salse|condimenti|conserve|jam|preserve|stock recipes|frosting|icing/, 'salsa'],
    [/dessert|dolci|torte|cake|cookie|biscott|gelat|ice cream|pastry|sweet|candy|confection|pudding|pie recipes/, 'dolce'],
    [/zupp|minestr|soup|stew/, 'zuppa'],
    [/primi|pasta|risott|rice recipes|noodle|gnocch|spaghett|lasagn|tagliatell|raviol|tortell|bucatin|penne|maccheron/, 'primo'],
    [/antipast|appetizer|starter|snack/, 'antipasto'],
    [/contorn|side dish|salad|insalat|vegetable/, 'contorno'],
    [/colazione|breakfast|pancake/, 'colazione'],
    [/pane|pizz|focacc|bread|flatbread/, 'pane'],
    [/secondi|meat|chicken|fish|seafood|beef|pork|lamb|poultry|carne|pesce|egg recipes/, 'secondo'],
  ]
  return rules.find(([re]) => re.test(s))?.[1] ?? 'altro'
}

const CUISINES = [
  ['italiana', /italian|italia|regionali|sicil|sardin|tuscan|neapolit/],
  ['francese', /french|frances/],
  ['spagnola', /spanish|spagnol|catalan|basque/],
  ['greca', /greek|grech|greca|cyprio/],
  ['britannica', /british|english|scottish|irish|welsh|inglesi|britannic|irlandes|scozzes/],
  ['tedesca', /german|austrian|swiss|tedesc|austriac|svizzer/],
  ['europea', /portug|polish|russian|hungar|ukrain|czech|romanian|moldov|balkan|serbian|croat|bulgar|swedish|norweg|danish|finnish|scandinav|nordic|dutch|belgian|european|portoghes|polacc|russ|ungheres|rumen|olandes|belgh|svedes|europe/],
  ['indiana', /indian|pakistan|bangladesh|sri lank|nepal|punjab|indian[ea]/],
  ['asiatica', /chinese|japanese|thai|korean|vietnam|filipino|indonesian|malaysi|asian|cines|giappones|tailand|corean|vietnamit|males|asiatic/],
  ['latina', /mexican|latin|brazil|peru|argentin|cuban|caribbean|jamaic|colombian|venezuel|messican|brasilian|latino/],
  ['americana', /american|canadian|southern|cajun|creole|american[ea]|statunitens|australian/],
  ['mediorientale', /middle east|turkish|leban|persian|iranian|arab|israel|syrian|moroc|african|egypt|ethiop|nigerian|turch|liban|arabe|israelian|marocch|african/],
  ['mediterranea', /mediterran/],
]
/** piatti riconoscibili dal nome, quando le categorie non dicono la cucina */
const DISHES = [
  ['francese', /ratatouille|quiche|crepe|bouillabaisse|bourguignon|clafoutis|souffle|vichyssoise|cassoulet/],
  ['spagnola', /paella|gazpacho|tortilla de|churros|sangria/],
  ['greca', /moussaka|tzatziki|souvlaki|gyros|baklava|spanakopita/],
  ['tedesca', /strudel|gulasch|goulash|schnitzel|bretzel|sacher|rosti|fondue|fonduta svizzera/],
  ['britannica', /pudding|shortbread|scones|trifle|shepherd|crumble/],
  ['mediorientale', /hummus|falafel|couscous|cous cous|tabbouleh|tabule|kebab|baba ghanoush/],
  ['indiana', /curry|tandoori|biryani|masala|chapati|naan\b/],
  ['asiatica', /sushi|ramen|tempura|teriyaki|pad thai|involtini primavera|wok\b|miso/],
  ['latina', /guacamole|tacos?\b|burrito|enchilada|ceviche|chili con carne/],
  ['americana', /pancake|muffin|brownie|cheesecake|cookies|hamburger/],
]
const cuisineOf = (categories, name, lang) => {
  const s = plain(categories.filter((c) => /ricette|recipes|cuisine|cucina/i.test(c)).join(' | '))
  const dish = DISHES.find(([, re]) => re.test(plain(name)))?.[0]
  // in italiano le categorie regionali bastano; il resto, se il nome non dice altro, è cucina italiana
  if (/regionali/.test(s)) return 'italiana'
  return CUISINES.find(([, re]) => re.test(s))?.[0] ?? dish ?? (lang === 'it' ? 'italiana' : '')
}

/** portata dedotta dagli ingredienti quando le categorie non la indicano */
function guessCourse(items, name) {
  const g = (test) => items.reduce((a, x) => a + (x.ing && test(x.ing) ? x.grams : 0), 0)
  const all = g(() => true) || 1
  const n = plain(name)
  if (/parmigiana|polpett|polpetton|sformato|frittata/.test(n)) return 'secondo'
  if (/torta|crostata|biscott|crema|dolce|cake|cookie|tart\b|sweet|mousse|gelato|marmellata/.test(n)) return 'dolce'
  if (g((i) => ['pasta', 'pasta_filled', 'rice', 'gnocchi', 'noodles_egg', 'semolina', 'corn_flour'].includes(i.key)) / all > 0.15) return 'primo'
  if (g((i) => i.key === 'sugar' || i.key === 'sugar_brown' || i.key === 'sugar_icing') / all > 0.12) return 'dolce'
  if (g((i) => ['carne', 'pollame', 'pesce'].includes(i.cat)) / all > 0.2) return 'secondo'
  if (g((i) => i.key === 'flour') / all > 0.35) return 'pane'
  if (g((i) => i.cat === 'verdura') / all > 0.5) return 'contorno'
  return 'altro'
}

/* ---------- ricetta ---------- */

function parseLine(line, lang) {
  if (lang === 'it') {
    const i = matchIt(line.replace(/\([^)]*\)/g, ' '))
    return i ? [i, gramsIt(line, i)] : [undefined, 0]
  }
  const noPar = line.replace(/\([^()]*\)/g, ' ').replace(/\s+/g, ' ')
  const name = noPar.split(/,| for | to taste| plus /i)[0].replace(/\[[^\]]*\]/g, ' ')
  // il nome è in coda alla riga: si cerca prima nell'ultima parte, poi in tutta
  const words = name.trim().split(' ')
  const i = matchIngredient(words.slice(-1).join(' ')) ?? matchIngredient(words.slice(-2).join(' ')) ?? matchIngredient(words.slice(-3).join(' ')) ?? matchIngredient(name)
  if (!i) return [undefined, 0]
  const metric = line.match(/\(\s*(?:about |approximately |approx\.? |~)?([\d.,/ ½¼¾⅓⅔]+)\s*(kg|g|ml|l|grams?)\b/i)
  const outside = noPar.toLowerCase()
  const measure = metric && /\b(cups?|tbsp|tsp|tablespoons?|teaspoons?|oz|ounces?|lbs?|pounds?|pints?|sticks?)\b/.test(outside) ? `${metric[1]} ${metric[2]}` : metric && /\b(cans?|tins?|jars?|packs?|packets?|packages?)\b/.test(outside) ? line : noPar
  return [i, gramsOf(measure, i)]
}

function build(page, lang) {
  const text = page.text.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/gi, '').replace(/<ref[\s\S]*?<\/ref>/gi, '')
  const name = page.title.replace(/^Libro di cucina\/Ricette\//, '').replace(/^Cookbook:/, '')
  const ingBody = section(text, lang === 'it' ? /^ingredienti|^occorrente/ : /^ingredients?\b/)
  const stepBody = section(text, lang === 'it' ? /^(preparazione|procedimento|esecuzione|realizzazione|cottura)/ : /^(procedure|method|preparation|directions|instructions|steps)\b/)
  if (!ingBody || !stepBody) return { why: 'senza sezioni' }
  const lines = ingredientLines(ingBody)
  const steps = stepsOf(stepBody)
  if (lines.length < 3 || steps.join(' ').length < 120) return { why: 'troppo corta' }
  if (lines.length > 30) return { why: 'troppo lunga' }

  const items = lines.map((line) => {
    const [ing, g] = parseLine(line, lang)
    let grams = Number.isFinite(g) ? g : 0
    if (ing?.cat === 'oli' && grams > 120) grams *= 0.15
    return { ing, grams: Math.min(5000, Math.round(grams * 10) / 10), text: line }
  })
  const known = items.filter((x) => x.ing)
  if (known.length < 3 || known.length / items.length < 0.7) {
    return { why: 'ingredienti non riconosciuti', missing: items.filter((x) => !x.ing).map((x) => x.text) }
  }

  const box = text.match(/\{\{\s*recipe ?summary([\s\S]*?)\n?\}\}/i)?.[1] ?? ''
  const field = (k) => clean(box.match(new RegExp(`\\|\\s*${k}\\s*=([^\\n]*?)(?=\\|\\s*\\w+\\s*=|\\n|$)`, 'i'))?.[1] ?? '')
  const labels = lang === 'it' ? page.categories : [field('category'), ...page.categories]
  let course = courseOf(labels.length ? labels : [name])
  if (course === 'bevanda' || course === 'salsa') return { why: 'bevande e salse' }
  if (course === 'altro') course = guessCourse(items, name)
  // della farina per infarinare prima di friggere resta sul cibo solo una parte
  if (course !== 'dolce' && course !== 'pane' && course !== 'primo' && /frigg|fritt|infarin|impan|deep.?fry/.test(plain(steps.join(' '))))
    for (const x of items) if ((x.ing?.key === 'flour' || x.ing?.key === 'breadcrumbs') && x.grams > 250) x.grams = 150

  const declared = lang === 'it' ? plain(clean(ingBody + ' ' + text.slice(0, 600))).match(/(?:per|dosi per)\s*:?\s*(\d{1,2})(?:\s*[-\/]\s*\d+)?\s*(?:persone|porzioni|commensali)/)?.[1] : field('(?:servings|yield)').match(/\d+/)?.[0]
  const cooked = cookedGrams(items)
  let servings = Number(declared)
  // una resa fuori scala (es. "24 biscotti" su un piatto grande) si sostituisce con la stima
  if (!(servings >= 1 && servings <= 24) || cooked / servings < 40 || cooked / servings > 1200) servings = estimateYield(cooked, course)

  const total = totalsOf(items)
  const kcal = total.kcal / servings
  if (!(kcal >= 40 && kcal <= 1500)) return { why: 'valori non plausibili' }

  const time = plain(field('time'))
  let minutes = 0
  for (const m of time.matchAll(/([\d.]+)\s*(hours?|hrs?|h\b|minutes?|mins?|m\b)/g)) minutes += m[2].startsWith('h') ? Number(m[1]) * 60 : Number(m[1])
  if (!(minutes >= 5 && minutes <= 2000)) minutes = estimateMinutes(steps.join(' '), items.length)

  return {
    recipe: [
      `${lang === 'it' ? 'wbi' : 'wbe'}:${name}`,
      name.replace(/_/g, ' '),
      course,
      cuisineOf(labels, name, lang),
      Math.round(minutes),
      servings,
      imageOf(text),
      items.map((x) => [x.ing?.key ?? '', x.grams, x.text]),
      steps,
    ],
  }
}

const out = []
for (const lang of ['it', 'en']) {
  const pages = JSON.parse(readFileSync(join(dir, `wb-${lang}.json`), 'utf8'))
  const why = {}
  const missing = {}
  let kept = 0
  for (const p of pages) {
    const r = build(p, lang)
    if (r.recipe) {
      out.push(r.recipe)
      kept++
    } else {
      why[r.why] = (why[r.why] ?? 0) + 1
      for (const m of r.missing ?? []) missing[m.toLowerCase()] = (missing[m.toLowerCase()] ?? 0) + 1
    }
  }
  console.log(lang, 'pagine', pages.length, 'ricette', kept, why)
  if (report) console.log(Object.entries(missing).sort((a, b) => b[1] - a[1]).slice(0, 60).map(([k, n]) => `${n}× ${k}`).join('\n'))
}

mkdirSync(join(ROOT, 'public/recipes'), { recursive: true })
const json = JSON.stringify({ v: 1, license: 'CC BY-SA 4.0 · © autori di Wikibooks', recipes: out })
writeFileSync(join(ROOT, 'public/recipes/book.json'), json)
const count = (i, v) => out.filter((r) => r[i] === v).length
console.log('totale', out.length, 'ricette ·', (json.length / 1e6).toFixed(2), 'MB ·', 'italiane', count(3, 'italiana'), '· con foto', out.filter((r) => r[6]).length)
if (report) {
  const by = (i) => Object.entries(out.reduce((a, r) => ((a[r[i]] = (a[r[i]] ?? 0) + 1), a), {})).sort((a, b) => b[1] - a[1])
  console.log(by(2), by(3))
}
void ING
void toTaste
