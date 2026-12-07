/**
 * Ranking deterministico per la ricerca testuale (nessuna IA).
 * FTS5 fornisce i candidati (prefissi + trigrammi), qui si riordinano con
 * copertura dei token, distanza di Damerau-Levenshtein (refusi) e piccoli bonus di sorgente.
 */

export const normText = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’`]/g, ' ')
    .replace(/[^a-z0-9%\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const STOP = new Set(['di', 'del', 'della', 'dei', 'delle', 'con', 'al', 'alla', 'il', 'la', 'le', 'lo', 'i', 'in', 'e', 'da', 'a', 'per'])

export const qTokens = (s: string) => normText(s).split(' ').filter((t) => t && !STOP.has(t))

/** Damerau-Levenshtein (trasposizioni adiacenti) con uscita anticipata oltre `max` */
export function dl(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  const n = a.length
  const m = b.length
  let prev2 = new Array<number>(m + 1).fill(0)
  let prev = Array.from({ length: m + 1 }, (_, j) => j)
  for (let i = 1; i <= n; i++) {
    const cur = new Array<number>(m + 1)
    cur[0] = i
    let rowMin = cur[0]
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1)
      cur[j] = v
      if (v < rowMin) rowMin = v
    }
    if (rowMin > max) return max + 1
    prev2 = prev
    prev = cur
  }
  return prev[m]
}

/** somiglianza 0..1 tra un token della query e un token del candidato */
export function tokSim(q: string, c: string): number {
  if (q === c) return 1
  if (c.startsWith(q)) return q.length >= 3 ? 0.92 : 0.7
  if (q.length >= 4 && q.startsWith(c) && c.length >= 4) return 0.85 // "pomodori" vs "pomodor"
  // plurale/singolare italiano: stesso tema, vocale finale diversa
  if (q.length >= 4 && c.length >= 4 && q.slice(0, -1) === c.slice(0, -1)) return 0.9
  if (q.length >= 4) {
    const d = Math.min(dl(q, c, 2), c.length > q.length + 1 ? dl(q, c.slice(0, q.length + 1), 2) : 3)
    if (d === 1) return 0.75
    if (d === 2 && q.length >= 7) return 0.55
  }
  if (q.length >= 4 && c.includes(q)) return 0.6
  return 0
}

export interface RankInput {
  name: string
  aliases?: string
  brand?: string | null
  boost?: number
}

/** punteggio 0..~130 */
export function rankScore(query: string, it: RankInput): number {
  const q = qTokens(query)
  if (!q.length) return 0
  const qFull = normText(query)
  const fields = [
    { text: it.name, w: 1 },
    ...(it.aliases ? it.aliases.split(',').map((a) => ({ text: a, w: 0.92 })) : []),
  ]
  let best = 0
  for (const f of fields) {
    const full = normText(f.text)
    if (!full) continue
    const ct = full.split(' ').filter((t) => !STOP.has(t))
    const bt = it.brand ? qTokens(it.brand) : []
    let sum = 0
    let hits = 0
    for (const qt of q) {
      let m = 0
      for (const c of ct) m = Math.max(m, tokSim(qt, c))
      for (const c of bt) m = Math.max(m, tokSim(qt, c) * 0.9)
      sum += m
      if (m > 0) hits++
    }
    if (!hits) continue
    const cover = sum / q.length
    const extra = Math.max(0, ct.length - hits)
    let s = cover * 80 - extra * 3
    if (full === qFull) s += 30
    else if (full.startsWith(qFull)) s += 14
    else if (ct[0] && q[0] && tokSim(q[0], ct[0]) >= 0.9) s += 6
    best = Math.max(best, s * f.w)
  }
  return best ? best + (it.boost ?? 0) : 0
}

/** trigrammi della query per la ricerca "fuzzy" su FTS5 trigram */
export function trigramQuery(query: string): string | null {
  const grams = new Set<string>()
  for (const t of qTokens(query)) {
    if (t.length < 3) continue
    for (let i = 0; i + 3 <= t.length; i++) grams.add(t.slice(i, i + 3))
  }
  if (!grams.size) return null
  return [...grams].map((g) => `"${g}"`).join(' OR ')
}

/** query FTS5 a prefissi: ogni token deve comparire (come inizio di parola) */
export function prefixQuery(query: string): string | null {
  const t = qTokens(query)
  if (!t.length) return null
  return t.map((x) => `"${x}"*`).join(' ')
}
