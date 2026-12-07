// Genera src/lib/recipe-data.ts: ingredienti delle ricette con i valori per 100 g di USDA SR Legacy.
// uso: node scripts/build-recipe-ingredients.mjs --usda <cartella CSV SR Legacy> [--check <list.php?i=list di TheMealDB>]
import { createReadStream, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (k) => {
  const i = process.argv.indexOf(k)
  return i > 0 ? process.argv[i + 1] : null
}
const USDA = arg('--usda')
if (!USDA) {
  console.error('uso: node scripts/build-recipe-ingredients.mjs --usda <dir> [--check <ingredients.json>]')
  process.exit(1)
}

const rows = readFileSync(join(ROOT, 'scripts/data/recipe-ingredients.txt'), 'utf8')
  .split(/\r?\n/)
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => {
    const p = l.split('|')
    const [key, it, alias, usda] = p
    const [cat, density, piece, queries, flag] = p.slice(-5)
    return { key, it, alias, usda, re: p.slice(4, -5).join('|'), cat, density: Number(density), piece: Number(piece), queries, base: flag === 'b' }
  })

async function csv(file, on) {
  const parse = (l) => [...l.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map((m) => m[1].replace(/""/g, '"'))
  let head = null
  for await (const l of createInterface({ input: createReadStream(join(USDA, file)), crlfDelay: Infinity })) {
    const v = parse(l)
    if (!head) head = v
    else on(Object.fromEntries(head.map((h, i) => [h, v[i]])))
  }
}

const foods = []
await csv('food.csv', (r) => foods.push({ id: r.fdc_id, d: r.description, l: r.description.toLowerCase() }))

const problems = []
for (const r of rows) {
  if (r.usda.startsWith('=0')) continue
  const words = r.usda.toLowerCase().split(';')
  const first = words[0]
  const hit = foods
    .filter((f) => words.every((w) => (w.endsWith('$') ? f.l.endsWith(w.slice(0, -1)) : f.l.includes(w))))
    .sort((a, b) => Number(b.l.startsWith(first)) - Number(a.l.startsWith(first)) || a.d.length - b.d.length)[0]
  if (!hit) problems.push(`${r.key}: nessun alimento USDA per "${r.usda}"`)
  else r.food = hit
}

const N = { 1008: 'kcal', 1003: 'p', 1005: 'c', 1004: 'f', 1079: 'fib', 2000: 'sug', 1258: 'sat', 1093: 'na' }
const wanted = new Set(rows.map((r) => r.food?.id).filter(Boolean))
const nut = new Map()
await csv('food_nutrient.csv', (r) => {
  const k = N[r.nutrient_id]
  if (!k || !wanted.has(r.fdc_id)) return
  const o = nut.get(r.fdc_id) ?? {}
  o[k] = Number(r.amount)
  nut.set(r.fdc_id, o)
})

const r1 = (n) => Math.round((n ?? 0) * 10) / 10
const out = rows.map((r) => {
  let n = { kcal: 0, p: 0, c: 0, f: 0, fib: 0, sug: 0, sat: 0, salt: r.usda.includes('salt:100') ? 100 : 0 }
  if (r.food) {
    const v = nut.get(r.food.id)
    if (!v || v.kcal == null) problems.push(`${r.key}: valori mancanti`)
    else n = { kcal: Math.round(v.kcal), p: r1(v.p), c: r1(v.c), f: r1(v.f), fib: r1(v.fib), sug: r1(v.sug), sat: r1(v.sat), salt: Math.round(((v.na ?? 0) * 2.5) / 10) / 100 }
  }
  return [r.key, r.it, r.alias, r.re, r.cat, r.density, r.piece, r.queries, r.base ? 1 : 0, [n.kcal, n.p, n.c, n.f, n.fib, n.sug, n.sat, n.salt]]
})

writeFileSync(
  join(ROOT, 'src/lib/recipe-data.ts'),
  '// File generato da scripts/build-recipe-ingredients.mjs: non modificare a mano.\n' +
    '// Valori per 100 g da USDA FoodData Central, SR Legacy (pubblico dominio).\n' +
    '// [chiave, nome, alias, regex, categoria, g/ml, g a pezzo, ricerche TheMealDB, scorta di base, [kcal,p,c,g,fibre,zuccheri,saturi,sale]]\n' +
    'export type IngredientRow = [string, string, string, string, string, number, number, string, number, number[]]\n' +
    'export const INGREDIENTS: IngredientRow[] = [\n' +
    out.map((r) => '  ' + JSON.stringify(r) + ',').join('\n') +
    '\n]\n',
)
console.log(`${out.length} ingredienti`)
if (process.argv.includes('--list')) for (const r of rows) console.log(r.key.padEnd(18), r.food?.d ?? '—')
for (const p of problems) console.log('!', p)

const check = arg('--check')
if (check) {
  const names = JSON.parse(readFileSync(check, 'utf8')).meals.map((m) => m.strIngredient)
  const res = rows.map((r) => [r.key, new RegExp(r.re, 'i')])
  const by = new Map()
  const none = []
  for (const name of names) {
    const hit = res.find(([, re]) => re.test(name.trim()))
    if (!hit) none.push(name)
    else by.set(hit[0], [...(by.get(hit[0]) ?? []), name])
  }
  console.log(`\nsenza corrispondenza ${none.length}/${names.length}: ${none.join(', ')}`)
  if (process.argv.includes('--groups')) for (const [k, v] of by) console.log(k, '=', v.join(', '))
}
