#!/usr/bin/env node
// Aggiunge a public/db/seed.sqlite gli alimenti di scripts/data/base-it.txt, senza doppioni,
// e aggiorna la versione del seed (così le installazioni esistenti lo reimportano).
// uso: node scripts/add-base-foods.mjs [--dry]   (Node ≥ 23)
import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { classify } from '../src/lib/cats.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DB = join(ROOT, 'public/db/seed.sqlite')
const dry = process.argv.includes('--dry')

const slug = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** stesse radici = stesso alimento ("Cipolla", "Cipolle crude") */
const key = (name) =>
  slug(name)
    .split('-')
    .filter((w) => w.length > 2 && !/^(crud[oaie]|fresc[oahie]+)$/.test(w))
    .map((w) => (w.length > 3 ? w.replace(/[aeiou]+$/, '') : w))
    .sort()
    .join(' ')

const foods = readFileSync(join(ROOT, 'scripts/data/base-it.txt'), 'utf8')
  .split(/\r?\n/)
  .filter((l) => l.trim() && !l.startsWith('#'))
  .map((raw) => {
    const own = raw.startsWith('!')
    const line = own ? raw.slice(1) : raw
    const [names, , , nut, por] = line.split(';')
    const [name, aliases = ''] = names.split('|')
    const [kcal, p, c, f, fib, sug, salt] = nut.split(',').map(Number)
    const portions = por.split(',').map((x) => {
      const i = x.lastIndexOf(':')
      return { label: x.slice(0, i).trim(), g: Number(x.slice(i + 1)) }
    })
    if ([kcal, p, c, f, fib, sug, salt].some((v) => !Number.isFinite(v)) || portions.some((x) => !x.label || !(x.g > 0))) throw new Error('riga non valida: ' + line)
    return { own, name: name.trim(), aliases: aliases.split(',').map((a) => a.trim()).filter(Boolean), kcal, p, c, f, fib, sug, salt, portions }
  })

const db = new DatabaseSync(DB, { readOnly: dry })
const names = new Map()
const aliasKeys = new Map()
const ids = new Set()
for (const r of db.prepare('SELECT id, name, aliases FROM foods').all()) {
  ids.add(r.id)
  names.set(key(r.name), r.name)
  for (const a of r.aliases.split(',')) if (a.trim()) aliasKeys.set(key(a), r.name)
}

const add = []
const skipped = []
for (const f of foods) {
  const k = key(f.name)
  const id = 'crea:' + slug(f.name)
  const same = names.get(k) ?? (f.own ? undefined : aliasKeys.get(k)) ?? (ids.has(id) ? id : undefined)
  if (same) {
    skipped.push(`${f.name} (c'è già: ${same})`)
    continue
  }
  names.set(k, f.name)
  ids.add(id)
  add.push({ id, ...f })
}

if (!dry && add.length) {
  const ins = db.prepare(`INSERT INTO foods (id, barcode, name, brand, is_custom, source, serving_size_g,
    calories_100g, protein_100g, carbs_100g, fat_100g, fiber_100g, created_at,
    sugars_100g, sat_fat_100g, salt_100g, aliases, emoji, category, portions_json, source_ref)
    VALUES (?, NULL, ?, NULL, 0, 'crea', ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, '', ?, ?, NULL)`)
  const created = Date.UTC(2026, 11, 8)
  db.exec('BEGIN')
  for (const f of add)
    ins.run(f.id, f.name, f.portions[0].g, f.kcal, f.p, f.c, f.f, f.fib, created, f.sug, f.salt, f.aliases.join(', '), classify(f.name), JSON.stringify(f.portions))
  // i sinonimi che ora sono alimenti a sé lasciano la voce che li ospitava
  const own = new Set(add.filter((f) => f.own).flatMap((f) => [f.name, ...f.aliases]).map(key))
  const setAliases = db.prepare('UPDATE foods SET aliases = ? WHERE id = ?')
  const added = new Set(add.map((f) => f.id))
  for (const r of db.prepare('SELECT id, aliases FROM foods').all()) {
    if (added.has(r.id) || !r.aliases) continue
    const list = r.aliases.split(',').map((a) => a.trim()).filter(Boolean)
    const kept = list.filter((a) => !own.has(key(a)))
    if (kept.length !== list.length) setAliases.run(kept.join(', '), r.id)
  }
  db.exec('COMMIT')
  db.exec("INSERT INTO foods_fts(foods_fts) VALUES('optimize'); INSERT INTO foods_tri(foods_tri) VALUES('optimize');")
  db.exec('VACUUM')
}
db.close()

// categorie allineate alle regole attuali (anche per le voci già presenti)
if (!dry) {
  const w = new DatabaseSync(DB)
  const set = w.prepare('UPDATE foods SET category = ? WHERE id = ?')
  let n = 0
  for (const r of w.prepare('SELECT id, name, category FROM foods').all()) {
    const c = classify(r.name)
    if (c !== r.category) {
      set.run(c, r.id)
      n++
    }
  }
  if (n) {
    w.exec('VACUUM')
    console.log(`${n} categorie corrette`)
  }
  const version = new Date().toISOString().slice(0, 10) + '.' + createHash('sha1').update(JSON.stringify(w.prepare('SELECT id, name, aliases, category FROM foods ORDER BY id').all())).digest('hex').slice(0, 10)
  w.prepare('INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)').run('seed_version', version)
  w.close()
  writeFileSync(join(ROOT, 'public/db/seed.json'), JSON.stringify({ version, bytes: statSync(DB).size }) + '\n')
}

console.log(`${add.length} aggiunti, ${skipped.length} già presenti`)
console.log(skipped.join('\n'))
console.log('--- categorie')
const by = {}
for (const f of add) (by[classify(f.name)] ??= []).push(f.name)
for (const [c, l] of Object.entries(by)) console.log(c + ': ' + l.join(', '))
