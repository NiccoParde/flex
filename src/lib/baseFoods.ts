/** Nomi degli alimenti di base, per gusti, dispensa e lista della spesa: senza doppioni. */
import { genericFoods } from '../db/boot'
import { ING } from './ingredients'
import { norm, stem } from './nlp'

// piatti pronti, bevande e integratori non sono ingredienti
const SKIP = new Set(['piatti', 'dolci', 'gelato', 'caffe', 'bibite', 'birra', 'vino', 'spirits', 'acqua', 'integratori', 'zuppe', 'insalate', 'pizza', 'panini'])

/** due nomi con le stesse radici sono lo stesso alimento ("Cipolla" e "Cipolle") */
export const sameFoodKey = (name: string) =>
  norm(name)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !/^(crud[oaie]|fresc[oahie]+)$/.test(w))
    .map(stem)
    .sort()
    .join(' ')

let cache: { name: string; words: string }[] = []

export function baseFoods() {
  const db = genericFoods()
  if (cache.length && cache.length >= db.length / 4) return cache
  const out = new Map<string, { name: string; words: string }>()
  const add = (name: string, aliases: string) => {
    const key = sameFoodKey(name)
    if (key && !out.has(key)) out.set(key, { name, words: norm(`${name},${aliases}`) })
  }
  for (const f of db) if (f.source === 'crea' && !SKIP.has(f.cat ?? '')) add(f.name, f.aliases ?? '')
  for (const i of ING) if (i.name) add(i.name, i.aliases)
  cache = [...out.values()]
  return cache
}

export function findBaseFoods(q: string, skip: string[] = [], limit = 10): string[] {
  const s = norm(q.trim())
  if (!s) return []
  const taken = new Set(skip.map(sameFoodKey))
  const rank = (words: string) => (words.split(',').some((w) => w.trim().startsWith(s)) ? 0 : (' ' + words.replace(/,/g, ' ')).includes(' ' + s) ? 1 : 9)
  return baseFoods()
    .map((f) => ({ f, r: rank(f.words) }))
    .filter((x) => x.r < 9 && !taken.has(sameFoodKey(x.f.name)))
    .sort((a, b) => a.r - b.r || a.f.name.length - b.f.name.length)
    .slice(0, limit)
    .map((x) => x.f.name)
}
