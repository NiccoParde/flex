/** Componenti di Flex 1.2: swipe per eliminare, selettore orario, barra liquida, sfumatura di sfondo, anelli. */
import { Trash2 } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { Btn, cx, Sheet, WheelPicker } from './kit'

/* ───────────── swipe per eliminare ───────────── */

const REVEAL = 76

/**
 * Riga che si sposta verso sinistra e rivela il pulsante "Elimina".
 * Il blocco orizzontale scatta solo dopo 8 px di movimento: lo scroll verticale e i campi di testo restano normali.
 */
export function SwipeRow({ children, onDelete, label = 'Elimina', className }: { children: ReactNode; onDelete: () => void; label?: string; className?: string }) {
  const [dx, setDx] = useState(0)
  const [drag, setDrag] = useState(false)
  const st = useRef<{ x: number; y: number; base: number; lock: 'h' | 'v' | null } | null>(null)
  /** con il mouse (o una penna) al rilascio parte anche un click: va ignorato */
  const dragged = useRef(false)

  const end = () => {
    const s = st.current
    st.current = null
    setDrag(false)
    if (s?.lock === 'h') {
      dragged.current = true
      setTimeout(() => (dragged.current = false), 60)
      setDx((v) => (v < -REVEAL / 2 ? -REVEAL : 0))
    }
  }

  return (
    <div className={cx('relative overflow-hidden rounded-xl', className)}>
      <button
        aria-label={label}
        tabIndex={dx < 0 ? 0 : -1}
        onClick={() => {
          setDx(0)
          onDelete()
        }}
        className="absolute inset-y-0 right-0 flex items-center justify-center gap-1 bg-down text-[12px] font-semibold text-[#fff]"
        style={{ width: REVEAL, opacity: dx < 0 ? 1 : 0, transition: 'opacity 180ms', pointerEvents: dx < 0 ? 'auto' : 'none' }}
      >
        <Trash2 size={15} />
        {label}
      </button>
      <div
        className="relative bg-s2"
        style={{ transform: `translateX(${dx}px)`, transition: drag ? 'none' : 'transform 220ms cubic-bezier(.2,.8,.2,1)', touchAction: 'pan-y' }}
        onPointerDown={(e) => {
          st.current = { x: e.clientX, y: e.clientY, base: dx, lock: null }
        }}
        onPointerMove={(e) => {
          const s = st.current
          if (!s) return
          const ddx = e.clientX - s.x
          const ddy = e.clientY - s.y
          if (!s.lock) {
            if (Math.abs(ddx) > 8 && Math.abs(ddx) > Math.abs(ddy) * 1.2) {
              s.lock = 'h'
              setDrag(true)
              ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
            } else if (Math.abs(ddy) > 8) s.lock = 'v'
          }
          if (s.lock === 'h') setDx(Math.max(-REVEAL - 24, Math.min(0, s.base + ddx)))
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onClickCapture={(e) => {
          if (dragged.current) {
            e.stopPropagation()
            e.preventDefault()
            return
          }
          // un tocco con la riga aperta la richiude invece di attivare ciò che c'è sotto
          if (dx < 0) {
            e.stopPropagation()
            e.preventDefault()
            setDx(0)
          }
        }}
      >
        {children}
      </div>
    </div>
  )
}

/* ───────────── selettore orario ───────────── */

const HOURS = Array.from({ length: 24 }, (_, i) => i)
const MINS = Array.from({ length: 60 }, (_, i) => i)
const pad = (n: number) => String(n).padStart(2, '0')

/** Selettore a rotelle ore : minuti */
export function TimeSheet({ open, onClose, value, onChange, title = 'Orario' }: { open: boolean; onClose: () => void; value: string; onChange: (v: string) => void; title?: string }) {
  const [h0, m0] = value.split(':').map(Number)
  const [h, setH] = useState(Number.isFinite(h0) ? h0 : 8)
  const [m, setM] = useState(Number.isFinite(m0) ? m0 : 0)
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <WheelPicker
        columns={[
          { values: HOURS, value: h, onChange: setH, format: pad, unit: 'h' },
          { values: MINS, value: m, onChange: setM, format: pad, unit: 'min' },
        ]}
      />
      <Btn
        className="mt-4 w-full"
        onClick={() => {
          onChange(`${pad(h)}:${pad(m)}`)
          onClose()
        }}
      >
        Imposta {pad(h)}:{pad(m)}
      </Btn>
    </Sheet>
  )
}

/** Pulsante con l'orario: apre il selettore a rotelle */
export function TimeField({ value, onChange, title, className }: { value: string; onChange: (v: string) => void; title?: string; className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)} className={cx('press num h-9 rounded-xl bg-s3 px-3 text-[14px] font-semibold', className)}>
        {value}
      </button>
      {open && <TimeSheet open onClose={() => setOpen(false)} value={value} onChange={onChange} title={title} />}
    </>
  )
}

/* ───────────── acqua: barra di liquido ───────────── */

/** Barra che si riempie in orizzontale come un liquido, con onda sul bordo e superficie in movimento */
export function LiquidBar({ value, max, color = 'var(--color-water)', h = 34 }: { value: number; max: number; color?: string; h?: number }) {
  const pct = Math.max(0, Math.min(100, max > 0 ? (value / max) * 100 : 0))
  return (
    <div className="relative overflow-hidden rounded-full bg-s3" style={{ height: h }} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className="absolute inset-y-0 left-0" style={{ width: `${pct}%`, transition: 'width 900ms cubic-bezier(.2,.8,.2,1)' }}>
        <div className="liquid-body absolute inset-0 rounded-l-full" style={{ color }} />
        {pct > 0 && pct < 100 && (
          <svg className="liquid-edge absolute top-0 left-full" style={{ height: '200%', width: 8, color }} viewBox="0 0 8 200" preserveAspectRatio="none" aria-hidden>
            <path d="M0 0 H4 Q6.4 50 4 100 T4 200 H0 Z" fill="currentColor" />
          </svg>
        )}
      </div>
    </div>
  )
}

/* ───────────── sfumatura di sfondo ───────────── */

/** Sfumatura del colore principale dal basso; la cresta superiore ondeggia lentamente. */
export function Aurora() {
  const on = useStore((s) => s.settings.gradient)
  if (!on) return null
  return (
    <div aria-hidden className="aurora pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[56%] overflow-hidden">
      <svg className="aurora-wave a absolute top-0 left-0 h-full w-[200%]" viewBox="0 0 1200 400" preserveAspectRatio="none">
        <defs>
          <linearGradient id="au-a" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--color-accent)" stopOpacity="0.07" />
            <stop offset="1" stopColor="var(--color-accent)" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id="au-b" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--color-accent)" stopOpacity="0.04" />
            <stop offset="1" stopColor="var(--color-accent)" stopOpacity="0.12" />
          </linearGradient>
        </defs>
        <path d="M0 40 Q150 8 300 40 T600 40 T900 40 T1200 40 V400 H0 Z" fill="url(#au-a)" />
      </svg>
      <svg className="aurora-wave b absolute top-0 left-0 h-full w-[200%]" viewBox="0 0 1200 400" preserveAspectRatio="none">
        <path d="M0 62 Q150 92 300 62 T600 62 T900 62 T1200 62 V400 H0 Z" fill="url(#au-b)" />
      </svg>
    </div>
  )
}

/* ───────────── anelli concentrici (attività · alimentazione · sonno) ───────────── */

export function Rings({ rings, size = 150, stroke = 12, children }: { rings: { value: number; max: number; color: string }[]; size?: number; stroke?: number; children?: ReactNode }) {
  const gap = 4
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        {rings.map((r, i) => {
          const rad = (size - stroke) / 2 - i * (stroke + gap)
          const c = 2 * Math.PI * rad
          const pct = Math.min(1, r.max > 0 ? r.value / r.max : 0)
          return (
            <g key={i}>
              <circle cx={size / 2} cy={size / 2} r={rad} fill="none" stroke={r.color} strokeOpacity={0.16} strokeWidth={stroke} />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={rad}
                fill="none"
                stroke={r.color}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={c * (1 - pct)}
                style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(.2,.8,.2,1)', ['--ring-c' as string]: c }}
                className="ring-draw"
              />
            </g>
          )
        })}
      </svg>
      {children && <div className="absolute inset-0 flex items-center justify-center">{children}</div>}
    </div>
  )
}
