/**
 * Cronometro, intervalli, EMOM e AMRAP per cardio e core.
 * Il tempo si ricava dall'orologio, quindi continua anche chiudendo il pannello.
 */
import { Flag, Pause, Play, Plus, RotateCcw, Timer, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { useNav } from '../nav'
import { useStore } from '../store'
import { fmtDur } from '../lib/calc'
import { success, tap, thud } from '../lib/native'
import { playSound } from '../lib/sound'
import { cx, Segmented, Stepper } from './kit'

export type TimerMode = 'crono' | 'intervalli' | 'emom' | 'amrap'
const PREP = 5

interface TimerState {
  mode: TimerMode
  work: number
  rest: number
  rounds: number
  emomMin: number
  amrapMin: number
  running: boolean
  startedAt: number
  /** millisecondi accumulati prima dell'ultima partenza */
  before: number
  /** giri segnati (crono: parziali; amrap: ripetizioni del circuito) */
  laps: number[]
  /** ultimo avviso suonato, per non ripeterlo */
  cue: string
  set: (p: Partial<TimerState>) => void
}

export const useTimer = create<TimerState>((set) => ({
  mode: 'intervalli',
  work: 30,
  rest: 15,
  rounds: 8,
  emomMin: 10,
  amrapMin: 12,
  running: false,
  startedAt: 0,
  before: 0,
  laps: [],
  cue: '',
  set: (p) => set(p),
}))

const elapsedOf = (t: TimerState, now = Date.now()) => t.before + (t.running ? now - t.startedAt : 0)

export interface Phase {
  name: 'Pronto' | 'Preparazione' | 'Lavoro' | 'Recupero' | 'Tempo' | 'Completato'
  /** secondi da mostrare */
  show: number
  /** 0–1 della fase in corso */
  part: number
  round?: string
  done: boolean
}

export function phaseOf(t: TimerState, ms: number): Phase {
  const s = ms / 1000
  const started = ms > 0 || t.running
  if (t.mode === 'crono') return { name: started ? 'Tempo' : 'Pronto', show: Math.floor(s), part: (s % 60) / 60, done: false }
  const total = t.mode === 'intervalli' ? t.rounds * (t.work + t.rest) - t.rest : (t.mode === 'emom' ? t.emomMin : t.amrapMin) * 60
  if (!started) return { name: 'Pronto', show: total, part: 0, done: false }
  if (s < PREP) return { name: 'Preparazione', show: Math.ceil(PREP - s), part: s / PREP, done: false }
  const x = s - PREP
  if (x >= total) return { name: 'Completato', show: 0, part: 1, done: true }
  if (t.mode === 'amrap') return { name: 'Lavoro', show: Math.ceil(total - x), part: x / total, done: false }
  if (t.mode === 'emom') return { name: 'Lavoro', show: Math.ceil(60 - (x % 60)), part: (x % 60) / 60, round: `Minuto ${Math.floor(x / 60) + 1} di ${t.emomMin}`, done: false }
  const cycle = t.work + t.rest
  const i = Math.floor(x / cycle)
  const inCycle = x - i * cycle
  const working = inCycle < t.work
  const len = working ? t.work : t.rest
  const into = working ? inCycle : inCycle - t.work
  return { name: working ? 'Lavoro' : 'Recupero', show: Math.ceil(len - into), part: into / len, round: `Giro ${i + 1} di ${t.rounds}`, done: false }
}

/** aggiorna il tempo e suona i cambi di fase; richiamarlo da più componenti non duplica gli avvisi */
export function useTimerTick() {
  const t = useTimer()
  const [, tick] = useState(0)
  useEffect(() => {
    if (!t.running) return
    const id = setInterval(() => {
      tick((x) => x + 1)
      const now = useTimer.getState()
      if (!now.running || now.mode === 'crono') return
      const p = phaseOf(now, elapsedOf(now))
      const last3 = !p.done && p.show <= 3 && p.name !== 'Tempo'
      const cue = `${p.name}|${p.round ?? ''}|${last3 ? p.show : ''}`
      if (cue === now.cue) return
      now.set({ cue })
      if (p.done) {
        now.set({ running: false, before: elapsedOf(now) })
        playSound('pr')
        success()
        useStore.getState().bump('timer')
      } else if (last3) playSound('tap')
      else if (p.name === 'Lavoro') {
        playSound('set')
        thud()
      } else if (p.name === 'Recupero') {
        playSound('rest')
        thud()
      }
    }, 150)
    return () => clearInterval(id)
  }, [t.running])
  const ms = elapsedOf(t)
  return { t, ms, phase: phaseOf(t, ms), active: t.running || ms > 0 }
}

const MODES: { v: TimerMode; label: string }[] = [
  { v: 'crono', label: 'Cronometro' },
  { v: 'intervalli', label: 'Intervalli' },
  { v: 'emom', label: 'EMOM' },
  { v: 'amrap', label: 'AMRAP' },
]

const ABOUT: Record<TimerMode, string> = {
  crono: 'Tempo libero con parziali.',
  intervalli: 'Alterna lavoro e recupero per un numero di giri.',
  emom: 'Un segnale ogni minuto: il tempo rimasto nel minuto è il recupero.',
  amrap: 'Più giri possibile nel tempo stabilito.',
}

const reset = () => {
  const t = useTimer.getState()
  if (t.mode === 'crono' && elapsedOf(t) >= 60_000) useStore.getState().bump('timer')
  t.set({ running: false, before: 0, startedAt: 0, laps: [], cue: '' })
}

function Setting({ label, value, onChange, step, min, max, unit }: { label: string; value: number; onChange: (v: number) => void; step: number; min: number; max: number; unit: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-[14px] font-medium">{label}</span>
      <Stepper value={value} onChange={onChange} step={step} min={min} max={max} unit={unit} int />
    </div>
  )
}

export default function IntervalTimer({ onClose }: { onClose: () => void }) {
  const nav = useNav()
  const { t, ms, phase, active } = useTimerTick()
  useEffect(() => nav.onBack(() => (onClose(), true)), [nav, onClose])

  // lo schermo resta acceso mentre il tempo scorre
  useEffect(() => {
    if (!t.running) return
    let lock: { release: () => Promise<void> } | undefined
    let gone = false
    void (navigator as Navigator & { wakeLock?: { request: (k: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock
      ?.request('screen')
      .then((l) => (gone ? void l.release() : (lock = l)))
      .catch(() => {})
    return () => {
      gone = true
      void lock?.release().catch(() => {})
    }
  }, [t.running])

  const color = phase.name === 'Lavoro' ? 'var(--color-up)' : phase.name === 'Recupero' || phase.name === 'Preparazione' ? 'var(--color-warn)' : 'var(--color-white)'
  const R = 118
  const C = 2 * Math.PI * R

  const toggle = () => {
    tap()
    if (t.running) t.set({ running: false, before: ms })
    else {
      if (phase.done) reset()
      useTimer.getState().set({ running: true, startedAt: Date.now() })
    }
  }

  return (
    <div className="anim-fade pt-safe fixed inset-0 z-[70] mx-auto flex max-w-[480px] flex-col overflow-y-auto bg-black px-5">
      <div className="flex h-14 shrink-0 items-center justify-between">
        <span className="text-[18px] font-bold">Timer</span>
        <button aria-label="Chiudi" onClick={onClose} className="press flex h-10 w-10 items-center justify-center rounded-full bg-s3">
          <X size={20} />
        </button>
      </div>
      <Segmented
        value={t.mode}
        onChange={(mode) => {
          reset()
          t.set({ mode })
        }}
        options={MODES}
      />
      <div className="mt-2 text-center text-[12.5px] text-mute">{ABOUT[t.mode]}</div>

      <div className="relative mx-auto mt-5 flex h-[264px] w-[264px] shrink-0 items-center justify-center">
        <svg viewBox="0 0 264 264" className="absolute inset-0 -rotate-90">
          <circle cx="132" cy="132" r={R} fill="none" stroke="var(--color-s3)" strokeWidth="12" />
          <circle cx="132" cy="132" r={R} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - (active ? Math.max(0.001, phase.part) : 0))} />
        </svg>
        <div className="text-center">
          <div className="text-[13px] font-semibold" style={{ color }}>
            {phase.name}
          </div>
          <div className="num text-[56px] leading-tight font-bold tracking-tight">{fmtDur(phase.show * 1000)}</div>
          <div className="num text-[13px] text-mute">{t.mode === 'amrap' ? `Giri: ${t.laps.length}` : (phase.round ?? (t.mode === 'crono' && t.laps.length ? `Parziali: ${t.laps.length}` : ''))}</div>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-center gap-3">
        <button aria-label="Azzera" onClick={() => (tap(), reset())} disabled={!active} className="press flex h-14 w-14 items-center justify-center rounded-full bg-s3 disabled:opacity-30">
          <RotateCcw size={22} />
        </button>
        <button onClick={toggle} className="press flex h-16 min-w-[150px] items-center justify-center gap-2 rounded-full bg-accent px-6 text-[17px] font-bold text-on-accent">
          {t.running ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
          {t.running ? 'Pausa' : phase.done ? 'Ricomincia' : active ? 'Riprendi' : 'Avvia'}
        </button>
        <button
          aria-label={t.mode === 'amrap' ? 'Aggiungi un giro' : 'Segna un parziale'}
          disabled={!t.running || (t.mode !== 'crono' && t.mode !== 'amrap')}
          onClick={() => {
            thud()
            t.set({ laps: [...t.laps, ms] })
          }}
          className="press flex h-14 w-14 items-center justify-center rounded-full bg-s3 disabled:opacity-30"
        >
          {t.mode === 'amrap' ? <Plus size={24} /> : <Flag size={22} />}
        </button>
      </div>

      {!active && t.mode !== 'crono' && (
        <div className="mt-5 rounded-3xl bg-s2 px-4 py-2">
          {t.mode === 'intervalli' && (
            <>
              <Setting label="Lavoro" value={t.work} onChange={(work) => t.set({ work })} step={5} min={5} max={600} unit="s" />
              <Setting label="Recupero" value={t.rest} onChange={(rest) => t.set({ rest })} step={5} min={5} max={600} unit="s" />
              <Setting label="Giri" value={t.rounds} onChange={(rounds) => t.set({ rounds })} step={1} min={1} max={50} unit="" />
            </>
          )}
          {t.mode === 'emom' && <Setting label="Durata" value={t.emomMin} onChange={(emomMin) => t.set({ emomMin })} step={1} min={1} max={60} unit="min" />}
          {t.mode === 'amrap' && <Setting label="Durata" value={t.amrapMin} onChange={(amrapMin) => t.set({ amrapMin })} step={1} min={1} max={60} unit="min" />}
        </div>
      )}
      {t.mode === 'crono' && t.laps.length > 0 && (
        <div className="mt-4 rounded-3xl bg-s2 px-4 py-1">
          {t.laps
            .map((l, i) => ({ i, l, d: l - (t.laps[i - 1] ?? 0) }))
            .reverse()
            .map((x) => (
              <div key={x.i} className="num flex justify-between border-t border-line py-2 text-[14px] first:border-t-0">
                <span className="text-mute">Parziale {x.i + 1}</span>
                <span>{fmtDur(x.d)}</span>
                <span className="text-dim">{fmtDur(x.l)}</span>
              </div>
            ))}
        </div>
      )}
      <div className="pb-safe shrink-0 pt-6" />
    </div>
  )
}

/** richiamo compatto mostrato nell'allenamento quando il timer è in uso */
export function TimerChip({ onOpen, className }: { onOpen: () => void; className?: string }) {
  const { phase, active } = useTimerTick()
  if (!active) return null
  return (
    <button onClick={onOpen} className={cx('press num flex items-center gap-2 rounded-full bg-s3 px-3.5 py-2 text-[13px] font-semibold', className)}>
      <Timer size={15} />
      {phase.name} · {fmtDur(phase.show * 1000)}
    </button>
  )
}
