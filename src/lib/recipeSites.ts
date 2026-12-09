/** I siti di ricette consultati: nomi, colori, indirizzi e richiesta delle pagine. */
import { CapacitorHttp } from '@capacitor/core'
import { norm, stem } from './nlp'

export type SiteId = 'gz' | 'fb' | 'tg' | 'cu' | 'bu'

export interface Site {
  id: SiteId
  name: string
  /** nome breve per l'etichetta colorata */
  short: string
  color: string
  /** indirizzo di una pagina ricetta */
  recipe: RegExp
  /** ricerca sul sito, da aprire nel browser */
  search: (q: string) => string
}

const plus = (q: string) => encodeURIComponent(q.trim().toLowerCase()).replace(/%20/g, '+')

export const SITES: Record<SiteId, Site> = {
  gz: {
    id: 'gz',
    name: 'Giallo Zafferano',
    short: 'Giallo Zafferano',
    color: '#c98500',
    recipe: /^https:\/\/ricette\.giallozafferano\.it\/[^/?#]+\.html$/,
    search: (q) => `https://www.giallozafferano.it/ricerca-ricette/${plus(q)}/`,
  },
  fb: {
    id: 'fb',
    name: 'Fatto in casa da Benedetta',
    short: 'Benedetta',
    color: '#d6456b',
    recipe: /^https:\/\/www\.fattoincasadabenedetta\.it\/ricetta\/[^/?#]+\/$/,
    search: (q) => `https://www.fattoincasadabenedetta.it/?s=${plus(q)}`,
  },
  tg: {
    id: 'tg',
    name: 'Tavolartegusto',
    short: 'Tavolartegusto',
    color: '#1f8a68',
    recipe: /^https:\/\/www\.tavolartegusto\.it\/ricetta\/[^/?#]+\/$/,
    search: (q) => `https://www.tavolartegusto.it/?s=${plus(q)}`,
  },
  cu: {
    id: 'cu',
    name: 'Il Cucchiaio d’Argento',
    short: 'Cucchiaio d’Argento',
    color: '#2f6fdb',
    recipe: /^https:\/\/www\.cucchiaio\.it\/ricetta\/[^/?#]+\/$/,
    search: (q) => `https://www.cucchiaio.it/ricerca.html?param=${encodeURIComponent(q.trim())}&_charset_=UTF-8`,
  },
  bu: {
    id: 'bu',
    name: 'Buonissimo',
    short: 'Buonissimo',
    color: '#7c4dff',
    recipe: /^https:\/\/www\.buonissimo\.it\/lericette\/[^/?#]+$/,
    search: (q) => `https://www.buonissimo.it/search/${plus(q)}/`,
  },
}

export const SITE_LIST = Object.values(SITES)
/** "A, B e C" */
export const SITE_NAMES = SITE_LIST.map((s) => s.name).join(', ').replace(/, ([^,]*)$/, ' e $1')

export const siteOf = (url: string): Site | undefined => SITE_LIST.find((s) => s.recipe.test(url))

/* ---------- parole ---------- */

const SKIP = new Set(['del', 'dei', 'della', 'delle', 'con', 'per', 'alla', 'allo', 'alle', 'agli'])

/** radici delle parole di un testo, per confrontare singolari e plurali */
export const stems = (s: string) =>
  norm(s)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !SKIP.has(w))
    .map(stem)

/* ---------- rete ---------- */

export type RecipeFail = 'offline' | 'rete' | 'sito'
export class RecipeError extends Error {
  kind: RecipeFail
  constructor(kind: RecipeFail) {
    super(kind)
    this.kind = kind
  }
}
export const failText: Record<RecipeFail, string> = {
  offline: 'Per le ricette serve la connessione a Internet.',
  rete: 'Il sito non è raggiungibile. Controlla la connessione e riprova.',
  sito: 'La pagina non è leggibile dall’app: aprila direttamente sul sito.',
}

export async function fetchText(url: string, accept = 'text/html'): Promise<string> {
  if (navigator.onLine === false) throw new RecipeError('offline')
  let r
  try {
    r = await CapacitorHttp.get({
      url,
      headers: { Accept: accept, 'User-Agent': navigator.userAgent },
      responseType: 'text',
      connectTimeout: 12000,
      readTimeout: 15000,
    })
  } catch {
    throw new RecipeError('rete')
  }
  if (r.status >= 400) throw new RecipeError('sito')
  return String(r.data)
}

/** file binario (es. elenco compresso): CapacitorHttp lo consegna in base64 */
export async function fetchBytes(url: string): Promise<Uint8Array> {
  if (navigator.onLine === false) throw new RecipeError('offline')
  let r
  try {
    r = await CapacitorHttp.get({
      url,
      headers: { Accept: '*/*', 'User-Agent': navigator.userAgent },
      responseType: 'blob',
      connectTimeout: 12000,
      readTimeout: 30000,
    })
  } catch {
    throw new RecipeError('rete')
  }
  if (r.status >= 400) throw new RecipeError('sito')
  try {
    const bin = atob(String(r.data))
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  } catch {
    throw new RecipeError('sito')
  }
}

/** testo di un file gzip; se non è compresso lo restituisce com'è */
export async function gunzipText(bytes: Uint8Array): Promise<string> {
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return new TextDecoder().decode(bytes)
  try {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))
    return await new Response(stream).text()
  } catch {
    throw new RecipeError('sito')
  }
}
