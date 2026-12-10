import { Flag, Check, ChevronDown, MoreHorizontal, Pause, Play, Plus, Square, Sun, Timer, Trash2, Trophy, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNav } from '../nav'
import { currentWeight, lastRestFor, lastSetsFor, makeSet, stopSet, useStore } from '../store'
import { exName, MUSCLE_IT, useExDB } from '../lib/exercises'
import { fmtSec, kindOf, startingSets, type Measure } from '../lib/measure'
import { activeMs, fmtDur, fmtN, uid } from '../lib/calc'
import WorkoutStats from '../ui/WorkoutStats'
import Sortable, { moved } from '../ui/Sortable'
import { bestsOf, e1rm, historyBests, isWorkSet, SET_TYPE_UI, type Bests } from '../lib/training'
import { playSound } from '../lib/sound'
import { SwipeRow } from '../ui/extras'
import { confirmDelete } from '../ui/confirm'
import type { SetType, WExercise, WSet } from '../lib/types'
import { success, tap, thud } from '../lib/native'
import { Btn, cx, NumInput, Sheet } from '../ui/kit'
import TimeInput from '../ui/TimeInput'
import { ExThumb } from '../ui/exercise'
import { ExerciseRest } from '../ui/RestPicker'
import { cancelRestEnd, scheduleRestEnd } from '../lib/notify'
import IntervalTimer, { TimerChip } from '../ui/IntervalTimer'
import ExercisePicker from './ExercisePicker'
import ExerciseDetail from './ExerciseDetail'
import WorkoutDetail from './WorkoutDetail'

const TYPE_LABEL = SET_TYPE_UI

const RPE = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10]

/** colonne della tabella delle serie: serie, precedente, valori, cronometro, spunta */
const COLS: Record<Measure, string> = {
  reps: 'grid-cols-[34px_1fr_64px_56px_40px] gap-x-2',
  time: 'grid-cols-[34px_1fr_76px_36px_40px] gap-x-2',
  load: 'grid-cols-[30px_1fr_54px_66px_34px_36px] gap-x-1.5',
  distance: 'grid-cols-[30px_1fr_54px_66px_34px_36px] gap-x-1.5',
}
const BIG_COLS: Record<Measure, string> = {
  reps: 'grid-cols-[48px_1fr_1fr_60px] gap-x-2',
  time: 'grid-cols-[48px_1fr_60px_60px] gap-x-2',
  load: 'grid-cols-[40px_1fr_1fr_52px_52px] gap-x-1.5',
  distance: 'grid-cols-[40px_1fr_1fr_52px_52px] gap-x-1.5',
}

/** la serie dell'ultima volta, in breve (la colonna è stretta) */
function prevText(measure: Measure, p?: WSet) {
  if (!p) return '—'
  if (measure === 'reps') return `${fmtN(p.kg ?? 0, 1)} × ${p.reps}`
  return p.sec ? fmtSec(p.sec) : p.km ? `${fmtN(p.km, 2)} km` : '—'
}

/** secondi che mancano alla fine del recupero */
const left = (end: number) => Math.max(0, Math.ceil((end - Date.now()) / 1000))

/** ridisegna solo ciò che dipende dall'orologio, non tutto l'allenamento */
function Live({ children }: { children: () => ReactNode }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 500)
    return () => clearInterval(t)
  }, [])
  return <>{children()}</>
}

export default function ActiveWorkout() {
  const nav = useNav()
  const active = useStore((s) => s.active)
  const workouts = useStore((s) => s.workouts)
  const restSec = useStore((s) => s.restSec)
  const weight = useStore((s) => currentWeight(s.body, s.profile))
  const { updateActive, finishWorkout, discardWorkout } = useStore.getState()
  const byId = useExDB((s) => s.byId)
  const [restEnd, setRestEnd] = useState<number | null>(null)
  const [restTotal, setRestTotal] = useState(restSec)
  const [finishOpen, setFinishOpen] = useState(false)
  const [setMenu, setSetMenu] = useState<{ ex: string; set: string } | null>(null)
  const [exMenu, setExMenu] = useState<string | null>(null)
  const [nameEdit, setNameEdit] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [timerOpen, setTimerOpen] = useState(false)
  /** una mano / sole diretto: pulsanti grandi e contrasto massimo */
  const big = useStore((s) => s.settings.bigMode)
  const setSettings = useStore((s) => s.setSettings)
  const soundRef = useRef<'set' | null>(null)
  const announced = useRef<Set<string> | null>(null)
  const frozenRest = useRef<number | null>(null)
  const paused = !!active?.pausedAt

  const notifRest = useStore((s) => s.settings.notif.rest)
  // avviso di fine recupero anche con l'app in background (+1 s: in primo piano ci pensa il timer)
  useEffect(() => {
    if (restEnd && notifRest) void scheduleRestEnd(Math.max(1, Math.round((restEnd - Date.now()) / 1000)) + 1)
    else void cancelRestEnd()
  }, [restEnd, notifRest])
  // fine del recupero con l'app aperta
  useEffect(() => {
    if (!restEnd) return
    const t = setTimeout(() => {
      success()
      playSound('rest')
      setRestEnd(null)
    }, Math.max(0, restEnd - Date.now()))
    return () => clearTimeout(t)
  }, [restEnd])

  // in pausa il recupero si ferma e riparte da dove era
  useEffect(() => {
    if (paused && restEnd) {
      frozenRest.current = Math.max(0, restEnd - Date.now())
      setRestEnd(null)
    } else if (!paused && frozenRest.current != null) {
      setRestEnd(Date.now() + frozenRest.current)
      frozenRest.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused])

  // il cronometro della serie ha raggiunto il tempo previsto: suono e vibrazione
  const running = active?.exercises.flatMap((e) => e.sets).find((s) => s.t0 != null)
  const goalAt = running?.sec && !paused ? running.t0! + running.sec * 1000 : null
  useEffect(() => {
    if (!goalAt || goalAt <= Date.now()) return
    const t = setTimeout(() => {
      success()
      playSound('rest')
    }, goalAt - Date.now())
    return () => clearTimeout(t)
  }, [goalAt])

  // serie che battono un record (stessi criteri del salvataggio): mostrano il trofeo giallo
  const prSets = useMemo(() => {
    const out = new Set<string>()
    if (!active) return out
    const run = new Map<string, Bests>()
    for (const e of active.exercises) {
      const hist = run.get(e.exId) ?? historyBests(workouts, e.exId, active.id)
      let cur = hist
      for (const st of e.sets) {
        if (!isWorkSet(st)) continue
        if (hist.maxReps > 0) {
          const kg = st.kg ?? 0
          const reps = st.reps ?? 0
          if (kg > cur.maxWeight + 1e-6 || (e1rm(kg, reps) ?? 0) > cur.e1rm + 0.05 || kg * reps > cur.maxVolumeSet + 1e-6 || reps > cur.maxReps) out.add(st.id)
        }
        const b = bestsOf([st])
        cur = {
          maxWeight: Math.max(cur.maxWeight, b.maxWeight),
          maxVolumeSet: Math.max(cur.maxVolumeSet, b.maxVolumeSet),
          maxReps: Math.max(cur.maxReps, b.maxReps),
          e1rm: Math.max(cur.e1rm, b.e1rm),
        }
      }
      run.set(e.exId, cur)
    }
    return out
  }, [active, workouts])

  // suoni: fine serie, oppure record se la serie ne batte uno
  useEffect(() => {
    if (announced.current == null) {
      announced.current = new Set(prSets)
      soundRef.current = null
      return
    }
    const fresh = [...prSets].filter((id) => !announced.current!.has(id))
    announced.current = new Set(prSets)
    if (fresh.length) {
      soundRef.current = null
      playSound('pr')
      success()
    } else if (soundRef.current) {
      playSound(soundRef.current)
      soundRef.current = null
    }
  })

  if (!active) {
    return (
      <div className="pt-safe flex h-full flex-col items-center justify-center px-5">
        <div className="text-[15px] text-mute">Nessun allenamento attivo</div>
        <Btn className="mt-4" onClick={nav.pop}>
          Indietro
        </Btn>
      </div>
    )
  }

  const upEx = (exId: string, fn: (e: WExercise) => WExercise) =>
    updateActive((w) => ({ ...w, exercises: w.exercises.map((e) => (e.id === exId ? fn(e) : e)) }))
  const upSet = (exId: string, setId: string, patch: Partial<WSet>) =>
    upEx(exId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }))

  /** la serie è appena finita: suono, vibrazione e recupero dell'esercizio (non dopo una distanza) */
  const afterSet = (e: WExercise, measure: Measure) => {
    soundRef.current = 'set'
    thud()
    if (measure === 'distance') return
    const rest = e.rest ?? restSec
    if (rest <= 0) return setRestEnd(null)
    setRestTotal(rest)
    setRestEnd(Date.now() + rest * 1000)
  }

  /** recupero scelto per un esercizio: lo ricorda anche la routine da cui si è partiti */
  const setExRest = (e: WExercise, rest?: number) => {
    upEx(e.id, (x) => ({ ...x, rest }))
    const st = useStore.getState()
    const r = st.routines.find((x) => x.id === active.routineId)
    if (r?.exercises.some((x) => x.exId === e.exId)) st.saveRoutine({ ...r, exercises: r.exercises.map((x) => (x.exId === e.exId ? { ...x, rest } : x)) })
  }

  const toggleDone = (e: WExercise, s: WSet, prev?: WSet) => {
    const measure = kindOf(e.exId).measure
    if (s.t0 != null) return stopWatch(e, s, prev)
    if (!s.done) {
      const kg = s.kg ?? prev?.kg ?? 0
      if (measure === 'reps') {
        const reps = s.reps ?? prev?.reps ?? null
        if (reps == null) return
        upSet(e.id, s.id, { done: true, kg, reps, at: Date.now() })
      } else {
        const sec = s.sec ?? prev?.sec ?? null
        const km = measure === 'distance' ? (s.km ?? prev?.km ?? null) : null
        if (!sec && !km) return
        upSet(e.id, s.id, { done: true, kg: measure === 'load' ? kg : null, sec, km, at: Date.now() })
      }
      afterSet(e, measure)
    } else {
      upSet(e.id, s.id, { done: false, at: undefined })
      tap()
    }
  }

  /** cronometro della singola serie: ne conta una alla volta */
  const startWatch = (s: WSet) => {
    if (paused) return
    const now = Date.now()
    updateActive((w) => ({
      ...w,
      exercises: w.exercises.map((x) => ({ ...x, sets: x.sets.map((y) => (y.id === s.id ? { ...y, t0: now, done: false, at: undefined } : stopSet(y, now))) })),
    }))
    setRestEnd(null)
    thud()
  }
  function stopWatch(e: WExercise, s: WSet, prev?: WSet) {
    const measure = kindOf(e.exId).measure
    const done = stopSet(s, active?.pausedAt ?? Date.now())
    upSet(e.id, s.id, {
      ...done,
      t0: undefined,
      kg: measure === 'load' ? (s.kg ?? prev?.kg ?? 0) : null,
      km: measure === 'distance' ? (s.km ?? prev?.km ?? null) : null,
    })
    afterSet(e, measure)
  }

  const addExercises = (ids: string[]) =>
    updateActive((w) => ({
      ...w,
      exercises: [
        ...w.exercises,
        ...ids.map((exId) => {
          const prev = lastSetsFor(workouts, exId)
          const n = Math.max(startingSets(kindOf(exId)), prev?.length ?? 0)
          return { id: uid(), exId, rest: lastRestFor(workouts, exId), sets: Array.from({ length: n }, () => makeSet()) }
        }),
      ],
    }))

  const finish = () => {
    const w = finishWorkout()
    setFinishOpen(false)
    nav.pop()
    if (w && w.exercises.length) {
      success()
      nav.push(<WorkoutDetail id={w.id} fresh />)
    }
  }

  // un cronometro acceso conta: alla fine si ferma e la serie si salva
  const doneSets = active.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done || s.t0 != null).length, 0)

  // la prossima serie da completare, per il pulsante grande in basso
  const next = (() => {
    for (const e of active.exercises) {
      const i = e.sets.findIndex((s) => !s.done)
      if (i >= 0) return { e, s: e.sets[i], i, prev: lastSetsFor(workouts, e.exId)?.[i] }
    }
    return null
  })()
  const nextReps = next ? (next.s.reps ?? next.prev?.reps ?? null) : null
  const nextTimed = next ? kindOf(next.e.exId).measure !== 'reps' : false

  return (
    <div className={cx('min-h-full pb-40', big && 'big-mode')}>
      {/* header */}
      <div className="pt-safe sticky top-0 z-20 bg-black">
        <div className="flex h-12 items-center gap-2 px-3">
          <button onClick={nav.pop} className="press flex h-10 w-10 items-center justify-center rounded-full">
            <ChevronDown size={26} />
          </button>
          <div className="flex flex-1 items-center justify-center gap-2">
            <div className={cx('num font-semibold', big ? 'text-[22px]' : 'text-[17px]', paused && 'pause-pulse text-warn')}>
              <Live>{() => fmtDur(activeMs(active))}</Live>
            </div>
            <button
              onClick={() => {
                tap()
                if (paused) useStore.getState().resumeActive()
                else useStore.getState().pauseActive()
              }}
              aria-label={paused ? 'Riprendi' : 'Metti in pausa'}
              className="press flex h-8 w-8 items-center justify-center rounded-full bg-s3"
            >
              {paused ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
            </button>
          </div>
          <button data-tour="timer" aria-label="Timer a intervalli" onClick={() => setTimerOpen(true)} className="press flex h-8 w-8 items-center justify-center rounded-full bg-s3">
            <Timer size={16} />
          </button>
          <button
            aria-label="Alto contrasto e pulsanti grandi"
            aria-pressed={big}
            onClick={() => {
              tap()
              setSettings({ bigMode: !big })
            }}
            className={cx('press flex h-8 w-8 items-center justify-center rounded-full', big ? 'bg-accent text-on-accent' : 'bg-s3')}
          >
            <Sun size={16} />
          </button>
          <button
            onClick={() => setFinishOpen(true)}
            className="press rounded-full bg-accent px-4 py-1.5 text-[14px] font-semibold text-on-accent"
          >
            Fine
          </button>
        </div>
        <WorkoutStats w={active} byId={byId} weightKg={weight} />
      </div>

      <div className="px-4">
        {nameEdit ? (
          <input
            autoFocus
            defaultValue={active.name}
            onBlur={(e) => {
              updateActive((w) => ({ ...w, name: e.target.value || w.name }))
              setNameEdit(false)
            }}
            className="mt-4 w-full bg-transparent px-1 text-[26px] font-bold tracking-tight outline-none"
          />
        ) : (
          <h1 onClick={() => setNameEdit(true)} className="mt-4 px-1 text-[26px] font-bold tracking-tight">
            {active.name}
          </h1>
        )}

        <TimerChip onOpen={() => setTimerOpen(true)} className="mt-2" />

        <Sortable
          items={active.exercises}
          keyOf={(e) => e.id}
          onReorder={(from, to) => updateActive((w) => ({ ...w, exercises: moved(w.exercises, from, to) }))}
          className="mt-4 flex flex-col gap-4"
        >
        {(e, _, { compact, lifted, handle }) => {
          const ex = byId[e.exId]
          const prev = lastSetsFor(workouts, e.exId)
          const measure = kindOf(e.exId).measure
          const cols = big ? BIG_COLS[measure] : COLS[measure]
          const inputCls = cx('w-full min-w-0 rounded-lg !bg-s3 text-center font-semibold focus:!bg-white/15', big ? (measure === 'reps' ? 'h-14 text-[24px]' : 'h-14 text-[20px]') : 'h-9 text-[15px]')
          let n = 0
          return (
            <div className={cx('big-card rounded-3xl bg-s2 p-3', lifted && 'shadow-2xl ring-1 ring-accent')}>
              {/* tenendo premuta l'intestazione l'esercizio si sposta */}
              <div className="flex items-center gap-3" {...handle()}>
                <button onClick={() => nav.push(<ExerciseDetail id={e.exId} />)} className="press">
                  <ExThumb ex={ex} size={44} />
                </button>
                <div className="min-w-0 flex-1" onClick={() => nav.push(<ExerciseDetail id={e.exId} />)}>
                  <div className="truncate text-[16px] font-semibold">{exName(ex)}</div>
                  <div className="truncate text-[12px] text-mute">{ex?.primaryMuscles.map((m) => MUSCLE_IT[m]).join(', ')}</div>
                </div>
                <button onClick={() => setExMenu(e.id)} className="press flex h-9 w-9 items-center justify-center rounded-full">
                  <MoreHorizontal size={20} className="text-mute" />
                </button>
              </div>

              {!compact && (
              <>
              <div className="mt-1.5 px-1">
                <ExerciseRest value={e.rest} fallback={restSec} onChange={(v) => setExRest(e, v)} />
              </div>

              <div className={cx('mt-1.5 grid items-center px-1 text-[11px] font-medium text-dim uppercase', cols)}>
                <span className="text-center">Serie</span>
                {!big && <span>Prec.</span>}
                {(measure === 'reps' || measure === 'load') && <span className="text-center">kg</span>}
                {measure === 'distance' && <span className="text-center">km</span>}
                <span className="text-center">{measure === 'reps' ? 'Rip' : 'Tempo'}</span>
                {measure !== 'reps' && <span />}
                <span />
              </div>
              {e.sets.map((s, i) => {
                const p = prev?.[i]
                const label = s.type === 'n' ? String(++n) : TYPE_LABEL[s.type].short
                return (
                  <SwipeRow
                    key={s.id}
                    className="mt-1"
                    onDelete={() => {
                      tap()
                      confirmDelete({ title: 'Eliminare la serie?', onOk: () => upEx(e.id, (x) => ({ ...x, sets: x.sets.filter((y) => y.id !== s.id) })) })
                    }}
                  >
                  <div
                    className={cx('grid items-center rounded-xl px-1 py-1 transition-colors', cols, s.done && 'bg-up/12')}
                  >
                    <button
                      onClick={() => setSetMenu({ ex: e.id, set: s.id })}
                      className={cx('num relative flex flex-col items-center justify-center rounded-lg text-center leading-none font-semibold', big ? 'h-14 bg-s3 text-[20px]' : 'h-8 text-[14px]')}
                      style={{ color: TYPE_LABEL[s.type].color }}
                    >
                      {label}
                      {(s.rpe != null || s.side) && (
                        <span className="mt-0.5 text-[9px] font-medium text-mute">
                          {[s.side && (s.side === 'sx' ? 'Sx' : 'Dx'), s.rpe != null && `@${fmtN(s.rpe, 1)}`].filter(Boolean).join(' ')}
                        </span>
                      )}
                      {prSets.has(s.id) && <Trophy key="pr" size={13} className="trophy-in absolute -top-1 -right-1.5 text-[#ffd60a]" fill="currentColor" />}
                    </button>
                    {!big && <span className="num truncate text-[13px] text-dim">{prevText(measure, p)}</span>}
                    {(measure === 'reps' || measure === 'load') && (
                      <NumInput optional value={s.kg} placeholder={p?.kg != null ? String(p.kg) : '0'} onChange={(kg) => upSet(e.id, s.id, { kg })} className={inputCls} />
                    )}
                    {measure === 'reps' && (
                      <NumInput optional int value={s.reps} placeholder={p?.reps != null ? String(p.reps) : '0'} onChange={(reps) => upSet(e.id, s.id, { reps })} className={inputCls} />
                    )}
                    {measure === 'distance' && (
                      <NumInput optional value={s.km} placeholder={p?.km != null ? String(p.km) : '0'} onChange={(km) => upSet(e.id, s.id, { km })} className={inputCls} />
                    )}
                    {measure !== 'reps' &&
                      (s.t0 != null ? (
                        <div className={cx('num flex w-full items-center justify-center rounded-lg bg-accent font-bold text-on-accent', big ? 'h-14 text-[20px]' : 'h-9 text-[15px]')}>
                          <Live>
                            {() => {
                              const sec = Math.max(0, Math.floor(((active.pausedAt ?? Date.now()) - s.t0!) / 1000))
                              return <span className={s.sec && sec >= s.sec ? 'underline underline-offset-4' : ''}>{fmtSec(sec)}</span>
                            }}
                          </Live>
                        </div>
                      ) : (
                        <TimeInput
                          value={s.sec}
                          unit={measure === 'distance' ? 'min' : 'sec'}
                          placeholder={p?.sec ? fmtSec(p.sec) : '0:00'}
                          label={`Tempo della serie ${i + 1}`}
                          onChange={(sec) => upSet(e.id, s.id, { sec })}
                          className={cx(inputCls, 'num outline-none')}
                        />
                      ))}
                    {measure !== 'reps' && (
                      <button
                        onClick={() => (s.t0 != null ? stopWatch(e, s, p) : startWatch(s))}
                        aria-label={s.t0 != null ? 'Ferma il cronometro' : 'Avvia il cronometro'}
                        className={cx('press flex items-center justify-center justify-self-center rounded-full', big ? 'h-14 w-full rounded-lg' : 'h-9 w-9', s.t0 != null ? 'bg-down text-[#fff]' : 'bg-s3')}
                      >
                        {s.t0 != null ? <Square size={big ? 22 : 14} fill="currentColor" /> : <Play size={big ? 24 : 15} fill="currentColor" />}
                      </button>
                    )}
                    <button
                      onClick={() => toggleDone(e, s, p)}
                      aria-label={s.done ? 'Segna come da fare' : 'Completa la serie'}
                      className={cx(
                        'flex items-center justify-center justify-self-end rounded-lg transition-colors',
                        big ? 'h-14 w-full' : 'h-9 w-9',
                        s.done ? 'bg-up text-black' : 'bg-s3 text-dim',
                      )}
                    >
                      <Check key={String(s.done)} size={big ? 30 : 18} strokeWidth={3} className={s.done ? 'check-pop' : ''} />
                    </button>
                  </div>
                  </SwipeRow>
                )
              })}
              <button
                onClick={() => {
                  tap()
                  const lastS = e.sets[e.sets.length - 1]
                  upEx(e.id, (x) => ({ ...x, sets: [...x.sets, { ...makeSet(lastS?.kg ?? null, lastS?.reps ?? null), sec: lastS?.sec ?? null, km: lastS?.km ?? null }] }))
                }}
                className={cx('press mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-s3 font-semibold', big ? 'py-4 text-[17px]' : 'py-2.5 text-[13px]')}
              >
                <Plus size={big ? 22 : 16} /> Serie
              </button>
              </>
              )}
            </div>
          )
        }}
        </Sortable>

        <Btn
          variant="dark"
          icon={Plus}
          className="mt-4 w-full"
          onClick={() => nav.push(<ExercisePicker onPick={addExercises} />)}
        >
          Aggiungi esercizio
        </Btn>
        <Btn icon={Flag} className="mt-3 w-full" onClick={() => setFinishOpen(true)}>
          Fine
        </Btn>
        <button onClick={() => setCancelOpen(true)} className="press mt-2 w-full py-3 text-[14px] font-semibold text-down">
          Annulla allenamento
        </button>
      </div>

      {/* in pausa */}
      {paused && (
        <div className="pb-safe anim-sheet fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[480px] px-4 pb-4">
          <div className="flex items-center gap-3 rounded-3xl bg-s2 px-4 py-3 shadow-2xl">
            <Pause size={20} className="text-warn" fill="currentColor" />
            <div className="flex-1">
              <div className="text-[15px] font-semibold">In pausa</div>
              <div className="text-[12px] text-mute">{active.autoPaused ? 'Chiamata in corso' : 'Il tempo è fermo'}</div>
            </div>
            <button onClick={() => useStore.getState().resumeActive()} className="press rounded-full bg-accent px-4 py-2 text-[14px] font-semibold text-on-accent">
              Riprendi
            </button>
          </div>
        </div>
      )}

      {/* timer recupero */}
      {restEnd != null && !paused && (
        <div className="pb-safe anim-sheet fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[480px] px-4 pb-4">
          <div className="overflow-hidden rounded-3xl bg-accent text-on-accent shadow-2xl">
            <div className="h-1 bg-on-accent/10">
              <Live>{() => <div className="h-full bg-on-accent transition-[width] duration-500" style={{ width: `${(left(restEnd) / restTotal) * 100}%` }} />}</Live>
            </div>
            <div className={cx('flex items-center gap-2 px-4', big ? 'big-actions py-4' : 'py-3')}>
              <Timer size={20} />
              <span className={cx('num flex-1 font-bold', big ? 'text-[34px]' : 'text-[22px]')}><Live>{() => fmtDur(left(restEnd) * 1000)}</Live></span>
              <button
                onClick={() => {
                  setRestEnd((x) => (x ? x - 15000 : x))
                }}
                className="press rounded-full bg-on-accent/10 px-3 py-1.5 text-[13px] font-semibold"
              >
                −15
              </button>
              <button
                onClick={() => {
                  setRestEnd((x) => (x ? x + 15000 : x))
                  setRestTotal((t) => t + 15)
                }}
                className="press rounded-full bg-on-accent/10 px-3 py-1.5 text-[13px] font-semibold"
              >
                +15
              </button>
              <button onClick={() => setRestEnd(null)} className="press rounded-full bg-on-accent px-3 py-1.5 text-[13px] font-semibold text-accent">
                Salta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* una mano: la prossima serie si completa dal fondo dello schermo */}
      {big && !paused && restEnd == null && next && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[480px] px-4 pb-4">
          <button
            disabled={!nextTimed && nextReps == null}
            onClick={() => (!nextTimed ? toggleDone(next.e, next.s, next.prev) : next.s.t0 != null ? stopWatch(next.e, next.s, next.prev) : startWatch(next.s))}
            className="press flex min-h-[76px] w-full items-center gap-3 rounded-3xl bg-accent px-5 py-3 text-left text-on-accent shadow-2xl disabled:opacity-60"
          >
            {!nextTimed ? (
              <Check size={30} strokeWidth={3} className="shrink-0" />
            ) : next.s.t0 != null ? (
              <Square size={28} fill="currentColor" className="shrink-0" />
            ) : (
              <Play size={30} fill="currentColor" className="shrink-0" />
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[18px] font-bold">
                {nextTimed
                  ? next.s.t0 != null
                    ? 'Ferma il cronometro'
                    : `Avvia il tempo della serie ${next.i + 1}`
                  : nextReps == null
                    ? 'Inserisci le ripetizioni'
                    : `Completa la serie ${next.i + 1}`}
              </span>
              <span className="num block truncate text-[14px] font-semibold opacity-70">
                {exName(byId[next.e.exId])}
                {!nextTimed && nextReps != null && ` · ${fmtN(next.s.kg ?? next.prev?.kg ?? 0, 1)} kg × ${nextReps}`}
              </span>
            </span>
          </button>
        </div>
      )}

      {timerOpen && <IntervalTimer onClose={() => setTimerOpen(false)} />}

      {/* menu serie */}
      <Sheet open={!!setMenu} onClose={() => setSetMenu(null)} title="Serie">
        {(() => {
          const cur = setMenu && active.exercises.find((x) => x.id === setMenu.ex)?.sets.find((x) => x.id === setMenu.set)
          return (
            <>
              <div className="mb-2 text-[13px] text-mute">Lato · per gli esercizi con un arto alla volta</div>
              <div className="mb-4 grid grid-cols-3 gap-1.5">
                {([undefined, 'sx', 'dx'] as const).map((side) => (
                  <button
                    key={side ?? 'no'}
                    onClick={() => {
                      if (setMenu) upSet(setMenu.ex, setMenu.set, { side })
                      tap()
                    }}
                    className={cx('rounded-full py-2 text-[13px] font-semibold', cur?.side === side ? 'bg-accent text-on-accent' : 'bg-s3')}
                  >
                    {side === 'sx' ? 'Sinistro' : side === 'dx' ? 'Destro' : 'Entrambi'}
                  </button>
                ))}
              </div>
              <div className="mb-2 text-[13px] text-mute">RPE · sforzo percepito</div>
              <div className="mb-4 grid grid-cols-5 gap-1.5">
                {RPE.map((r) => (
                  <button
                    key={r}
                    onClick={() => {
                      if (setMenu) upSet(setMenu.ex, setMenu.set, { rpe: cur?.rpe === r ? null : r })
                      tap()
                    }}
                    className={cx(
                      'num rounded-full py-2 text-[13px] font-semibold',
                      cur?.rpe === r ? 'bg-accent text-on-accent' : 'bg-s3',
                    )}
                  >
                    {fmtN(r, 1)}
                  </button>
                ))}
              </div>
            </>
          )
        })()}
        <div className="mb-1 text-[13px] text-mute">Tipo</div>
        <div className="flex flex-col gap-1">
          {(Object.keys(TYPE_LABEL) as SetType[]).map((t) => (
            <button
              key={t}
              onClick={() => {
                if (setMenu) upSet(setMenu.ex, setMenu.set, { type: t })
                setSetMenu(null)
              }}
              className="press flex items-center gap-3 rounded-2xl px-2 py-3 text-left"
            >
              <span
                className="num flex h-8 w-8 items-center justify-center rounded-lg bg-s3 text-[14px] font-bold"
                style={{ color: TYPE_LABEL[t].color }}
              >
                {TYPE_LABEL[t].short || '1'}
              </span>
              <span className="text-[15px] font-medium">{TYPE_LABEL[t].long}</span>
            </button>
          ))}
          <button
            onClick={() => {
              const m = setMenu
              if (!m) return
              confirmDelete({
                title: 'Eliminare la serie?',
                onOk: () => {
                  upEx(m.ex, (x) => ({ ...x, sets: x.sets.filter((s) => s.id !== m.set) }))
                  setSetMenu(null)
                },
              })
            }}
            className="press mt-2 flex items-center gap-3 rounded-2xl px-2 py-3 text-left text-down"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-down/15">
              <Trash2 size={16} />
            </span>
            <span className="text-[15px] font-medium">Elimina serie</span>
          </button>
        </div>
      </Sheet>

      {/* menu esercizio */}
      <Sheet open={!!exMenu} onClose={() => setExMenu(null)} title="Esercizio">
        <button
          onClick={() => {
            const id = exMenu
            if (!id) return
            confirmDelete({
              title: 'Rimuovere l’esercizio?',
              sub: 'Le serie registrate per questo esercizio andranno perse.',
              action: 'Rimuovi',
              onOk: () => {
                updateActive((w) => ({ ...w, exercises: w.exercises.filter((e) => e.id !== id) }))
                setExMenu(null)
              },
            })
          }}
          className="press flex w-full items-center gap-3 rounded-2xl px-2 py-3 text-left text-down"
        >
          <X size={18} /> <span className="text-[15px] font-medium">Rimuovi esercizio</span>
        </button>
      </Sheet>

      {/* conferma fine */}
      <Sheet open={finishOpen} onClose={() => setFinishOpen(false)}>
        <div className="py-2 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-s2 text-up">
            <Flag size={28} />
          </span>
          <div className="mt-2 text-[20px] font-bold">Concludere?</div>
          <div className="mt-1 text-[14px] text-mute">
            {doneSets} {doneSets === 1 ? 'serie completata' : 'serie completate'} · {fmtDur(activeMs(active))}
          </div>
          {doneSets ? (
            <Btn className="mt-6 w-full" onClick={finish}>
              Salva allenamento
            </Btn>
          ) : (
            <>
              <div className="mt-2 text-[12.5px] text-mute">Nessuna serie completata: non ci sono dati da salvare.</div>
              <Btn
                variant="danger"
                icon={Trash2}
                className="mt-4 w-full"
                onClick={() => {
                  setFinishOpen(false)
                  discardWorkout()
                  nav.pop()
                }}
              >
                Scarta allenamento
              </Btn>
            </>
          )}
          <Btn variant="dark" className="mt-2 w-full" onClick={() => setFinishOpen(false)}>
            Continua
          </Btn>
        </div>
      </Sheet>

      {/* conferma annullamento */}
      <Sheet open={cancelOpen} onClose={() => setCancelOpen(false)}>
        <div className="py-2 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-down/15 text-down">
            <Trash2 size={28} />
          </span>
          <div className="mt-2 text-[20px] font-bold">Annullare l’allenamento?</div>
          <div className="mt-1 text-[14px] text-mute">
            {doneSets === 0 ? 'Non è stato registrato alcun dato.' : doneSets === 1 ? 'La serie completata andrà persa.' : `Le ${doneSets} serie completate andranno perse.`}
          </div>
          <Btn
            variant="danger"
            className="mt-6 w-full"
            onClick={() => {
              setCancelOpen(false)
              discardWorkout()
              nav.pop()
            }}
          >
            Annulla allenamento
          </Btn>
          <Btn variant="dark" className="mt-2 w-full" onClick={() => setCancelOpen(false)}>
            Continua
          </Btn>
        </div>
      </Sheet>
    </div>
  )
}
