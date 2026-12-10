/**
 * Elenco riordinabile col trascinamento: si tiene premuto sulla maniglia e si sposta
 * (una maniglia "immediata" parte subito). Mentre si trascina le voci possono mostrarsi in forma compatta.
 * La maniglia non deve essere ricreata nel passaggio alla forma compatta, o il tocco in corso si perde.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { tap, thud } from '../lib/native'

export interface Handle {
  onPointerDown: (e: ReactPointerEvent) => void
  onContextMenu: (e: MouseEvent) => void
  style: CSSProperties
}

export interface SortState {
  /** si sta trascinando una voce: conviene mostrare solo l'intestazione */
  compact: boolean
  /** è la voce che si sta trascinando */
  lifted: boolean
  handle: (immediate?: boolean) => Handle
}

/** millisecondi di pressione prima che la voce si stacchi */
const HOLD = 300
/** oltre questo spostamento, prima del distacco, è uno scorrimento della pagina */
const SLOP = 8

interface Session {
  from: number
  to: number
  y: number
  active: boolean
  scroller: HTMLElement
  end: (commit: boolean) => void
}

function scrollerOf(el: HTMLElement) {
  for (let p = el.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p
  return document.scrollingElement as HTMLElement
}

export default function Sortable<T>({
  items,
  keyOf,
  onReorder,
  className,
  children,
}: {
  items: T[]
  keyOf: (item: T, i: number) => string
  onReorder: (from: number, to: number) => void
  className?: string
  children: (item: T, i: number, state: SortState) => ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const session = useRef<Session | null>(null)
  const reorder = useRef(onReorder)
  reorder.current = onReorder
  const [dragging, setDragging] = useState<number | null>(null)

  const rows = () => Array.from(box.current?.children ?? []) as HTMLElement[]

  /** la voce presa segue il dito, le altre le fanno posto */
  const place = () => {
    const s = session.current
    const root = box.current
    if (!s?.active || !root) return
    const els = rows()
    const me = els[s.from]
    if (!me) return
    const y = s.y - root.getBoundingClientRect().top
    s.to = els.filter((el, j) => j !== s.from && el.offsetTop + el.offsetHeight / 2 < y).length
    const gap = els.length > 1 ? els[1].offsetTop - els[0].offsetTop - els[0].offsetHeight : 0
    const step = me.offsetHeight + gap
    els.forEach((el, j) => {
      let dy = 0
      if (j === s.from) dy = y - (me.offsetTop + me.offsetHeight / 2)
      else if (j > s.from && j <= s.to) dy = -step
      else if (j < s.from && j >= s.to) dy = step
      el.style.transform = dy ? `translateY(${dy}px)` : ''
      el.style.transition = j === s.from ? 'none' : 'transform 160ms ease'
      el.style.zIndex = j === s.from ? '10' : ''
    })
  }

  // il dito che trascina non deve far scorrere la pagina
  useEffect(() => {
    const root = box.current
    const block = (e: TouchEvent) => session.current?.active && e.cancelable && e.preventDefault()
    root?.addEventListener('touchmove', block, { passive: false })
    return () => {
      root?.removeEventListener('touchmove', block)
      session.current?.end(false)
    }
  }, [])

  // appena le voci si chiudono, quella presa torna sotto il dito
  useLayoutEffect(() => {
    const s = session.current
    if (dragging == null || !s?.active) return
    const r = rows()[s.from]?.getBoundingClientRect()
    if (r) s.scroller.scrollTop += r.top + r.height / 2 - s.y
    place()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragging])

  const press = (i: number, immediate: boolean) => (e: ReactPointerEvent) => {
    if (e.button !== 0 || session.current || !box.current) return
    if (immediate) e.preventDefault()
    const { pointerId, clientX: x0, clientY: y0 } = e
    let timer = 0
    let frame = 0

    // vicino ai bordi l'elenco scorre da solo
    const autoScroll = () => {
      const s = session.current
      if (!s?.active) return
      const r = s.scroller.getBoundingClientRect()
      const edge = Math.min(90, r.height / 6)
      const v = s.y < r.top + edge ? s.y - r.top - edge : s.y > r.bottom - edge ? s.y - r.bottom + edge : 0
      if (v) {
        s.scroller.scrollTop += Math.sign(v) * Math.ceil(Math.abs(v) / 8)
        place()
      }
      frame = requestAnimationFrame(autoScroll)
    }
    const start = () => {
      const s = session.current
      if (!s) return
      s.active = true
      thud()
      setDragging(i)
      frame = requestAnimationFrame(autoScroll)
    }
    const move = (ev: PointerEvent) => {
      const s = session.current
      if (!s || ev.pointerId !== pointerId) return
      s.y = ev.clientY
      if (s.active) place()
      else if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > SLOP) s.end(false)
    }
    const up = (ev: PointerEvent) => ev.pointerId === pointerId && session.current?.end(ev.type === 'pointerup')
    const end = (commit: boolean) => {
      const s = session.current
      if (!s) return
      session.current = null
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (!s.active) return
      for (const el of rows()) el.style.transform = el.style.transition = el.style.zIndex = ''
      // il rilascio non deve valere anche come tocco sulla voce
      const swallow = (ev: Event) => {
        ev.stopPropagation()
        ev.preventDefault()
      }
      window.addEventListener('click', swallow, true)
      setTimeout(() => window.removeEventListener('click', swallow, true), 80)
      setDragging(null)
      if (commit && s.to !== s.from) {
        tap()
        reorder.current(s.from, s.to)
      }
      requestAnimationFrame(() => rows()[commit ? s.to : s.from]?.scrollIntoView({ block: 'nearest' }))
    }

    session.current = { from: i, to: i, y: y0, active: false, scroller: scrollerOf(box.current), end }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    if (immediate) start()
    else timer = window.setTimeout(start, HOLD)
  }

  return (
    <div ref={box} className={className} style={{ position: 'relative' }}>
      {items.map((item, i) => (
        <div key={keyOf(item, i)} style={{ position: 'relative', scrollMarginTop: 150, scrollMarginBottom: 120 }}>
          {children(item, i, {
            compact: dragging != null,
            lifted: dragging === i,
            handle: (immediate = false) => ({
              onPointerDown: press(i, immediate),
              onContextMenu: (e) => e.preventDefault(),
              style: { userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', ...(immediate ? { touchAction: 'none' } : null) },
            }),
          })}
        </div>
      ))}
    </div>
  )
}

/** copia dell'elenco con la voce spostata */
export function moved<T>(list: T[], from: number, to: number) {
  const out = [...list]
  out.splice(to, 0, ...out.splice(from, 1))
  return out
}
