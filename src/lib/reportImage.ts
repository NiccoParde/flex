/** Il riepilogo come immagine PNG, disegnata su canvas con lo stile dell'app (nessun server). */
import { BACK, FRONT, type Poly } from '../ui/heatmap/body-paths'
import { CLIPS, FIGURE_H } from '../ui/heatmap/clips'
import { HEAT_EMPTY, heatColor } from './heatmap'
import type { PdfBlock } from './pdf'

const FONT = '"Inter Variable", system-ui, sans-serif'
const W = 1080
const P = 56
const PAD = 40
const INNER = W - 2 * P - 2 * PAD
const GREY = 'rgba(255,255,255,.55)'

function wrap(c: CanvasRenderingContext2D, text: string, max: number) {
  const lines: string[] = []
  let cur = ''
  for (const word of text.split(/\s+/)) {
    const next = cur ? `${cur} ${word}` : word
    if (c.measureText(next).width > max && cur) {
      lines.push(cur)
      cur = word
    } else cur = next
  }
  if (cur) lines.push(cur)
  return lines
}

function clip(c: CanvasRenderingContext2D, text: string, max: number) {
  if (c.measureText(text).width <= max) return text
  let s = text
  while (s.length > 1 && c.measureText(s + '…').width > max) s = s.slice(0, -1)
  return s + '…'
}

function figure(c: CanvasRenderingContext2D, polys: Poly[], fills: Record<string, string>, x: number, y: number, h: number) {
  const k = h / FIGURE_H
  for (const p of polys) {
    const own = p.id ? (fills[p.id] ?? HEAT_EMPTY) : null
    c.save()
    if (p.clip) {
      c.beginPath()
      for (const [cx, cy, w, ch] of CLIPS[p.clip]) c.rect(x + cx * k, y + cy * k, w * k, ch * k)
      c.clip()
    }
    const n = p.points.trim().split(/\s+/).map(Number)
    c.beginPath()
    for (let i = 0; i < n.length; i += 2) c[i ? 'lineTo' : 'moveTo'](x + n[i] * k, y + n[i + 1] * k)
    c.closePath()
    c.fillStyle = own == null ? '#26262a' : own
    c.fill()
    c.strokeStyle = '#111113'
    c.lineWidth = 2
    c.lineJoin = 'round'
    c.stroke()
    c.restore()
  }
}

/** disegna il contenuto di un riquadro a partire da `top`; restituisce la y finale */
function content(c: CanvasRenderingContext2D, b: PdfBlock, top: number) {
  const x = P + PAD
  const right = W - P - PAD
  let y = top + 62
  c.textAlign = 'left'
  c.fillStyle = '#fff'
  c.font = `700 38px ${FONT}`
  c.fillText(clip(c, b.title, INNER), x, y)
  y += 20

  for (const [k, v] of b.rows ?? []) {
    c.font = `600 28px ${FONT}`
    const lines = wrap(c, v, INNER - 410)
    y += 48
    c.fillStyle = GREY
    c.font = `500 27px ${FONT}`
    c.fillText(clip(c, k, 390), x, y)
    c.fillStyle = '#fff'
    c.font = `600 28px ${FONT}`
    c.textAlign = 'right'
    lines.forEach((l, i) => c.fillText(l, right, y + i * 36))
    c.textAlign = 'left'
    y += Math.max(0, lines.length - 1) * 36
  }

  if (b.figure) {
    const h = 540
    const w = (h / FIGURE_H) * 100
    const gap = 60
    const left = (W - 2 * w - gap) / 2
    y += 32
    figure(c, FRONT, b.figure.fills, left, y, h)
    figure(c, BACK, b.figure.fills, left + w + gap, y, h)
    y += h + 36
    c.fillStyle = GREY
    c.font = `500 24px ${FONT}`
    c.textAlign = 'center'
    c.fillText('Fronte', left + w / 2, y)
    c.fillText('Retro', left + w + gap + w / 2, y)
    c.textAlign = 'left'
    y += 26
    const g = c.createLinearGradient(x, 0, right, 0)
    for (const at of [0, 0.25, 0.5, 0.75, 1]) g.addColorStop(at, heatColor(Math.max(0.001, at)))
    c.fillStyle = g
    c.fillRect(x, y, INNER, 12)
    y += 44
    c.fillStyle = GREY
    c.font = `500 22px ${FONT}`
    c.fillText('Poche serie', x, y)
    c.textAlign = 'right'
    c.fillText('20 o più a settimana', right, y)
    c.textAlign = 'left'
  }

  if (b.chart && b.chart.points.length > 1) {
    const h = 220
    const min = Math.min(...b.chart.points)
    const max = Math.max(...b.chart.points)
    const span = max - min || 1
    y += 56
    c.fillStyle = GREY
    c.font = `500 24px ${FONT}`
    c.fillText(`${b.chart.label} · da ${String(min).replace('.', ',')} a ${String(max).replace('.', ',')}`, x, y)
    y += 24
    c.strokeStyle = '#fff'
    c.lineWidth = 4
    c.lineJoin = 'round'
    c.lineCap = 'round'
    c.beginPath()
    b.chart.points.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](x + (i / (b.chart!.points.length - 1)) * INNER, y + h - ((p - min) / span) * h))
    c.stroke()
    y += h
  }

  if (b.table && b.table.rows.length) {
    const n = b.table.head.length
    const unit = INNER / (n + 0.8)
    const at = (i: number) => x + (i === 0 ? 0 : unit * (i + 0.8))
    const col = (i: number) => (i === 0 ? unit * 1.8 : unit) - 12
    y += 56
    c.fillStyle = GREY
    c.font = `700 24px ${FONT}`
    b.table.head.forEach((t, i) => c.fillText(clip(c, t, col(i)), at(i), y))
    y += 14
    c.fillStyle = 'rgba(255,255,255,.12)'
    c.fillRect(x, y, INNER, 2)
    c.fillStyle = '#fff'
    c.font = `500 25px ${FONT}`
    for (const row of b.table.rows) {
      y += 40
      row.forEach((t, i) => c.fillText(clip(c, t, col(i)), at(i), y))
    }
  }

  if (b.note) {
    c.fillStyle = GREY
    c.font = `500 23px ${FONT}`
    y += 24
    for (const l of wrap(c, b.note, INNER)) {
      y += 32
      c.fillText(l, x, y)
    }
  }
  return y + 40
}

export async function renderReportImage(title: string, subtitle: string, blocks: PdfBlock[], footer: string): Promise<HTMLCanvasElement> {
  await Promise.all([500, 600, 700].map((w) => document.fonts?.load(`${w} 40px ${FONT}`).catch(() => [])))
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = 10
  const c = cv.getContext('2d')!

  // prima si misura, poi si disegna
  c.font = `800 58px ${FONT}`
  const heading = wrap(c, title, W - 2 * P)
  const head = 130 + heading.length * 68 + 60
  const heights = blocks.map((b) => content(c, b, 0))
  const total = head + heights.reduce((a, h) => a + h + 24, 0) + 80
  cv.height = total

  c.fillStyle = '#000'
  c.fillRect(0, 0, W, total)
  c.fillStyle = GREY
  c.font = `700 28px ${FONT}`
  c.letterSpacing = '8px'
  c.fillText('FLEX', P, 80)
  c.letterSpacing = '0px'
  c.fillStyle = '#fff'
  c.font = `800 58px ${FONT}`
  heading.forEach((l, i) => c.fillText(l, P, 160 + i * 68))
  c.fillStyle = GREY
  c.font = `500 30px ${FONT}`
  c.fillText(subtitle, P, 160 + heading.length * 68)

  let y = head
  blocks.forEach((b, i) => {
    c.fillStyle = '#111113'
    c.beginPath()
    c.roundRect(P, y, W - 2 * P, heights[i], 36)
    c.fill()
    content(c, b, y)
    y += heights[i] + 24
  })

  c.fillStyle = 'rgba(255,255,255,.4)'
  c.font = `500 23px ${FONT}`
  c.textAlign = 'center'
  c.fillText(clip(c, footer, W - 2 * P), W / 2, y + 36)
  c.textAlign = 'left'
  return cv
}
