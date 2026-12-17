import { ChevronLeft, ChevronRight, Minus, Plus, X, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { tap } from '../lib/native'
import { useNav } from '../nav'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
/** iniziale maiuscola per le etichette che arrivano dai dati (es. porzioni) */
export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

/** Iconcina colorata quadrata (stile impostazioni) */
export function Tile({ icon: I, color, size = 30 }: { icon: LucideIcon; color: string; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-[9px]"
      style={{ width: size, height: size, background: color }}
    >
      {/* sui colori dei nutrienti l'icona segue la luminosità (es. nera sullo zucchero bianco) */}
      <I size={size * 0.56} strokeWidth={2.4} style={{ color: color.startsWith('var(--color-') ? `var(--on-${color.slice(12, -1)}, #fff)` : '#fff' }} />
    </span>
  )
}

/** Icona monocolore dentro un cerchio (categorie, allenamenti) */
export function IconDot({ icon: I, size = 40, color }: { icon: LucideIcon; size?: number; color?: string }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-s3"
      style={{ width: size, height: size, color: color ?? 'var(--color-mute)' }}
    >
      <I size={size * 0.5} strokeWidth={2} />
    </span>
  )
}

export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={cx('group-card rounded-3xl bg-s2 p-4', onClick && 'press cursor-pointer', className)}>
      {children}
    </div>
  )
}

export function SectionTitle({ children, action, onAction }: { children: ReactNode; action?: string; onAction?: () => void }) {
  return (
    <div className="section-heading mt-7 mb-3 flex items-baseline justify-between px-1">
      <h2 className="text-[19px] font-semibold tracking-tight">{children}</h2>
      {action && (
        <button onClick={onAction} className="press text-[13px] font-medium text-mute">
          {action}
        </button>
      )}
    </div>
  )
}

export function Row({
  left,
  title,
  sub,
  right,
  onClick,
  chevron,
}: {
  left?: ReactNode
  title: ReactNode
  sub?: ReactNode
  right?: ReactNode
  onClick?: () => void
  chevron?: boolean
}) {
  return (
    <div onClick={onClick} className={cx('flex items-center gap-3 py-2.5', onClick && 'press cursor-pointer')}>
      {left}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-medium">{title}</div>
        {sub && <div className="truncate text-[13px] text-mute">{sub}</div>}
      </div>
      {right}
      {chevron && <ChevronRight size={18} className="text-dim" />}
    </div>
  )
}

export function Header({ title, right, sub, onBack }: { title?: ReactNode; right?: ReactNode; sub?: ReactNode; onBack?: () => void }) {
  const nav = useNav()
  return (
    <div className="ios-header pt-safe sticky top-0 z-20 bg-black">
      <div className="flex h-12 items-center gap-2 px-3">
        <button aria-label="Indietro" onClick={onBack ?? nav.pop} className="press -ml-1 flex h-10 w-10 items-center justify-center rounded-full">
          <ChevronLeft size={26} />
        </button>
        <div className="min-w-0 flex-1 text-center">
          {title && <div className="truncate text-[16px] font-semibold">{title}</div>}
          {sub && <div className="truncate text-[12px] text-mute">{sub}</div>}
        </div>
        <div className="flex min-w-10 justify-end">{right}</div>
      </div>
    </div>
  )
}

export function BigTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="pt-safe flex items-center justify-between px-5 pb-1">
      <h1 className="large-heading pt-3 text-[30px] font-bold tracking-tight">{children}</h1>
      {right && <div className="pt-3">{right}</div>}
    </div>
  )
}

export function Btn({
  children,
  onClick,
  variant = 'primary',
  className,
  disabled,
  icon: I,
}: {
  children?: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'ghost' | 'dark' | 'danger'
  className?: string
  disabled?: boolean
  icon?: LucideIcon
}) {
  const v = {
    primary: 'bg-accent text-on-accent',
    dark: 'bg-s3 text-white',
    ghost: 'bg-transparent text-white border border-line',
    danger: 'bg-down/15 text-down',
  }[variant]
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'press flex h-13 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold disabled:opacity-30',
        v,
        className,
      )}
    >
      {I && <I size={18} strokeWidth={2.4} className="shrink-0" />}
      {children}
    </button>
  )
}

export function IconBtn({ icon: I, onClick, className, label }: { icon: LucideIcon; onClick?: () => void; className?: string; label?: string }) {
  return (
    <button
      aria-label={label}
      onClick={onClick}
      className={cx('press flex h-10 w-10 items-center justify-center rounded-full bg-s2', className)}
    >
      <I size={20} strokeWidth={2.2} />
    </button>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T
  options: { v: T; label: string }[]
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div className={cx('ios-segments flex rounded-full bg-s2 p-1', className)}>
      {options.map((o) => (
        <button
          key={o.v}
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
          className={cx(
            'flex-1 rounded-full py-1.5 text-[13px] font-semibold transition-colors',
            value === o.v ? 'bg-accent text-on-accent' : 'text-mute',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** come Chips, ma se ne possono accendere più d'una */
export function MultiChips<T extends string>({ values, options, onChange }: { values: T[]; options: { v: T; label: string; color?: string; icon?: ReactNode }[]; onChange: (v: T[]) => void }) {
  return (
    <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
      {options.map((o) => {
        const on = values.includes(o.v)
        return (
          <button
            key={o.v}
            aria-pressed={on}
            onClick={() => {
              tap()
              onChange(on ? values.filter((x) => x !== o.v) : [...values, o.v])
            }}
            className={cx('press flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold', on ? 'bg-accent text-on-accent' : 'bg-s2')}
          >
            {o.icon && <span style={on || !o.color ? undefined : { color: o.color }}>{o.icon}</span>}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function Chips<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T | null
  options: { v: T; label: string; color?: string; icon?: ReactNode }[]
  onChange: (v: T | null) => void
}) {
  return (
    <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
      {options.map((o) => {
        const on = value === o.v
        return (
          <button
            key={o.v}
            aria-pressed={on}
            onClick={() => {
              tap()
              onChange(on ? null : o.v)
            }}
            className={cx(
              'flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors',
              on ? 'bg-accent text-on-accent' : 'bg-s2 text-white',
            )}
          >
            {o.icon ? <span style={{ color: on ? undefined : o.color }}>{o.icon}</span> : o.color && <span className="h-2 w-2 rounded-full" style={{ background: o.color }} />}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** Bottom sheet */
export function Sheet({
  open,
  onClose,
  children,
  title,
  full,
}: {
  open: boolean
  onClose: () => void
  children: ReactNode
  title?: ReactNode
  full?: boolean
}) {
  const nav = useNav()
  const titleId = useId()
  useEffect(() => {
    if (!open) return
    return nav.onBack(() => {
      onClose()
      return true
    })
  }, [open, onClose, nav])
  // finché c'è un foglio aperto, sotto si fermano le animazioni continue (lo sfondo è sfocato)
  useEffect(() => {
    if (!open) return
    const root = document.documentElement
    root.dataset.sheet = String(Number(root.dataset.sheet ?? 0) + 1)
    return () => {
      const n = Number(root.dataset.sheet ?? 1) - 1
      if (n > 0) root.dataset.sheet = String(n)
      else delete root.dataset.sheet
    }
  }, [open])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="anim-fade absolute inset-0 bg-scrim/60 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : 'Opzioni'}
        className={cx(
          'anim-sheet pb-safe relative flex w-full max-w-[480px] flex-col rounded-t-[28px] border-t border-line bg-s1',
          full ? 'h-[92%]' : 'max-h-[88%]',
        )}
      >
        <div className="flex items-center justify-between px-5 pt-3 pb-1">
          <div className="mx-auto mb-1 h-1 w-9 rounded-full bg-s3" />
        </div>
        {title && (
          <div className="flex items-center justify-between gap-3 px-5 pb-2">
            <div id={titleId} className="min-w-0 text-[18px] font-semibold">{title}</div>
            <button aria-label="Chiudi" onClick={onClose} className="sheet-close press flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-s3">
              <X size={16} />
            </button>
          </div>
        )}
        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5">{children}</div>
      </div>
    </div>
  )
}

export function Progress({ value, max, color = 'var(--color-accent)', h = 6 }: { value: number; max: number; color?: string; h?: number }) {
  const pct = Math.min(100, max > 0 ? (value / max) * 100 : 0)
  return (
    <div className="w-full overflow-hidden rounded-full bg-s3" style={{ height: h }}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: color }} />
    </div>
  )
}

export function Ring({
  value,
  max,
  size = 64,
  stroke = 6,
  color = 'var(--color-accent)',
  children,
}: {
  value: number
  max: number
  size?: number
  stroke?: number
  color?: string
  children?: ReactNode
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.min(1, max > 0 ? value / max : 0)
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-s3)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  )
}

const fmtNum = (v: number | null | undefined) => (v == null || Number.isNaN(v) ? '' : String(v).replace('.', ','))

/**
 * Campo numerico digitabile. Può restare vuoto mentre si scrive:
 * - `optional`: vuoto = nessun valore (null);
 * - altrimenti, se esce vuoto, torna al valore che aveva prima di toccarlo.
 */
export function NumInput({
  label,
  value,
  onChange,
  optional,
  min,
  max,
  int,
  placeholder,
  className,
  autoFocus,
  selectAll = true,
}: {
  label?: string
  value: number | null | undefined
  onChange: (v: number | null) => void
  optional?: boolean
  min?: number
  max?: number
  int?: boolean
  placeholder?: string
  className?: string
  autoFocus?: boolean
  selectAll?: boolean
}) {
  const [text, setText] = useState(fmtNum(value))
  const focused = useRef(false)
  const before = useRef<number | null>(value ?? null)
  const synced = fmtNum(value)
  // fuori dalla digitazione il testo segue sempre il valore (ad es. dopo + / −)
  if (!focused.current && text !== synced) setText(synced)
  const re = int ? /^\d*$/ : /^\d*[.,]?\d*$/
  return (
    <input
      aria-label={label}
      type="text"
      inputMode={int ? 'numeric' : 'decimal'}
      enterKeyHint="done"
      autoFocus={autoFocus}
      value={text}
      placeholder={placeholder}
      onFocus={(e) => {
        focused.current = true
        before.current = value ?? null
        if (selectAll) {
          const el = e.currentTarget
          setTimeout(() => el.select(), 0)
        }
      }}
      onChange={(e) => {
        const raw = e.target.value
        if (!re.test(raw)) return
        setText(raw)
        if (raw === '') return optional ? onChange(null) : undefined
        const n = Number(raw.replace(',', '.'))
        if (!Number.isNaN(n)) onChange(n)
      }}
      onBlur={() => {
        focused.current = false
        const raw = text.trim()
        if (raw === '' || raw === ',' || raw === '.') {
          if (optional) onChange(null)
          else if (before.current != null) onChange(before.current)
          setText(fmtNum(optional ? null : before.current))
          return
        }
        let n = Number(raw.replace(',', '.'))
        if (min != null && n < min) n = min
        if (max != null && n > max) n = max
        onChange(n)
        setText(fmtNum(n))
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      className={cx('num min-w-0 bg-transparent outline-none placeholder:text-dim', className)}
    />
  )
}

export function NumField({
  value,
  onChange,
  suffix,
  placeholder,
  className,
  autoFocus,
  optional,
  min,
  max,
  int,
}: {
  value: number | null | undefined
  onChange: (v: number | null) => void
  suffix?: string
  placeholder?: string
  className?: string
  autoFocus?: boolean
  optional?: boolean
  min?: number
  max?: number
  int?: boolean
}) {
  return (
    <div className={cx('flex items-center rounded-2xl bg-s2 px-4', className)}>
      <NumInput
        value={value}
        onChange={onChange}
        optional={optional}
        min={min}
        max={max}
        int={int}
        autoFocus={autoFocus}
        placeholder={placeholder}
        className="h-12 w-full text-[17px] font-semibold"
      />
      {suffix && <span className="ml-2 text-[14px] text-mute">{suffix}</span>}
    </div>
  )
}

/** − [numero digitabile] + */
export function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 99999,
  unit,
  int,
  big,
}: {
  value: number
  onChange: (v: number) => void
  step?: number
  min?: number
  max?: number
  unit?: string
  int?: boolean
  big?: boolean
}) {
  const bump = (d: number) => onChange(Math.min(max, Math.max(min, Math.round((value + d) * 100) / 100)))
  return (
    <div className="flex items-center gap-2">
      <button onClick={() => bump(-step)} className="press flex h-10 w-10 items-center justify-center rounded-full bg-s3" aria-label="Meno">
        <Minus size={18} />
      </button>
      <div className={cx('flex min-w-0 flex-1 items-baseline justify-center gap-1', big ? 'text-[26px]' : 'text-[20px]')}>
        <NumInput
          value={value}
          onChange={(v) => v != null && onChange(v)}
          min={min}
          max={max}
          int={int}
          className={cx('text-center font-bold', big ? 'w-[5.5ch]' : 'w-[4.5ch]')}
        />
        {unit && <span className="text-[13px] font-medium text-mute">{unit}</span>}
      </div>
      <button onClick={() => bump(step)} className="press flex h-10 w-10 items-center justify-center rounded-full bg-s3" aria-label="Più">
        <Plus size={18} />
      </button>
    </div>
  )
}

const ITEM_H = 40

/** Colonna a rotella con aggancio (scroll-snap) */
function WheelColumn({
  values,
  value,
  onChange,
  format,
  unit,
}: {
  values: number[]
  value: number
  onChange: (v: number) => void
  format?: (v: number) => string
  unit?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const idx = Math.max(0, values.indexOf(value))
  useEffect(() => {
    const el = ref.current
    if (el && Math.abs(el.scrollTop - idx * ITEM_H) > 2) el.scrollTop = idx * ITEM_H
  }, [idx])
  return (
    <div className="relative flex-1">
      <div
        ref={ref}
        onScroll={(e) => {
          const el = e.currentTarget
          clearTimeout(timer.current)
          timer.current = setTimeout(() => {
            const i = Math.min(values.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM_H)))
            if (values[i] !== value) onChange(values[i])
          }, 80)
        }}
        className="no-scrollbar relative z-10 h-[200px] snap-y snap-mandatory overflow-y-auto overscroll-contain"
        style={{ paddingBlock: ITEM_H * 2 }}
      >
        {values.map((v, i) => (
          <button
            key={v}
            onClick={() => ref.current?.scrollTo({ top: i * ITEM_H, behavior: 'smooth' })}
            className={cx(
              'num flex w-full snap-center items-center justify-center gap-1 text-[20px] transition-colors',
              i === idx ? 'font-bold text-white' : 'text-dim',
            )}
            style={{ height: ITEM_H, scrollSnapStop: 'always' }}
          >
            {format ? format(v) : v}
            {unit && i === idx && <span className="text-[13px] font-medium text-mute">{unit}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Selettore a rotelle (una o più colonne, es. minuti e secondi) */
export function WheelPicker({
  columns,
}: {
  columns: { values: number[]; value: number; onChange: (v: number) => void; format?: (v: number) => string; unit?: string }[]
}) {
  return (
    <div className="relative flex">
      <div className="pointer-events-none absolute inset-x-0 top-[80px] z-0 h-10 rounded-xl bg-s3" />
      {columns.map((c, i) => (
        <WheelColumn key={i} {...c} />
      ))}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[70px] bg-gradient-to-b from-s1 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[70px] bg-gradient-to-t from-s1 to-transparent" />
    </div>
  )
}

export function Empty({ icon: I, title, sub, action }: { icon: LucideIcon; title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center py-10 text-center">
      <span className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-s2 text-mute">
        <I size={28} strokeWidth={1.8} />
      </span>
      <div className="text-[16px] font-semibold">{title}</div>
      {sub && <div className="mt-1 max-w-[260px] text-[14px] text-mute">{sub}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** Interruttore */
export function Slider({ value, onChange, onRelease, label, step = 5 }: { value: number; onChange: (v: number) => void; onRelease?: () => void; label: string; step?: number }) {
  return (
    <input
      type="range"
      min={0}
      max={100}
      step={step}
      aria-label={label}
      value={Math.round(value * 100)}
      onChange={(e) => onChange(Number(e.target.value) / 100)}
      onPointerUp={onRelease}
      onKeyUp={onRelease}
      className="h-2 w-full cursor-pointer accent-[var(--color-accent)]"
    />
  )
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cx('h-7 w-12 shrink-0 rounded-full p-0.5 transition-colors', on ? 'bg-accent' : 'bg-s3')}
    >
      <span className={cx('block h-6 w-6 rounded-full transition-transform', on ? 'translate-x-5 bg-on-accent' : 'bg-[#fff] shadow-sm')} />
    </button>
  )
}

/** conferma prima di un'azione che cancella o ripristina qualcosa */
export function ConfirmSheet({
  open,
  onClose,
  onConfirm,
  icon: I,
  title,
  sub,
  action,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  icon: LucideIcon
  title: string
  sub?: ReactNode
  action: string
}) {
  return (
    <Sheet open={open} onClose={onClose}>
      <div className="py-2 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-down/15 text-down">
          <I size={26} />
        </div>
        <div className="mt-3 text-[19px] font-bold">{title}</div>
        {sub && <div className="mt-1 text-[14px] text-mute">{sub}</div>}
        <Btn
          variant="danger"
          className="mt-6 w-full"
          onClick={() => {
            onClose()
            onConfirm()
          }}
        >
          {action}
        </Btn>
        <Btn variant="dark" className="mt-2 w-full" onClick={onClose}>
          Annulla
        </Btn>
      </div>
    </Sheet>
  )
}
