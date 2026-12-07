import { useId } from 'react'
import { HEAT_EMPTY, type HeatmapJSON } from '../../lib/heatmap'
import type { MuscleId } from '../../lib/muscles'
import { BACK, FRONT, type Clip, type Poly } from './body-paths'

/** rettangoli di ritaglio per dividere deltoidi e trapezio (coordinate viewBox 0 0 100 200) */
const CLIPS: Record<Clip, [number, number, number, number][]> = {
  dInner: [[24.2, 0, 51.6, 200]],
  dOuter: [
    [0, 0, 24.2, 200],
    [75.8, 0, 24.2, 200],
  ],
  bInner: [[21.5, 0, 57, 200]],
  bOuter: [
    [0, 0, 21.5, 200],
    [78.5, 0, 21.5, 200],
  ],
  tTop: [[0, 0, 100, 40]],
  tBottom: [[0, 40, 100, 160]],
}

function Figure({
  polys,
  fills,
  label,
  selected,
  onSelect,
}: {
  polys: Poly[]
  fills: Partial<Record<MuscleId, string>>
  label: string
  selected?: MuscleId | null
  onSelect?: (m: MuscleId) => void
}) {
  const uid = useId().replace(/:/g, '')
  return (
    <figure className="flex flex-1 flex-col items-center">
      <svg viewBox="0 0 100 200" className="h-auto w-full max-w-[150px]" role="img" aria-label={label}>
        <defs>
          {Object.entries(CLIPS).map(([k, rects]) => (
            <clipPath key={k} id={`${uid}-${k}`}>
              {rects.map(([x, y, w, h], i) => (
                <rect key={i} x={x} y={y} width={w} height={h} />
              ))}
            </clipPath>
          ))}
        </defs>
        {polys.map((p, i) => {
          const own = p.id ? (fills[p.id] ?? HEAT_EMPTY) : null
          const fill = own == null ? 'var(--color-heat-body)' : own === HEAT_EMPTY ? 'var(--color-heat-empty)' : own
          const on = selected && p.id === selected
          return (
            <polygon
              key={i}
              points={p.points}
              fill={fill}
              stroke={on ? 'var(--color-white)' : 'var(--color-s2)'}
              strokeWidth={on ? 0.9 : 0.6}
              strokeLinejoin="round"
              clipPath={p.clip ? `url(#${uid}-${p.clip})` : undefined}
              onClick={p.id && onSelect ? () => onSelect(p.id!) : undefined}
              className={p.id && onSelect ? 'cursor-pointer' : undefined}
            >
              {p.id && <title>{p.id}</title>}
            </polygon>
          )
        })}
      </svg>
      <figcaption className="mt-1 text-[11px] text-dim">{label}</figcaption>
    </figure>
  )
}

/** Mappa muscolare frontale + posteriore; `data` è il JSON prodotto da muscleHeatmap() */
export default function MuscleMap({
  data,
  fills,
  selected,
  onSelect,
}: {
  data?: HeatmapJSON
  /** in alternativa al JSON: colori espliciti (es. muscoli di un singolo esercizio) */
  fills?: Partial<Record<MuscleId, string>>
  selected?: MuscleId | null
  onSelect?: (m: MuscleId) => void
}) {
  const f: Partial<Record<MuscleId, string>> =
    fills ?? (data ? Object.fromEntries(Object.entries(data.muscles).map(([k, v]) => [k, v.fill])) : {})
  return (
    <div className="flex gap-2">
      <Figure polys={FRONT} fills={f} label="Fronte" selected={selected} onSelect={onSelect} />
      <Figure polys={BACK} fills={f} label="Retro" selected={selected} onSelect={onSelect} />
    </div>
  )
}
