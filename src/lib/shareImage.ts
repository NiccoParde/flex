/**
 * Immagine da condividere con il riepilogo di un allenamento, disegnata su canvas (nessun server).
 * Opzioni: formato (storia 9:16 o quadrata), sfondo (nero, colore principale, una delle foto) e blocchi da mostrare.
 */
import { fmtN } from './calc'

export interface ShareData {
  name: string
  date: string
  duration: string
  volume: string
  sets: number
  exercises: { name: string; best: string; sets: number; pr: boolean }[]
  records: { name: string; what: string }[]
  muscles: string[]
  photos: string[]
}

export interface ShareOpts {
  format: 'story' | 'square'
  bg: 'nero' | 'colore' | 'foto'
  photo: number
  showExercises: boolean
  showRecords: boolean
  showMuscles: boolean
  accent: string
}

export const FONT = '"Inter Variable", system-ui, sans-serif'
const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image()
    i.onload = () => res(i)
    i.onerror = rej
    i.src = src
  })

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
}

function wrap(c: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number) {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w
    if (c.measureText(t).width > maxW && cur) {
      lines.push(cur)
      cur = w
    } else cur = t
  }
  if (cur) lines.push(cur)
  if (lines.length > maxLines) {
    lines.length = maxLines
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…'
  }
  return lines
}

const TROPHY = [
  'M6 9H4.5a2.5 2.5 0 0 1 0-5H6',
  'M18 9h1.5a2.5 2.5 0 0 0 0-5H18',
  'M4 22h16',
  'M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22',
  'M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22',
  'M18 2H6v7a6 6 0 0 0 12 0V2Z',
]
export function trophy(c: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(size / 24, size / 24)
  c.strokeStyle = color
  c.lineWidth = 2
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (const d of TROPHY) c.stroke(new Path2D(d))
  c.restore()
}

export async function renderWorkoutImage(d: ShareData, o: ShareOpts): Promise<HTMLCanvasElement> {
  await document.fonts?.load(`700 40px ${FONT}`).catch(() => {})
  await document.fonts?.load(`500 40px ${FONT}`).catch(() => {})
  const W = 1080
  const H = o.format === 'story' ? 1920 : 1080
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const c = cv.getContext('2d')!

  // sfondo
  c.fillStyle = '#000'
  c.fillRect(0, 0, W, H)
  if (o.bg === 'foto' && d.photos[o.photo]) {
    const img = await loadImg(d.photos[o.photo]).catch(() => null)
    if (img) {
      const k = Math.max(W / img.width, H / img.height)
      c.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k)
    }
    const g = c.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, 'rgba(0,0,0,.55)')
    g.addColorStop(0.45, 'rgba(0,0,0,.55)')
    g.addColorStop(1, 'rgba(0,0,0,.88)')
    c.fillStyle = g
    c.fillRect(0, 0, W, H)
  } else {
    const g = c.createLinearGradient(0, H, 0, H * 0.25)
    g.addColorStop(0, o.bg === 'colore' ? o.accent : o.accent + '55')
    g.addColorStop(1, o.accent + '00')
    c.globalAlpha = o.bg === 'colore' ? 0.55 : 0.35
    c.fillStyle = g
    c.fillRect(0, 0, W, H)
    c.globalAlpha = 1
  }

  const P = 84
  let y = 120
  c.textBaseline = 'alphabetic'
  c.fillStyle = 'rgba(255,255,255,.55)'
  c.font = `700 30px ${FONT}`
  c.letterSpacing = '8px'
  c.fillText('FLEX', P, y)
  c.letterSpacing = '0px'
  c.textAlign = 'right'
  c.font = `500 30px ${FONT}`
  c.fillText(d.date, W - P, y)
  c.textAlign = 'left'

  const y0 = y + (o.format === 'story' ? 150 : 110)
  /** disegna titolo, numeri, record, esercizi e muscoli; restituisce la y finale */
  const content = (c: CanvasRenderingContext2D): number => {
    let y = y0
    c.textBaseline = 'alphabetic'
    c.textAlign = 'left'
    // titolo
    c.fillStyle = '#fff'
    c.font = `800 ${o.format === 'story' ? 92 : 80}px ${FONT}`
    const lines = wrap(c, d.name, W - P * 2, 2)
    for (const l of lines) {
      c.fillText(l, P, y)
      y += o.format === 'story' ? 104 : 90
    }

    // numeri
    y += 30
    const stats = [
      ['Durata', d.duration],
      ['Volume', d.volume],
      ['Serie', String(d.sets)],
    ]
    const colW = (W - P * 2) / 3
    stats.forEach(([label, v], i) => {
      const x = P + colW * i
      c.fillStyle = '#fff'
      c.font = `800 ${o.format === 'story' ? 64 : 56}px ${FONT}`
      c.fillText(v, x, y + 56)
      c.fillStyle = 'rgba(255,255,255,.55)'
      c.font = `500 28px ${FONT}`
      c.fillText(label, x, y + 100)
    })
    y += 170

    // record
    const room = () => H - y - 170
    if (o.showRecords && d.records.length) {
      const n = Math.min(d.records.length, o.format === 'story' ? 4 : 2)
      const h = 70 + n * 52
      if (room() > h) {
        c.fillStyle = 'rgba(255,214,10,.14)'
        rr(c, P, y, W - P * 2, h, 36)
        c.fill()
        trophy(c, P + 30, y + 24, 44, '#ffd60a')
        c.fillStyle = '#ffd60a'
        c.font = `700 34px ${FONT}`
        c.fillText(`${d.records.length} ${d.records.length === 1 ? 'nuovo record' : 'nuovi record'}`, P + 92, y + 56)
        c.fillStyle = '#fff'
        c.font = `500 30px ${FONT}`
        d.records.slice(0, n).forEach((r, i) => {
          const t = `${r.name} · ${r.what}`
          c.fillText(t.length > 46 ? t.slice(0, 45) + '…' : t, P + 32, y + 104 + i * 52)
        })
        y += h + 36
      }
    }

    // esercizi
    if (o.showExercises && d.exercises.length) {
      const rowH = 84
      const max = Math.max(0, Math.min(d.exercises.length, Math.floor((room() - (o.showMuscles ? 130 : 0) - 60) / rowH)))
      if (max > 0) {
        c.fillStyle = 'rgba(255,255,255,.55)'
        c.font = `700 26px ${FONT}`
        c.letterSpacing = '4px'
        c.fillText('ESERCIZI', P, y + 20)
        c.letterSpacing = '0px'
        y += 52
        d.exercises.slice(0, max).forEach((e) => {
          c.fillStyle = 'rgba(255,255,255,.08)'
          rr(c, P, y, W - P * 2, rowH - 12, 26)
          c.fill()
          c.fillStyle = '#fff'
          c.font = `600 33px ${FONT}`
          const nm = e.name.length > 26 ? e.name.slice(0, 25) + '…' : e.name
          c.fillText(nm, P + 28, y + 44)
          if (e.pr) trophy(c, P + 36 + c.measureText(nm).width, y + 18, 34, '#ffd60a')
          c.textAlign = 'right'
          c.fillStyle = 'rgba(255,255,255,.65)'
          c.font = `500 29px ${FONT}`
          c.fillText(`${e.sets} × ${e.best}`, W - P - 28, y + 44)
          c.textAlign = 'left'
          y += rowH
        })
        if (d.exercises.length > max) {
          c.fillStyle = 'rgba(255,255,255,.55)'
          c.font = `500 28px ${FONT}`
          c.fillText(`+ altri ${d.exercises.length - max}`, P + 6, y + 30)
          y += 52
        }
        y += 16
      }
    }

    // muscoli
    if (o.showMuscles && d.muscles.length && room() > 90) {
      let x = P
      c.font = `600 28px ${FONT}`
      for (const m of d.muscles.slice(0, 8)) {
        const w = c.measureText(m).width + 44
        if (x + w > W - P) break
        c.fillStyle = 'rgba(255,255,255,.12)'
        rr(c, x, y, w, 60, 30)
        c.fill()
        c.fillStyle = '#fff'
        c.fillText(m, x + 22, y + 40)
        x += w + 14
      }
    }

    return y
  }
  // nella storia il blocco viene centrato verticalmente: prima lo si misura, poi lo si disegna spostato
  const probe = document.createElement('canvas')
  probe.width = W
  probe.height = H
  const end = content(probe.getContext('2d')!)
  const shift = o.format === 'story' ? Math.max(0, Math.min(520, (H - 170 - end) / 2 - 10)) : 0
  c.save()
  c.translate(0, shift)
  content(c)
  c.restore()

  // firma
  c.fillStyle = 'rgba(255,255,255,.4)'
  c.font = `500 26px ${FONT}`
  c.textAlign = 'center'
  c.fillText(`Registrato con Flex · ${fmtN(d.sets)} serie`, W / 2, H - 70)
  c.textAlign = 'left'
  return cv
}
