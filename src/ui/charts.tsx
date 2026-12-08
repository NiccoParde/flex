import { ChartArea, ChartColumn, ChartLine } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { fmtN } from '../lib/calc'
import type { ChartKind } from '../lib/theme'
import { useStore } from '../store'
import { cx } from './kit'

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(320)
  useLayoutEffect(() => {
    if (!ref.current) return
    setW(ref.current.clientWidth)
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

/**
 * Le etichette dei grafici (`data-tip`) non devono finire sotto i pulsanti sovrapposti (`data-float`):
 * quelli che le coprirebbero si spostano in su finché l'etichetta resta visibile.
 */
function dodge() {
  const tips = [...document.querySelectorAll('[data-tip]')].map((e) => e.getBoundingClientRect())
  for (const el of document.querySelectorAll<HTMLElement>('[data-float]')) {
    const r = el.getBoundingClientRect()
    // posizione senza lo spostamento in corso
    const cur = parseFloat(getComputedStyle(el).translate.split(' ')[1] ?? '0') || 0
    const top = r.top - cur
    const bottom = r.bottom - cur
    let shift = 0
    for (const t of tips) if (t.width && t.left < r.right && t.right > r.left && t.top < bottom && t.bottom > top) shift = Math.max(shift, bottom - t.top + 6)
    el.style.transition = 'translate 160ms ease-out'
    el.style.translate = shift ? `0 ${-shift}px` : ''
  }
}

function useDodge(...deps: unknown[]) {
  useLayoutEffect(() => {
    dodge()
    return () => {
      // l'etichetta sta per sparire: i pulsanti tornano al loro posto
      requestAnimationFrame(dodge)
    }
  }, deps)
}

export interface Pt {
  x: string // etichetta
  y: number
}

/**
 * Linea singola stile "broker": linea bianca 2px, area sfumata, crosshair al tocco.
 * onScrub restituisce il punto selezionato così il titolo può mostrarne il valore.
 */
export function LineChart({
  data,
  height = 180,
  color = 'var(--color-accent)',
  goal,
  onScrub,
  fmt = (v) => fmtN(v, 1),
  showAxis = true,
  smooth = true,
  area = true,
  extra = [],
}: {
  data: Pt[]
  /** altre linee sugli stessi punti (es. medie mobili) */
  extra?: ExtraLine[]
  height?: number
  color?: string
  area?: boolean
  goal?: number
  onScrub?: (p: Pt | null, i: number | null) => void
  fmt?: (v: number) => string
  showAxis?: boolean
  smooth?: boolean
}) {
  const [ref, w] = useWidth()
  const gid = useId().replace(/:/g, '')
  const [hi, setHi] = useState<number | null>(null)
  useDodge(hi, goal, w, data.length)
  const padT = 16
  const padB = showAxis ? 22 : 6
  const h = height
  if (data.length < 2) {
    return (
      <div ref={ref} style={{ height }} className="flex items-center justify-center text-[13px] text-dim">
        Servono almeno 2 dati
      </div>
    )
  }
  const ys = data.map((d) => d.y)
  if (goal != null) ys.push(goal)
  for (const e of extra) ys.push(...e.values.filter(Number.isFinite))
  let min = Math.min(...ys)
  let max = Math.max(...ys)
  const span = max - min || Math.max(1, Math.abs(max) * 0.1)
  min -= span * 0.12
  max += span * 0.12
  const X = (i: number) => (i / (data.length - 1)) * (w - 2) + 1
  const Y = (v: number) => padT + (1 - (v - min) / (max - min)) * (h - padT - padB)
  const pts = data.map((d, i) => [X(i), Y(d.y)] as const)

  let path = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 1; i < pts.length; i++) {
    if (smooth) {
      const [x0, y0] = pts[i - 1]
      const [x1, y1] = pts[i]
      const mx = (x0 + x1) / 2
      path += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`
    } else path += ` L${pts[i][0]},${pts[i][1]}`
  }
  const areaPath = `${path} L${pts[pts.length - 1][0]},${h - padB} L${pts[0][0]},${h - padB} Z`

  const pick = (clientX: number, el: Element) => {
    const r = el.getBoundingClientRect()
    const i = Math.round(((clientX - r.left) / r.width) * (data.length - 1))
    const c = Math.max(0, Math.min(data.length - 1, i))
    setHi(c)
    onScrub?.(data[c], c)
  }
  const clear = () => {
    setHi(null)
    onScrub?.(null, null)
  }

  const labelIdx = [0, Math.floor((data.length - 1) / 2), data.length - 1]

  return (
    <div ref={ref} className="relative touch-none select-none" style={{ height }}>
      <svg
        width={w}
        height={h}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
        onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons) && pick(e.clientX, e.currentTarget)}
        onPointerUp={(e) => e.pointerType !== 'mouse' && clear()}
        onPointerLeave={clear}
      >
        <defs>
          <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {goal != null && (
          <>
            <line x1={0} x2={w} y1={Y(goal)} y2={Y(goal)} stroke="var(--color-dim)" strokeDasharray="3 4" strokeWidth={1} />
            <text data-tip x={w - 2} y={Y(goal) - 5} textAnchor="end" fontSize="10" fill="var(--color-mute)">
              Obiettivo {fmt(goal)}
            </text>
          </>
        )}
        {area && <path d={areaPath} fill={`url(#${gid})`} />}
        <path d={path} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {extra.map((e) => (
          <path
            key={e.label}
            d={e.values.map((v, i) => (Number.isFinite(v) ? `${i && Number.isFinite(e.values[i - 1]) ? 'L' : 'M'}${X(i)},${Y(v)}` : '')).join(' ')}
            fill="none"
            stroke={e.color}
            strokeWidth={1.8}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {!area && data.length <= 16 && pts.map(([cx0, cy0], i) => <circle key={i} cx={cx0} cy={cy0} r={3} fill={color} />)}
        {hi == null && <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={4} fill={color} stroke="var(--color-black)" strokeWidth={2} />}
        {hi != null && (
          <>
            <line x1={pts[hi][0]} x2={pts[hi][0]} y1={padT - 8} y2={h - padB} stroke="var(--color-white)" strokeOpacity={0.35} strokeWidth={1} />
            <circle cx={pts[hi][0]} cy={pts[hi][1]} r={5} fill={color} stroke="var(--color-black)" strokeWidth={2} />
          </>
        )}
        {showAxis &&
          labelIdx.map((i, k) => (
            <text
              key={k}
              x={X(i)}
              y={h - 5}
              fontSize="10.5"
              fill="#666"
              textAnchor={k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}
            >
              {data[i].x}
            </text>
          ))}
      </svg>
      {hi != null && !onScrub && (
        <div
          data-tip
          className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg bg-accent px-2 py-1 text-[12px] font-semibold whitespace-nowrap text-on-accent"
          style={{ left: Math.max(40, Math.min(w - 40, pts[hi][0])) }}
        >
          {fmt(data[hi].y)} · {data[hi].x}
        </div>
      )}
    </div>
  )
}

export interface ExtraLine {
  label: string
  color: string
  /** un valore per punto; NaN dove manca */
  values: number[]
}

export interface BarPt {
  label: string
  value: number
  tip?: string
}

export function BarChart({
  data,
  height = 150,
  color = 'var(--color-accent)',
  goal,
  highlight,
  fmt = (v) => fmtN(v),
  dimZero = true,
  extra = [],
}: {
  /** linee sovrapposte alle barre (es. medie mobili) */
  extra?: ExtraLine[]
  data: BarPt[]
  height?: number
  color?: string
  goal?: number
  highlight?: number
  fmt?: (v: number) => string
  dimZero?: boolean
}) {
  const [ref, w] = useWidth()
  const [hi, setHi] = useState<number | null>(null)
  useDodge(hi, w)
  useEffect(() => {
    if (hi == null) return
    const t = setTimeout(() => setHi(null), 2500)
    return () => clearTimeout(t)
  }, [hi])
  const padB = 20
  const padT = 18
  const max = Math.max(1, goal ?? 0, ...data.map((d) => d.value), ...extra.flatMap((e) => e.values.filter(Number.isFinite))) * 1.08
  const n = data.length
  const gap = 2
  const slot = w / n
  const bw = Math.max(4, Math.min(28, slot - gap * 2 - (n > 14 ? 2 : 8)))
  const Y = (v: number) => padT + (1 - v / max) * (height - padT - padB)
  const step = n > 14 ? Math.ceil(n / 7) : 1

  return (
    <div ref={ref} className="relative select-none" style={{ height }}>
      <svg width={w} height={height}>
        {goal != null && <line x1={0} x2={w} y1={Y(goal)} y2={Y(goal)} stroke="var(--color-dim)" strokeDasharray="3 4" />}
        {data.map((d, i) => {
          const x = i * slot + (slot - bw) / 2
          const y = Y(d.value)
          const bh = Math.max(d.value > 0 ? 3 : 2, height - padB - y)
          const active = hi === i || (hi == null && highlight === i)
          const r = Math.min(4, bw / 2)
          return (
            <g key={i} onPointerDown={() => setHi(i)} className="cursor-pointer">
              <rect x={i * slot} y={0} width={slot} height={height} fill="transparent" />
              <path
                d={`M${x},${height - padB} V${height - padB - bh + r} Q${x},${height - padB - bh} ${x + r},${height - padB - bh} H${x + bw - r} Q${x + bw},${height - padB - bh} ${x + bw},${height - padB - bh + r} V${height - padB} Z`}
                fill={d.value === 0 && dimZero ? 'var(--color-s3)' : color}
                opacity={hi != null && !active ? 0.35 : highlight != null && hi == null && !active ? 0.55 : 1}
              />
              {i % step === 0 && (
                <text x={n > 14 && i === 0 ? x : i * slot + slot / 2} y={height - 5} fontSize="10.5" fill={active ? 'var(--color-white)' : 'var(--color-dim)'} textAnchor={n > 14 && i === 0 ? 'start' : n > 14 && i === n - 1 ? 'end' : 'middle'}>
                  {d.label}
                </text>
              )}
            </g>
          )
        })}
        {extra.map((e) => (
          <path
            key={e.label}
            d={e.values.map((v, i) => (Number.isFinite(v) ? `${i && Number.isFinite(e.values[i - 1]) ? 'L' : 'M'}${i * slot + slot / 2},${Y(v)}` : '')).join(' ')}
            fill="none"
            stroke={e.color}
            strokeWidth={1.8}
            strokeLinejoin="round"
            strokeLinecap="round"
            className="pointer-events-none"
          />
        ))}
      </svg>
      {hi != null && (
        <div
          data-tip
          className="anim-pop pointer-events-none absolute -translate-x-1/2 rounded-lg bg-accent px-2 py-1 text-[12px] font-semibold whitespace-nowrap text-on-accent"
          style={{ left: Math.max(44, Math.min(w - 44, hi * slot + slot / 2)), top: Math.max(0, Y(data[hi].value) - 30) }}
        >
          {data[hi].tip ?? fmt(data[hi].value)}
        </div>
      )}
    </div>
  )
}

export function Sparkline({ values, color = 'var(--color-accent)', w = 80, h = 28 }: { values: number[]; color?: string; w?: number; h?: number }) {
  if (values.length < 2) return <div style={{ width: w, height: h }} />
  const min = Math.min(...values)
  const max = Math.max(...values)
  const s = max - min || 1
  const d = values
    .map((v, i) => `${i ? 'L' : 'M'}${(i / (values.length - 1)) * w},${h - 2 - ((v - min) / s) * (h - 4)}`)
    .join(' ')
  return (
    <svg width={w} height={h}>
      <path d={d} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

const KIND_ICON = { bar: ChartColumn, line: ChartLine, area: ChartArea } as const
const KIND_LABEL = { bar: 'Barre', line: 'Linea', area: 'Area' } as const

/** Interruttore del tipo di grafico (solo i tipi sensati per quel grafico) */
export function KindSwitch({ id, kinds, value }: { id: string; kinds: ChartKind[]; value: ChartKind }) {
  const set = useStore((s) => s.setSettings)
  const charts = useStore((s) => s.settings.charts)
  if (kinds.length < 2) return null
  return (
    <div className="flex gap-0.5 rounded-full bg-s3 p-0.5">
      {kinds.map((k) => {
        const I = KIND_ICON[k as keyof typeof KIND_ICON]
        return (
          <button
            key={k}
            aria-label={KIND_LABEL[k as keyof typeof KIND_LABEL]}
            onClick={() => set({ charts: { ...charts, [id]: k } })}
            className={cx('flex h-6 w-7 items-center justify-center rounded-full', value === k ? 'bg-accent text-on-accent' : 'text-mute')}
          >
            <I size={14} strokeWidth={2.2} />
          </button>
        )
      })}
    </div>
  )
}

/** Tipo di grafico scelto dall'utente per `id` (o quello predefinito) */
export function useKind(id: string, kinds: ChartKind[], def: ChartKind): ChartKind {
  const k = useStore((s) => s.settings.charts[id])
  return k && kinds.includes(k) ? k : def
}

/**
 * Grafico a tipo selezionabile: barre, linea o area sugli stessi dati.
 * `switchSlot` permette di mettere l'interruttore accanto al titolo; senza, è sovrapposto in alto a destra.
 */
export function Chart({
  id,
  data,
  kinds = ['bar', 'line', 'area'],
  def = 'bar',
  height = 150,
  goal,
  highlight,
  fmt,
  color,
  onScrub,
  floatingSwitch = true,
  extra,
}: {
  id: string
  /** linee aggiuntive (es. medie mobili) */
  extra?: ExtraLine[]
  data: BarPt[]
  kinds?: ChartKind[]
  def?: ChartKind
  height?: number
  goal?: number
  highlight?: number
  fmt?: (v: number) => string
  color?: string
  onScrub?: (p: Pt | null, i: number | null) => void
  floatingSwitch?: boolean
}) {
  const kind = useKind(id, kinds, def)
  return (
    <div className="relative">
      {floatingSwitch && (
        <div data-float className="absolute -top-1 right-0 z-10">
          <KindSwitch id={id} kinds={kinds} value={kind} />
        </div>
      )}
      {kind === 'bar' ? (
        <BarChart data={data} height={height} goal={goal} highlight={highlight} fmt={fmt} color={color} extra={extra} />
      ) : (
        <LineChart
          data={data.map((d) => ({ x: d.label, y: d.value }))}
          height={height}
          goal={goal}
          fmt={fmt}
          color={color}
          onScrub={onScrub}
          extra={extra}
          area={kind === 'area'}
          smooth={kind !== 'line' || data.length > 12}
        />
      )}
    </div>
  )
}

/** Barra orizzontale segmentata per i macro (con gap di 2px) */
export function MacroSplit({ p, c, f, labels }: { p: number; c: number; f: number; labels?: boolean }) {
  // stesso ordine ovunque: carboidrati, proteine, grassi (barra, etichette e colori coincidono)
  const segs = [
    { name: 'Carboidrati', g: c, k: c * 4, col: 'var(--color-carb)' },
    { name: 'Proteine', g: p, k: p * 4, col: 'var(--color-pro)' },
    { name: 'Grassi', g: f, k: f * 9, col: 'var(--color-fat)' },
  ]
  const tot = segs.reduce((a, x) => a + x.k, 0) || 1
  return (
    <div>
      <div className="flex h-2 w-full gap-[2px] overflow-hidden rounded-full">
        {segs.map((x) => (
          <div key={x.name} style={{ width: `${(x.k / tot) * 100}%`, background: x.col }} className="h-full first:rounded-l-full last:rounded-r-full" />
        ))}
      </div>
      {labels && (
        <div className="num mt-2.5 grid grid-cols-3 gap-2">
          {segs.map((x) => (
            <div key={x.name} className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-mute">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: x.col }} />
                <span className="truncate">{x.name}</span>
              </div>
              <div className="mt-0.5 pl-3 text-[13px] font-semibold" style={{ color: x.col }}>
                {fmtN(x.g)} g
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
