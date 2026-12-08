/**
 * Benedetta e Tavolartegusto: le loro regole per i programmi vietano le pagine di ricerca,
 * ma pubblicano l'elenco delle ricette (sitemap). L'app lo scarica ogni due settimane,
 * ne tiene indirizzo e foto, e cerca per parole sul telefono. La pagina si legge solo quando serve.
 */
import { createStore, get, set } from 'idb-keyval'
import { fetchText, RecipeError, stems, type SiteId } from './recipeSites'

type IndexedSite = Exclude<SiteId, 'gz'>

const SOURCES: Record<IndexedSite, { base: string; maps: RegExp }> = {
  fb: { base: 'https://www.fattoincasadabenedetta.it', maps: /\/recipe-sitemap\d*\.xml$/ },
  tg: { base: 'https://www.tavolartegusto.it', maps: /\/post-sitemap\d*\.xml$/ },
}

/** nome nell'indirizzo (…/ricetta/<slug>/) e indirizzo della foto */
type Row = [slug: string, image: string]
interface Saved {
  at: number
  rows: Row[]
}

const MAX_AGE = 14 * 86_400_000
const store = createStore('flex-recipes', 'index')

const unescape = (s: string) => s.replace(/&amp;/g, '&').replace(/&#038;/g, '&').trim()
const locs = (xml: string) => [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => unescape(m[1]))

export function parseSitemap(xml: string): Row[] {
  const out: Row[] = []
  for (const [, block] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const slug = block.match(/<loc>[^<]*\/ricetta\/([^/<]+)\/<\/loc>/)?.[1]
    if (slug) out.push([slug, unescape(block.match(/<image:loc>(.*?)<\/image:loc>/)?.[1] ?? '')])
  }
  return out
}

async function download(site: IndexedSite): Promise<Row[]> {
  const { base, maps } = SOURCES[site]
  const files = locs(await fetchText(`${base}/sitemap_index.xml`, 'application/xml')).filter((u) => u.startsWith(base) && maps.test(u))
  const rows: Row[] = []
  // uno alla volta: è un sito altrui
  for (const url of files) rows.push(...parseSitemap(await fetchText(url, 'application/xml')))
  if (!rows.length) throw new RecipeError('sito')
  return rows
}

const loaded = new Map<IndexedSite, Promise<Row[]>>()

function rowsOf(site: IndexedSite): Promise<Row[]> {
  let p = loaded.get(site)
  if (!p) {
    p = (async () => {
      const saved = await get<Saved>(site, store).catch(() => undefined)
      if (saved && Date.now() - saved.at < MAX_AGE) return saved.rows
      try {
        const rows = await download(site)
        await set(site, { at: Date.now(), rows } satisfies Saved, store).catch(() => {})
        return rows
      } catch (e) {
        // senza rete va bene anche l'elenco vecchio
        if (saved) return saved.rows
        throw e
      }
    })()
    loaded.set(site, p)
    p.catch(() => loaded.delete(site))
  }
  return p
}

/** prepara gli elenchi mentre l'utente guarda la schermata */
export const warmIndex = () => {
  for (const site of Object.keys(SOURCES) as IndexedSite[]) void rowsOf(site).catch(() => {})
}

/* ---------- nomi ---------- */

const D_WORDS: Record<string, string> = Object.fromEntries(
  ['oliva', 'olio', 'avena', 'uva', 'arancia', 'acero', 'autunno', 'estate', 'inverno', 'orzo', 'amore'].map((w) => ['d' + w, 'd’' + w]),
)
const NOT_ELIDED = /^(alloro|allegr|allume)/

/** "torta-allarancia-ricetta" → "Torta all’arancia" */
export function nameFromSlug(slug: string): string {
  const words = decodeURIComponent(slug)
    .split('-')
    .filter(Boolean)
    .map((w) => D_WORDS[w] ?? (NOT_ELIDED.test(w) ? w : w.replace(/^(all|dall|dell|nell|sull)([aeiouh][a-z]{2,})$/, '$1’$2')))
  if (words[0] === 'ricetta' && words.length > 1) words.shift()
  if (words[words.length - 1] === 'ricetta' && words.length > 1) words.pop()
  const s = words.join(' ')
  return s ? s[0].toUpperCase() + s.slice(1) : s
}

/* ---------- ricerca ---------- */

/** parole che non distinguono una ricetta dall'altra */
const WEAK = new Set(stems('ricetta facile veloce veloci secondi primi piatto'))

const cache = new Map<string, Set<string>>()
const stemsOf = (slug: string) => {
  let s = cache.get(slug)
  if (!s) cache.set(slug, (s = new Set(stems(nameFromSlug(slug)))))
  return s
}

/** numero stabile ricavato da un testo: proposte diverse da un giorno all'altro */
const hash = (s: string) => {
  let h = 7
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return h >>> 0
}

export function matchRows(rows: Row[], q: string, seed?: string, max = 24): Row[] {
  const all = stems(q)
  const strong = all.filter((w) => !WEAK.has(w))
  const words = strong.length ? strong : all
  if (!words.length) return []
  const count = words.map(() => 0)
  const scored = rows.map((row) => {
    const s = stemsOf(row[0])
    const found = words.map((w) => s.has(w))
    found.forEach((f, i) => f && count[i]++)
    return { row, found, hit: found.filter(Boolean).length, extra: s.size }
  })
  // prima chi contiene tutte le parole; se non c'è nessuno, chi ne contiene di più
  const best = scored.reduce((m, x) => Math.max(m, x.hit), 0)
  if (best < Math.ceil(words.length / 2)) return []
  // corrispondenze solo parziali: contano di più le parole rare ("verza" più di "pasta"), e ne bastano poche
  const partial = best < words.length
  const rarity = (found: boolean[]) => found.reduce((a, f, i) => a + (f ? 1 / count[i] : 0), 0)
  return scored
    .filter((x) => x.hit === best)
    .sort((a, b) => (partial ? rarity(b.found) - rarity(a.found) : 0) || (seed ? hash(seed + a.row[0]) - hash(seed + b.row[0]) : a.extra - b.extra))
    .slice(0, partial ? 6 : max)
    .map((x) => x.row)
}

export async function searchIndex(site: IndexedSite, q: string, seed?: string) {
  const rows = await rowsOf(site)
  return matchRows(rows, q, seed).map(([slug, image]) => ({ url: `${SOURCES[site].base}/ricetta/${slug}/`, name: nameFromSlug(slug), image }))
}
