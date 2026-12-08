/**
 * PDF minimale (A4: testo, linee, un grafico e la figura del corpo) senza librerie: usa i font Helvetica
 * già presenti in ogni lettore, con la codifica Windows-1252 per le lettere accentate.
 */
import { BACK, FRONT, type Poly } from '../ui/heatmap/body-paths'
import { CLIPS, FIGURE_H } from '../ui/heatmap/clips'

export interface PdfBlock {
  title: string
  /** coppie etichetta / valore */
  rows?: [string, string][]
  table?: { head: string[]; rows: string[][] }
  /** andamento da disegnare (es. il peso) */
  chart?: { label: string; points: number[] }
  note?: string
  /** muscoli colorati sulla figura fronte e retro (ID muscolo → #rrggbb) */
  figure?: { fills: Record<string, string> }
}

const W = 595
const H = 842
const M = 48

const CP1252: Record<number, number> = {
  0x20ac: 0x80, 0x201a: 0x82, 0x201e: 0x84, 0x2026: 0x85, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94,
  0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x2212: 0x2d, 0x2032: 0x27, 0x2033: 0x22,
}

/** testo → stringa PDF: un byte per carattere, parentesi e barre protette */
const enc = (s: string) =>
  Array.from(s, (c) => {
    const n = c.codePointAt(0)!
    const b = n < 256 ? n : (CP1252[n] ?? 63)
    const ch = String.fromCharCode(b < 32 ? 32 : b)
    return ch === '\\' || ch === '(' || ch === ')' ? '\\' + ch : ch
  }).join('')

/** larghezza approssimata in Helvetica, per andare a capo e non sovrapporre le colonne */
const width = (s: string, size: number) => s.length * size * 0.52

const wrap = (s: string, size: number, max: number) => {
  const out: string[] = []
  let line = ''
  for (const word of s.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (width(next, size) > max && line) {
      out.push(line)
      line = word
    } else line = next
  }
  if (line) out.push(line)
  return out
}

const rgb = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ')

/** una vista della figura, con l'angolo in alto a sinistra in (x, top) */
function bodyOps(polys: Poly[], fills: Record<string, string>, x: number, top: number, h: number) {
  const k = h / FIGURE_H
  const f = (v: number) => v.toFixed(2)
  return polys.map((p) => {
    const color = p.id ? (fills[p.id] ?? '#cfcfd4') : '#e8e8eb'
    const n = p.points.trim().split(/\s+/).map(Number)
    let path = ''
    for (let i = 0; i < n.length; i += 2) path += `${f(x + n[i] * k)} ${f(top - n[i + 1] * k)} ${i ? 'l' : 'm'} `
    const mask = p.clip ? CLIPS[p.clip].map(([cx, cy, w, ch]) => `${f(x + cx * k)} ${f(top - (cy + ch) * k)} ${f(w * k)} ${f(ch * k)} re`).join(' ') + ' W n ' : ''
    return `q ${mask}${rgb(color)} rg 1 G 0.5 w 1 j ${path}b Q`
  })
}

const clip = (s: string, size: number, max: number) => (width(s, size) <= max ? s : s.slice(0, Math.max(1, Math.floor(max / (size * 0.52)) - 1)) + '…')

export function buildPdf(title: string, subtitle: string, blocks: PdfBlock[], footer: string): Uint8Array {
  const pages: string[] = []
  let ops: string[] = []
  let y = H - M

  const text = (x: number, at: number, s: string, size: number, bold = false, gray = 0) => {
    ops.push(`BT /${bold ? 'B' : 'R'} ${size} Tf ${gray} g ${x} ${at} Td (${enc(s)}) Tj ET`)
  }
  const line = (at: number, gray = 0.85) => ops.push(`${gray} G 0.7 w ${M} ${at} m ${W - M} ${at} l S`)
  const newPage = () => {
    text(M, 28, footer, 8, false, 0.55)
    text(W - M - 40, 28, `Pagina ${pages.length + 1}`, 8, false, 0.55)
    pages.push(ops.join('\n'))
    ops = []
    y = H - M
  }
  const need = (h: number) => {
    if (y - h < 48) newPage()
  }

  text(M, y - 14, title, 20, true)
  y -= 32
  text(M, y, subtitle, 10, false, 0.45)
  y -= 14

  for (const b of blocks) {
    need(70)
    y -= 18
    text(M, y, b.title, 13, true)
    y -= 7
    line(y, 0.7)
    y -= 15

    for (const [k, v] of b.rows ?? []) {
      const lines = wrap(v, 10, W - 2 * M - 200)
      need(14 * lines.length)
      text(M, y, clip(k, 10, 190), 10, false, 0.4)
      lines.forEach((l, i) => text(M + 200, y - i * 13, l, 10, true))
      y -= 14 * Math.max(1, lines.length)
    }

    if (b.figure) {
      const h = 220
      const w = (h / FIGURE_H) * 100
      need(h + 24)
      const left = (W - 2 * w - 30) / 2
      y -= 8
      ops.push(...bodyOps(FRONT, b.figure.fills, left, y, h), ...bodyOps(BACK, b.figure.fills, left + w + 30, y, h))
      y -= h + 12
      text(left + w / 2 - 14, y, 'Fronte', 9, false, 0.45)
      text(left + w * 1.5 + 30 - 12, y, 'Retro', 9, false, 0.45)
      y -= 8
    }

    if (b.chart && b.chart.points.length > 1) {
      const h = 90
      need(h + 30)
      const min = Math.min(...b.chart.points)
      const max = Math.max(...b.chart.points)
      const span = max - min || 1
      const x0 = M + 34
      const x1 = W - M
      y -= 6
      text(M, y, b.chart.label, 9, false, 0.45)
      y -= 8
      text(M, y - 6, max.toFixed(1).replace('.', ','), 8, false, 0.5)
      text(M, y - h, min.toFixed(1).replace('.', ','), 8, false, 0.5)
      const pts = b.chart.points.map((p, i) => `${(x0 + (i / (b.chart!.points.length - 1)) * (x1 - x0)).toFixed(1)} ${(y - h + ((p - min) / span) * (h - 6)).toFixed(1)}`)
      ops.push(`0.1 G 1.4 w 1 j 1 J ${pts[0]} m ${pts.slice(1).map((p) => `${p} l`).join(' ')} S`)
      y -= h + 16
    }

    if (b.table && b.table.rows.length) {
      const n = b.table.head.length
      // la prima colonna è più larga
      const unit = (W - 2 * M) / (n + 0.8)
      const x = (i: number) => M + (i === 0 ? 0 : unit * (i + 0.8))
      const col = (i: number) => (i === 0 ? unit * 1.8 : unit) - 6
      const head = () => {
        b.table!.head.forEach((c, i) => text(x(i), y, clip(c, 9, col(i)), 9, true, 0.35))
        y -= 5
        line(y)
        y -= 12
      }
      need(40)
      y -= 4
      head()
      for (const row of b.table.rows) {
        if (y - 13 < 48) {
          newPage()
          head()
        }
        row.forEach((c, i) => text(x(i), y, clip(c, 9.5, col(i)), 9.5))
        y -= 13
      }
    }

    if (b.note) {
      for (const l of wrap(b.note, 9, W - 2 * M)) {
        need(12)
        text(M, y - 2, l, 9, false, 0.45)
        y -= 12
      }
    }
  }
  newPage()

  // oggetti: 1 catalogo, 2 elenco pagine, 3-4 font, poi coppie pagina/contenuto
  const objects: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ]
  pages.forEach((content, i) => {
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /R 3 0 R /B 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`)
    objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`)
  })

  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'
  const offsets = objects.map((o, i) => {
    const at = out.length
    out += `${i + 1} 0 obj\n${o}\nendobj\n`
    return at
  })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Uint8Array.from(out, (c) => c.charCodeAt(0) & 255)
}
