/** Selettore del periodo da esportare: ultimi giorni, tutto, periodo mostrato o date a scelta. */
import { addDays, dayKey, fromKey } from '../lib/calc'
import { tap } from '../lib/native'
import { cx } from './kit'

export type SpanKind = 'shown' | '7' | '30' | '90' | '180' | '365' | 'all' | 'custom'
export interface Span {
  kind: SpanKind
  /** primo e ultimo giorno, usati solo con "Personalizzato" */
  from: string
  to: string
}

/** quanti giorni indietro si può risalire con i periodi proposti */
export const MAX_BACK = 365

const LABEL: Record<SpanKind, string> = {
  shown: 'Periodo mostrato',
  '7': '7 giorni',
  '30': '30 giorni',
  '90': '90 giorni',
  '180': '180 giorni',
  '365': '365 giorni',
  all: 'Tutto',
  custom: 'Personalizzato',
}

export const newSpan = (kind: SpanKind = '30'): Span => ({ kind, from: addDays(dayKey(), -29), to: dayKey() })

export interface Days {
  from: string
  /** ultimo giorno incluso */
  to: string
}

/** i giorni coperti; `shown` è il periodo aperto nella schermata; con i periodi a giorni si arriva a oggi */
export function spanDays(s: Span, shown?: Days, today = dayKey()): Days {
  if (s.kind === 'shown') return shown ?? { from: addDays(today, -6), to: today }
  if (s.kind === 'all') return { from: '0000-01-01', to: '9999-12-31' }
  if (s.kind === 'custom') return s.from <= s.to ? { from: s.from, to: s.to } : { from: s.to, to: s.from }
  return { from: addDays(today, 1 - Number(s.kind)), to: today }
}

const dmy = (k: string) => fromKey(k).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' })
const count = (d: Days) => Math.round((fromKey(d.to).getTime() - fromKey(d.from).getTime()) / 86_400_000) + 1

/** "1 dic 2026 – 9 dic 2026 · 9 giorni" */
export function spanText(s: Span, shown?: Days): string {
  if (s.kind === 'all') return 'Tutti i dati registrati'
  const d = spanDays(s, shown)
  return `${dmy(d.from)} – ${dmy(d.to)} · ${count(d)} ${count(d) === 1 ? 'giorno' : 'giorni'}`
}

/** testo breve per il nome del file: "2026-12-01_2026-12-09" */
export const spanFile = (s: Span, shown?: Days) => {
  const d = spanDays(s, shown)
  return `${d.from}_${d.to}`
}

export default function PeriodPicker({
  value,
  onChange,
  kinds,
  shown,
  beyond,
}: {
  value: Span
  onChange: (s: Span) => void
  kinds: SpanKind[]
  /** periodo aperto nella schermata, per "Periodo mostrato" */
  shown?: Days
  /** con date personalizzate, permette di risalire oltre i 365 giorni */
  beyond?: boolean
}) {
  const today = dayKey()
  const min = beyond ? undefined : addDays(today, 1 - MAX_BACK)
  const clamp = (k: string) => (min && k < min ? min : k > today ? today : k)
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {kinds.map((k) => (
          <button
            key={k}
            aria-pressed={value.kind === k}
            onClick={() => {
              tap()
              onChange({ ...value, kind: k })
            }}
            className={cx('press rounded-full px-3.5 py-2 text-[13px] font-semibold', value.kind === k ? 'bg-accent text-on-accent' : 'bg-s2 text-mute')}
          >
            {LABEL[k]}
          </button>
        ))}
      </div>
      {value.kind === 'custom' && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(['from', 'to'] as const).map((f) => (
            <label key={f} className="block">
              <span className="mb-1 block px-1 text-[12px] text-mute">{f === 'from' ? 'Dal' : 'Al'}</span>
              <input
                type="date"
                min={min}
                max={today}
                value={value[f]}
                onChange={(e) => {
                  if (!e.target.value) return
                  const v = clamp(e.target.value)
                  onChange(f === 'from' ? { ...value, from: v, to: value.to < v ? v : value.to } : { ...value, to: v, from: value.from > v ? v : value.from })
                }}
                className="h-12 w-full min-w-0 rounded-2xl bg-s2 px-3 text-[15px] outline-none [color-scheme:inherit]"
              />
            </label>
          ))}
        </div>
      )}
      <div className="num mt-3 px-1 text-[12.5px] text-mute">{spanText(value, shown)}</div>
    </div>
  )
}
