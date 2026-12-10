/**
 * Riepilogo dell'allenamento in corso. Chiuso: tre valori. Toccandone uno si apre: i valori vanno in colonna,
 * accanto la mappa dei muscoli allenati e sotto il dettaglio del valore scelto. Si aggiorna a ogni serie completata.
 */
import { ChevronDown, ChevronUp } from 'lucide-react'
import { useState } from 'react'
import { activeMs, fmtN, wVolume } from '../lib/calc'
import { exName, MUSCLE_COLOR, MUSCLE_IT } from '../lib/exercises'
import { heatColor, muscleSets } from '../lib/heatmap'
import { MUSCLES, type MuscleId } from '../lib/muscles'
import { tap } from '../lib/native'
import { estimatedKcal } from '../lib/sports'
import { isWorkSet, setVolume } from '../lib/training'
import type { Exercise, Workout } from '../lib/types'
import { cx } from './kit'
import MuscleMap from './heatmap/MuscleMap'

type Metric = 'volume' | 'sets' | 'exercises'

/** serie di una sola seduta oltre le quali il colore del muscolo è al massimo */
const SESSION_MAX = 10

const TITLE: Record<Metric, string> = {
  volume: 'Volume per muscolo',
  sets: 'Serie per muscolo',
  exercises: 'Avanzamento per esercizio',
}

interface Row {
  key: string
  label: string
  value: string
  share: number
  color: string
}

/** volume per muscolo, con le stesse regole delle serie: intero al primario, metà ai secondari */
function muscleVolume(w: Workout, byId: Record<string, Exercise | undefined>) {
  const acc: Partial<Record<MuscleId, number>> = {}
  const add = (m: string, v: number) => {
    if ((MUSCLES as string[]).includes(m)) acc[m as MuscleId] = (acc[m as MuscleId] ?? 0) + v
  }
  for (const e of w.exercises) {
    const ex = byId[e.exId]
    const vol = e.sets.filter(isWorkSet).reduce((a, s) => a + setVolume(s), 0)
    if (!ex || !vol) continue
    add(ex.primaryMuscles[0], vol)
    for (const m of new Set(ex.secondaryMuscles)) if (m !== ex.primaryMuscles[0]) add(m, vol / 2)
  }
  return acc
}

export default function WorkoutStats({ w, byId, weightKg }: { w: Workout; byId: Record<string, Exercise | undefined>; weightKg: number }) {
  const [open, setOpen] = useState<Metric | null>(null)

  const sets = w.exercises.flatMap((e) => e.sets)
  const done = sets.filter((s) => s.done)
  const doneEx = w.exercises.filter((e) => e.sets.length && e.sets.every((s) => s.done)).length
  const stats: { id: Metric; label: string; value: string }[] = [
    { id: 'volume', label: 'Volume (kg)', value: fmtN(wVolume(w)) },
    { id: 'sets', label: 'Serie', value: `${done.length}/${sets.length}` },
    { id: 'exercises', label: 'Esercizi', value: `${doneEx}/${w.exercises.length}` },
  ]
  const toggle = (id: Metric) => {
    tap()
    setOpen((x) => (x === id ? null : id))
  }

  const stat = (s: (typeof stats)[number], column: boolean) => (
    <button
      key={s.id}
      onClick={() => toggle(s.id)}
      aria-expanded={open != null}
      aria-label={`${s.label}: ${s.value}`}
      className={cx('press rounded-xl py-1', column ? 'px-2.5 text-left' : 'text-center', column && open === s.id && 'bg-s2')}
    >
      <div className="num text-[16px] font-semibold">{s.value}</div>
      <div className="text-[11px] text-mute">{s.label}</div>
    </button>
  )

  const progress = (
    <div role="progressbar" aria-label="Avanzamento dell’allenamento" aria-valuemin={0} aria-valuemax={sets.length} aria-valuenow={done.length} className="h-1 bg-s3">
      <div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${sets.length ? (done.length / sets.length) * 100 : 0}%` }} />
    </div>
  )

  if (!open)
    return (
      <>
        <div className="grid grid-cols-3 px-5">{stats.map((s) => stat(s, false))}</div>
        <button aria-label="Apri il riepilogo con la mappa dei muscoli" onClick={() => toggle('sets')} className="press flex w-full justify-center pb-0.5 text-dim">
          <ChevronDown size={14} />
        </button>
        {progress}
      </>
    )

  const bySets = muscleSets([w], byId, 0, Number.MAX_SAFE_INTEGER)
  const byValue = open === 'volume' ? muscleVolume(w, byId) : bySets
  let rows: Row[]
  if (open === 'exercises')
    rows = w.exercises.map((e) => {
      const n = e.sets.filter((s) => s.done).length
      return {
        key: e.id,
        label: exName(byId[e.exId]),
        value: `${n}/${e.sets.length}`,
        share: e.sets.length ? n / e.sets.length : 0,
        color: MUSCLE_COLOR[byId[e.exId]?.primaryMuscles[0] ?? ''] ?? '#8a8a8a',
      }
    })
  else {
    const top = MUSCLES.filter((m) => (byValue[m] ?? 0) > 0).sort((a, b) => byValue[b]! - byValue[a]!)
    const total = top.reduce((a, m) => a + byValue[m]!, 0)
    rows = top.slice(0, 4).map((m) => ({
      key: m,
      label: MUSCLE_IT[m],
      value: `${open === 'volume' ? `${fmtN(byValue[m]!)} kg` : fmtN(byValue[m]!, 1)} · ${Math.round((byValue[m]! / total) * 100)}%`,
      share: byValue[m]! / byValue[top[0]]!,
      color: MUSCLE_COLOR[m],
    }))
  }

  const reps = done.reduce((a, s) => a + (s.reps ?? 0), 0)
  const kcal = done.length ? estimatedKcal({ ...w, end: w.start + activeMs(w), pausedAt: undefined, pausedMs: undefined }, weightKg) : 0

  return (
    <>
      <div className="px-3 pb-2">
        <div className="flex gap-2">
          <div className="flex w-[104px] shrink-0 flex-col justify-center gap-1">{stats.map((s) => stat(s, true))}</div>
          <div className="flex min-w-0 flex-1 justify-center">
            <div className="w-full max-w-[150px]">
              <MuscleMap fills={Object.fromEntries(MUSCLES.map((m) => [m, heatColor(Math.min(1, bySets[m] / SESSION_MAX))]))} />
            </div>
          </div>
        </div>

        <div className="mt-2 px-2.5">
          <div className="text-[11px] font-semibold text-dim uppercase">{TITLE[open]}</div>
          {!rows.length && <div className="py-1 text-[12.5px] text-mute">{open === 'volume' && done.length ? 'Nessun peso registrato' : 'Completare una serie per vedere i muscoli allenati'}</div>}
          <div className="no-scrollbar max-h-[84px] overflow-y-auto">
            {rows.map((r) => (
              <div key={r.key} className="flex items-center gap-2 py-0.5 text-[12px]">
                <span className="w-[96px] shrink-0 truncate font-medium">{r.label}</span>
                <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-s3">
                  <span className="block h-full rounded-full transition-[width] duration-300" style={{ width: `${r.share * 100}%`, background: r.color }} />
                </span>
                <span className="num w-[92px] shrink-0 text-right text-mute">{r.value}</span>
              </div>
            ))}
          </div>
          <div className="num mt-1 text-[11.5px] text-dim">
            {reps} ripetizioni{kcal ? ` · circa ${fmtN(kcal)} kcal` : ''}
          </div>
        </div>
      </div>
      <button aria-label="Chiudi il riepilogo" onClick={() => toggle(open)} className="press flex w-full justify-center pb-0.5 text-dim">
        <ChevronUp size={14} />
      </button>
      {progress}
    </>
  )
}
