/**
 * Benedetta, Tavolartegusto, Il Cucchiaio d'Argento e Buonissimo: le loro regole per i programmi vietano
 * le pagine di ricerca (o non ne hanno di leggibili), ma pubblicano l'elenco delle ricette (sitemap).
 * L'app lo scarica ogni due settimane, ne tiene indirizzo, foto e titolo, e cerca per parole sul telefono.
 * La pagina si legge solo quando serve.
 */
import { createStore, get, set } from 'idb-keyval'
import { fetchBytes, fetchText, gunzipText, RecipeError, stems, type SiteId } from './recipeSites'

type IndexedSite = Exclude<SiteId, 'gz'>

interface Source {
  base: string
  /** elenco dei file dell'elenco */
  index: string
  /** quali file dell'elenco contengono ricette */
  maps: RegExp
  /** nome della ricetta nell'indirizzo */
  slug: RegExp
  url: (slug: string) => string
}

const RICETTA = /\/ricetta\/([^/<?#]+)\/$/

export const SOURCES: Record<IndexedSite, Source> = {
  fb: {
    base: 'https://www.fattoincasadabenedetta.it',
    index: 'https://www.fattoincasadabenedetta.it/sitemap_index.xml',
    maps: /\/recipe-sitemap\d*\.xml$/,
    slug: RICETTA,
    url: (s) => `https://www.fattoincasadabenedetta.it/ricetta/${s}/`,
  },
  tg: {
    base: 'https://www.tavolartegusto.it',
    index: 'https://www.tavolartegusto.it/sitemap_index.xml',
    maps: /\/post-sitemap\d*\.xml$/,
    slug: RICETTA,
    url: (s) => `https://www.tavolartegusto.it/ricetta/${s}/`,
  },
  cu: {
    base: 'https://www.cucchiaio.it',
    index: 'https://www.cucchiaio.it/sitemap.xml',
    maps: /\/Sitemap-content-RICETTE\.xml$/,
    slug: RICETTA,
    url: (s) => `https://www.cucchiaio.it/ricetta/${s}/`,
  },
  bu: {
    base: 'https://www.buonissimo.it',
    index: 'https://www.buonissimo.it/sitemap_index.xml',
    maps: /\/ricette-\d+\.xml\.gz$/,
    slug: /\/lericette\/([^/<?#]+)$/,
    url: (s) => `https://www.buonissimo.it/lericette/${s}`,
  },
}

/** nome nell'indirizzo, indirizzo della foto e, se l'elenco lo indica, titolo */
export type Row = [slug: string, image: string, title?: string]
interface Saved {
  at: number
  rows: Row[]
}

const MAX_AGE = 14 * 86_400_000
const store = createStore('flex-recipes', 'index')

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#038': '&', '#39': "'" }
const unescape = (s: string) => s.replace(/&(amp|lt|gt|quot|apos|#038|#39);/g, (_, e: string) => ENTITIES[e]).trim()
/** contenuto di un elemento, anche dentro <![CDATA[ ]]> */
const text = (block: string, tag: string) => {
  const m = block.match(new RegExp(`<${tag}>\\s*(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?\\s*</${tag}>`))
  return m ? unescape(m[1]) : ''
}
const locs = (xml: string) => [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/loc>/g)].map((m) => unescape(m[1]))

export function parseSitemap(xml: string, slug: RegExp = RICETTA): Row[] {
  const out: Row[] = []
  for (const [, block] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const s = text(block, 'loc').match(slug)?.[1]
    if (!s) continue
    const title = text(block, 'image:title')
    out.push(title ? [s, text(block, 'image:loc'), title] : [s, text(block, 'image:loc')])
  }
  return out
}

/** un file dell'elenco, anche compresso (.gz) */
const sitemap = async (url: string) => (url.endsWith('.gz') ? gunzipText(await fetchBytes(url)) : fetchText(url, 'application/xml'))

async function download(site: IndexedSite): Promise<Row[]> {
  const { base, index, maps, slug } = SOURCES[site]
  const files = locs(await fetchText(index, 'application/xml')).filter((u) => u.startsWith(base) && maps.test(u))
  const rows: Row[] = []
  // uno alla volta: è un sito altrui
  for (const url of files) rows.push(...parseSitemap(await sitemap(url), slug))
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

/** si risolve quando gli elenchi dei siti sono pronti (o non si possono avere): si preparano uno dopo l'altro */
export const indexReady = async () => {
  for (const site of Object.keys(SOURCES) as IndexedSite[]) await rowsOf(site).catch(() => {})
}
/** prepara gli elenchi mentre l'utente guarda la schermata */
export const warmIndex = () => void indexReady()

/* ---------- nomi ---------- */

const D_WORDS: Record<string, string> = Object.fromEntries(
  ['oliva', 'olio', 'avena', 'uva', 'arancia', 'acero', 'autunno', 'estate', 'inverno', 'orzo', 'amore'].map((w) => ['d' + w, 'd’' + w]),
)
const NOT_ELIDED = /^(alloro|allegr|allume)/

const decode = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** "torta-allarancia-ricetta" → "Torta all’arancia"; "341_Bratwurst_con_spatzle" → "Bratwurst con spatzle" */
export function nameFromSlug(slug: string): string {
  const words = decode(slug)
    .toLowerCase()
    // numeri di archivio all'inizio ("341_") o alla fine ("-272677")
    .replace(/^\d+_/, '')
    .replace(/-\d{4,}$/, '')
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => D_WORDS[w] ?? (NOT_ELIDED.test(w) ? w : w.replace(/^(all|dall|dell|nell|sull)([aeiouh][a-z]{2,})$/, '$1’$2')))
  if (words[0] === 'ricetta' && words.length > 1) words.shift()
  if (words[words.length - 1] === 'ricetta' && words.length > 1) words.pop()
  const s = words.join(' ')
  return s ? s[0].toUpperCase() + s.slice(1) : s
}

const rowName = (row: Row) => row[2] || nameFromSlug(row[0])

/* ---------- ricerca ---------- */

/** parole che non distinguono una ricetta dall'altra */
const WEAK = new Set(stems('ricetta facile veloce veloci secondi primi piatto'))

const cache = new Map<string, Set<string>>()
const stemsOf = (row: Row) => {
  const name = rowName(row)
  let s = cache.get(name)
  if (!s) cache.set(name, (s = new Set(stems(name))))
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
    const s = stemsOf(row)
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
  return matchRows(rows, q, seed).map((row) => ({ url: SOURCES[site].url(row[0]), name: rowName(row), image: row[1] }))
}
