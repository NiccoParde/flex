/**
 * Risultati dell'allenamento sopra una foto. La foto salvata resta pulita: si ricorda solo cosa
 * mostrare, e l'immagine composta si disegna quando serve (così si può cambiare idea).
 */
import { FONT, trophy, type ShareData } from './shareImage'
import type { PhotoStat } from './types'

export const PHOTO_STATS: { v: PhotoStat; label: string }[] = [
  { v: 'name', label: 'Nome' },
  { v: 'date', label: 'Data' },
  { v: 'duration', label: 'Durata' },
  { v: 'volume', label: 'Volume' },
  { v: 'sets', label: 'Serie' },
  { v: 'records', label: 'Record' },
  { v: 'exercises', label: 'Esercizi' },
  { v: 'muscles', label: 'Muscoli' },
]
export const DEFAULT_STATS: PhotoStat[] = ['name', 'date', 'duration', 'volume', 'sets']

/** chiave di una foto che non cambia se cambia il suo posto tra le altre */
export const photoKey = (p: string) => `${p.length}.${p.slice(-48)}`

export const loadPhoto = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image()
    i.onload = () => res(i)
    i.onerror = () => rej(new Error('foto non leggibile'))
    i.src = src
  })

/** testo tagliato con i puntini perché stia in una larghezza */
function fit(c: CanvasRenderingContext2D, text: string, max: number) {
  if (c.measureText(text).width <= max) return text
  let t = text
  while (t.length > 1 && c.measureText(t + '…').width > max) t = t.slice(0, -1)
  return t.trimEnd() + '…'
}

interface Block {
  h: number
  draw: (y: number) => void
}

/** disegna i risultati scelti nella parte bassa di un'immagine larga `W` e alta `H` */
export function drawResults(c: CanvasRenderingContext2D, W: number, H: number, d: ShareData, show: PhotoStat[]) {
  if (!show.length) return
  const has = (s: PhotoStat) => show.includes(s)
  // le misure sono pensate per 1080 punti di larghezza; nelle foto orizzontali si rimpiccioliscono
  const k = Math.min(W, H * 0.9) / 1080
  const P = 60 * k
  const inner = W - P * 2
  const font = (weight: number, size: number) => (c.font = `${weight} ${size * k}px ${FONT}`)
  const soft = 'rgba(255,255,255,.7)'
  const text = (t: string, x: number, y: number, color = '#fff') => {
    c.fillStyle = color
    c.fillText(t, x, y)
  }

  const blocks: Block[] = []
  blocks.push({
    h: 44 * k,
    draw: (y) => {
      font(800, 32)
      c.letterSpacing = `${7 * k}px`
      text('FLEX', P, y + 32 * k)
      const w = c.measureText('FLEX').width
      c.letterSpacing = '0px'
      font(500, 30)
      if (has('date')) text(d.date, P + w + 20 * k, y + 32 * k, soft)
    },
  })
  if (has('name'))
    blocks.push({
      h: 82 * k,
      draw: (y) => {
        font(800, 68)
        text(fit(c, d.name, inner), P, y + 66 * k)
      },
    })

  const stats = (
    [
      ['duration', 'Durata', d.duration],
      ['volume', 'Volume', d.volume],
      ['sets', 'Serie', String(d.sets)],
    ] as const
  ).filter(([id]) => has(id))
  if (stats.length)
    blocks.push({
      h: 104 * k,
      draw: (y) => {
        const col = inner / 3
        stats.forEach(([, label, v], i) => {
          font(800, 52)
          text(fit(c, v, col - 16 * k), P + col * i, y + 52 * k)
          font(500, 28)
          text(label, P + col * i, y + 92 * k, soft)
        })
      },
    })

  if (has('records') && d.records.length) {
    const list = d.records.slice(0, 3)
    blocks.push({
      h: (52 + list.length * 42) * k,
      draw: (y) => {
        trophy(c, P, y + 4 * k, 40 * k, '#ffd60a')
        font(700, 34)
        text(`${d.records.length} ${d.records.length === 1 ? 'nuovo record' : 'nuovi record'}`, P + 54 * k, y + 36 * k, '#ffd60a')
        font(500, 30)
        list.forEach((r, i) => text(fit(c, `${r.name} · ${r.what}`, inner), P, y + (80 + i * 42) * k))
      },
    })
  }

  const muscles: Block | null =
    has('muscles') && d.muscles.length
      ? {
          h: 62 * k,
          draw: (y) => {
            font(600, 28)
            let x = P
            for (const m of d.muscles) {
              const w = c.measureText(m).width + 40 * k
              if (x + w > W - P) break
              c.fillStyle = 'rgba(255,255,255,.18)'
              c.beginPath()
              c.roundRect(x, y, w, 58 * k, 29 * k)
              c.fill()
              text(m, x + 20 * k, y + 39 * k)
              x += w + 12 * k
            }
          },
        }
      : null

  const gap = 24 * k
  if (has('exercises') && d.exercises.length) {
    // quanti esercizi stanno senza coprire più di tre quarti della foto
    const used = blocks.reduce((a, b) => a + b.h + gap, 0) + (muscles ? muscles.h + gap : 0)
    const room = Math.max(0, Math.floor((H * 0.74 - used) / (46 * k)))
    const n = Math.min(d.exercises.length, room)
    const more = d.exercises.length - n
    if (n > 0)
      blocks.push({
        h: (n + (more ? 1 : 0)) * 46 * k,
        draw: (y) => {
          d.exercises.slice(0, n).forEach((e, i) => {
            const base = y + (i * 46 + 34) * k
            font(500, 30)
            const value = `${e.sets} × ${e.best}`
            const vw = c.measureText(value).width
            text(value, W - P - vw, base, soft)
            font(600, 32)
            text(fit(c, e.name, inner - vw - 40 * k), P, base)
          })
          if (more) {
            font(500, 28)
            text(`+ altri ${more}`, P, y + (n * 46 + 32) * k, soft)
          }
        },
      })
  }
  if (muscles) blocks.push(muscles)

  const total = blocks.reduce((a, b) => a + b.h, 0) + gap * (blocks.length - 1)
  const top = H - P - total
  c.save()
  c.textAlign = 'left'
  c.textBaseline = 'alphabetic'
  // sfumatura scura sotto il testo, per leggerlo anche sulle foto chiare
  const from = Math.max(0, top - 180 * k)
  const g = c.createLinearGradient(0, from, 0, H)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(Math.min(0.9, (180 * k) / (H - from)), 'rgba(0,0,0,.6)')
  g.addColorStop(1, 'rgba(0,0,0,.85)')
  c.fillStyle = g
  c.fillRect(0, from, W, H - from)
  let y = top
  for (const b of blocks) {
    b.draw(y)
    y += b.h + gap
  }
  c.restore()
}

const fonts = async () => {
  await document.fonts?.load(`800 40px ${FONT}`).catch(() => {})
  await document.fonts?.load(`500 40px ${FONT}`).catch(() => {})
}

/** la foto con sopra i risultati */
export async function composePhoto(photo: string, d: ShareData, show: PhotoStat[]): Promise<HTMLCanvasElement> {
  await fonts()
  const img = await loadPhoto(photo)
  const cv = document.createElement('canvas')
  cv.width = img.naturalWidth
  cv.height = img.naturalHeight
  const c = cv.getContext('2d')!
  c.drawImage(img, 0, 0)
  drawResults(c, cv.width, cv.height, d, show)
  return cv
}
