/**
 * Scarica le ricette di Wikibooks (CC BY-SA 4.0) dalle API ufficiali, in italiano e in inglese.
 * Uso: node scripts/fetch-wikibooks.mjs <cartella di destinazione>
 * Produce wb-it.json e wb-en.json (titolo, categorie, testo wiki); li converte build-recipes.mjs.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const out = process.argv[2]
if (!out) throw new Error('indica la cartella di destinazione')
mkdirSync(out, { recursive: true })

const UA = 'FlexRecipeBuilder/1.0'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function api(host, params) {
  const url = `https://${host}/w/api.php?` + new URLSearchParams({ format: 'json', formatversion: '2', ...params })
  for (let i = 0; ; i++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Encoding': 'gzip' } })
    if (r.ok) return r.json()
    if (i >= 5) throw new Error(`${host}: ${r.status}`)
    await sleep((Number(r.headers.get('retry-after')) || 2 ** i) * 1000)
  }
}

async function fetchAll(host, generator) {
  const pages = new Map()
  let cont = {}
  for (let n = 1; ; n++) {
    const j = await api(host, {
      action: 'query',
      prop: 'revisions|categories',
      rvprop: 'content',
      rvslots: 'main',
      cllimit: 'max',
      ...generator,
      ...cont,
    })
    for (const p of j.query?.pages ?? []) {
      const cur = pages.get(p.pageid) ?? { title: p.title, categories: [], text: '' }
      for (const c of p.categories ?? []) cur.categories.push(c.title.replace(/^[^:]+:/, ''))
      const t = p.revisions?.[0]?.slots?.main?.content
      if (t) cur.text = t
      pages.set(p.pageid, cur)
    }
    if (n % 20 === 0) console.log(host, 'richieste:', n, 'pagine:', pages.size)
    if (!j.continue) break
    cont = j.continue
    await sleep(250)
  }
  return [...pages.values()].filter((p) => p.text && !/^#(redirect|rinvia)/i.test(p.text))
}

for (const [name, host, generator] of [
  ['wb-it', 'it.wikibooks.org', { generator: 'allpages', gapnamespace: '0', gapprefix: 'Libro di cucina/Ricette/', gapfilterredir: 'nonredirects', gaplimit: '50' }],
  ['wb-en', 'en.wikibooks.org', { generator: 'categorymembers', gcmtitle: 'Category:Recipes', gcmtype: 'page', gcmlimit: '50' }],
]) {
  const pages = await fetchAll(host, generator)
  writeFileSync(join(out, `${name}.json`), JSON.stringify(pages))
  console.log(name, pages.length, 'pagine')
}
