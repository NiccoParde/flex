import { useShallow } from 'zustand/react/shallow'
import { BookOpen, ChevronDown, Flame, HeartPulse, Pencil, Play, Plus, Timer, Trophy } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useNav } from '../nav'
import { currentWeight, useStore } from '../store'
import { exName, useExDB } from '../lib/exercises'
import { defaultTarget, kindOf, routineEstimate, setText } from '../lib/measure'
import { MUSCLE_IT } from '../lib/muscles'
import { addDays, dayKey, fmtAgo, fmtMin, fmtN, fmtShort, fromKey, wSets, wVolume, weekStart } from '../lib/calc'
import type { Routine, Workout } from '../lib/types'
import { Chart } from '../ui/charts'
import { BigTitle, Btn, Card, IconBtn, Segmented, SectionTitle, Sheet, Tile } from '../ui/kit'
import { ExThumb } from '../ui/exercise'
import ExerciseDetail from './ExerciseDetail'
import { iconOfRoutine, iconOfWorkout, WorkoutDot } from '../ui/workout-icons'
import ActiveWorkout from './ActiveWorkout'
import ActivityScreen from './Activity'
import { activityKcal, activitySummary, EFFORT, fmtKm, routineSummary, sportOf, workText, workoutDurationMs as dur } from '../lib/sports'
import MuscleHeatCard from '../ui/heatmap/MuscleHeatCard'
import RecoveryCard from '../ui/RecoveryCard'
import IntervalTimer, { TimerChip } from '../ui/IntervalTimer'
import ExercisePicker from './ExercisePicker'
import RoutineEditor from './RoutineEditor'
import StartWorkoutSheet, { useStartWorkout } from './StartWorkout'
import WorkoutDetail from './WorkoutDetail'
import { StepsCard } from './Steps'
import { useSections } from '../ui/layout'
import { isGarminWorkout } from '../lib/workoutImport'

type M = 'vol' | 'n' | 'min'
const MONTHS = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre']
const PAGE = 10

export default function Train() {
  const nav = useNav()
  const { workouts, routines, active } = useStore(useShallow((x) => ({ workouts: x.workouts, routines: x.routines, active: x.active })))
  const byId = useExDB((s) => s.byId)
  const weight = useStore((s) => currentWeight(s.body, s.profile))
  const restSec = useStore((s) => s.restSec)
  const routineKcal = (a: NonNullable<Routine['activity']>) => a.kcal ?? activityKcal(a.sport, a.effort, a.minutes, weight, a.km)
  const [metric, setMetric] = useState<M>('vol')
  const [chooser, setChooser] = useState(false)
  const [preview, setPreview] = useState<Routine | null>(null)
  const [visible, setVisible] = useState(PAGE)
  const [timerOpen, setTimerOpen] = useState(false)
  const start = useStartWorkout()
  const trendRef = useRef<HTMLDivElement>(null)
  const historyRef = useRef<HTMLDivElement>(null)
  const go = (el: HTMLElement | null) => el?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const today = dayKey()
  const weeks = useMemo(() => {
    const ws = weekStart(today)
    return Array.from({ length: 10 }, (_, i) => {
      const k = addDays(ws, (i - 9) * 7)
      const end = addDays(k, 7)
      const list = workouts.filter((w) => {
        const d = dayKey(w.start)
        return d >= k && d < end
      })
      const vol = list.reduce((a, w) => a + wVolume(w), 0)
      const min = list.reduce((a, w) => a + dur(w) / 60000, 0)
      const v = metric === 'vol' ? vol : metric === 'n' ? list.length : Math.round(min)
      const d = fromKey(k)
      return {
        label: `${d.getDate()}/${d.getMonth() + 1}`,
        value: v,
        tip: `${fmtN(v)} ${metric === 'vol' ? 'kg' : metric === 'n' ? 'sessioni' : 'min'} · sett. ${fmtShort(k)}`,
      }
    })
  }, [workouts, metric, today])

  const streak = useMemo(() => {
    let n = 0
    let k = weekStart(today)
    const has = (wk: string) => workouts.some((w) => weekStart(dayKey(w.start)) === wk)
    if (!has(k)) k = addDays(k, -7)
    while (has(k)) {
      n++
      k = addDays(k, -7)
    }
    return n
  }, [workouts, today])

  const [onlyGarmin, setOnlyGarmin] = useState(false)
  const hasGarmin = workouts.some(isGarminWorkout)
  const filtered = hasGarmin && onlyGarmin
  const ordered = useMemo(() => (filtered ? workouts.filter(isGarminWorkout) : [...workouts]).reverse(), [workouts, filtered])
  const grouped = useMemo(() => {
    const g: { title: string; items: Workout[] }[] = []
    ordered.slice(0, visible).forEach((w) => {
      const d = new Date(w.start)
      const title = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`
      const last = g[g.length - 1]
      if (last?.title === title) last.items.push(w)
      else g.push({ title, items: [w] })
    })
    return g
  }, [ordered, visible])

  // dettagli per ogni routine: ultima volta, durata, serie, muscoli
  const info = useMemo(() => {
    const m = new Map<string, { sets: number; last?: Workout; avgMin?: number; muscles: string[] }>()
    for (const r of routines) {
      const mine = workouts.filter((w) => w.routineId === r.id)
      const last = mine[mine.length - 1]
      const cnt: Record<string, number> = {}
      for (const e of r.exercises) {
        const mu = byId[e.exId]?.primaryMuscles[0]
        if (mu) cnt[mu] = (cnt[mu] ?? 0) + e.sets
      }
      m.set(r.id, {
        sets: r.exercises.reduce((a, e) => a + e.sets, 0),
        last,
        avgMin: mine.length ? Math.round(mine.reduce((a, w) => a + dur(w), 0) / mine.length / 60000) : undefined,
        muscles: Object.entries(cnt)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([k]) => MUSCLE_IT[k as keyof typeof MUSCLE_IT] ?? k),
      })
    }
    return m
  }, [routines, workouts, byId])

  const avg = weeks.reduce((a, w) => a + w.value, 0) / weeks.length
  const avgDur = workouts.length ? Math.round(workouts.reduce((a, w) => a + dur(w), 0) / workouts.length / 60000) : 0
  const unit = metric === 'vol' ? 'kg' : metric === 'n' ? 'sessioni' : 'min'

  const open = (r: Routine) => setPreview(r)

  const layout = useSections('allena', [
    {
      id: 'passi',
      label: 'Passi',
      node: (
        <>
            <StepsCard />
        </>
      ),
    },
    {
      id: 'avvio',
      label: 'Avvio allenamento',
      node: (
        <>
            <div data-tour="allena-start" className="mt-3 rounded-full">
              <Btn className="w-full" icon={Play} onClick={() => (active ? nav.push(<ActiveWorkout />) : setChooser(true))}>
                {active ? 'Riprendi allenamento' : 'Allenamento'}
              </Btn>
            </div>
            <Btn variant="dark" className="mt-2 w-full" icon={HeartPulse} onClick={() => nav.push(<ActivityScreen />)}>
              Cardio e sport
            </Btn>
            <TimerChip onOpen={() => setTimerOpen(true)} className="mt-2 w-full justify-center" />
        </>
      ),
    },
    {
      id: 'numeri',
      label: 'Numeri',
      node: (
        <>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Card
                className="!p-3.5"
                onClick={() => {
                  setMetric('n')
                  go(trendRef.current)
                }}
              >
                <Tile icon={Flame} color="#ff6b5a" size={24} />
                <div className="num mt-2 text-[20px] font-semibold">{streak}</div>
                <div className="text-[11.5px] text-mute">Settimane consecutive</div>
              </Card>
              <Card className="!p-3.5" onClick={() => go(historyRef.current)}>
                <Tile icon={Trophy} color="#ffa53d" size={24} />
                <div className="num mt-2 text-[20px] font-semibold">{workouts.length}</div>
                <div className="text-[11.5px] text-mute">Sessioni</div>
              </Card>
              <Card
                className="!p-3.5"
                onClick={() => {
                  setMetric('min')
                  go(trendRef.current)
                }}
              >
                <Tile icon={Timer} color="#4f8cff" size={24} />
                <div className="num mt-2 text-[20px] font-semibold">{avgDur}′</div>
                <div className="text-[11.5px] text-mute">Durata media</div>
              </Card>
            </div>
        </>
      ),
    },
    {
      id: 'routine',
      label: 'I miei allenamenti',
      node: (
        <>
            <SectionTitle action="Nuovo" onAction={() => nav.push(<RoutineEditor />)}>
              I miei allenamenti
            </SectionTitle>
            <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
              {routines.map((r) => {
                const i = info.get(r.id)!
                return (
                  <button key={r.id} onClick={() => open(r)} className="press flex w-[232px] shrink-0 flex-col rounded-3xl bg-s2 p-4 text-left">
                    <div className="flex items-start justify-between">
                      <WorkoutDot id={iconOfRoutine(r)} size={38} />
                      <span className="mt-1 h-2 w-8 rounded-full" style={{ background: r.color }} />
                    </div>
                    <span className="mt-3 truncate text-[17px] font-semibold">{r.name}</span>
                    <span className="num text-[12.5px] text-mute">{r.activity ? routineSummary(r.activity) : `${r.exercises.length} esercizi · ${i.sets} serie`}</span>
                    {r.activity && <span className="mt-1 truncate text-[12px] text-dim">{sportOf(r.activity.sport).name} · {EFFORT[r.activity.effort].toLowerCase()}</span>}
                    {i.muscles.length > 0 && <span className="mt-1 truncate text-[12px] text-dim">{i.muscles.join(' · ')}</span>}
                    <div className="mt-3 border-t border-line pt-2.5 text-[12.5px] text-mute">
                      {i.last ? (
                        <>
                          <div className="num">
                            Ultima volta <b className="font-semibold text-white">{fmtMin(dur(i.last))}</b> · {fmtAgo(i.last.start)}
                          </div>
                          <div className="num text-dim">
                            {r.activity ? `${fmtN(i.last.kcal ?? i.last.activity?.kcal ?? 0)} kcal` : workText(i.last)}{i.avgMin ? ` · media ${i.avgMin} min` : ''}
                          </div>
                        </>
                      ) : (
                        <div className="num">{r.activity ? `~${fmtN(routineKcal(r.activity))} kcal stimate` : `~${Math.max(10, Math.round(i.sets * 2.6 + r.exercises.length))} min stimati`} · mai eseguito</div>
                      )}
                    </div>
                    <span
                      onClick={(e) => {
                        e.stopPropagation()
                        start(r)
                      }}
                      className="press mt-3 flex h-9 items-center justify-center gap-1.5 rounded-full bg-accent text-[13px] font-semibold text-on-accent"
                    >
                      <Play size={14} fill="currentColor" /> {r.activity ? 'Registra' : 'Inizia'}
                    </span>
                  </button>
                )
              })}
              <button
                onClick={() => nav.push(<RoutineEditor />)}
                className="press flex w-[110px] shrink-0 flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-line text-mute"
              >
                <Plus size={22} />
                <span className="text-[12px] font-medium">Nuovo</span>
              </button>
            </div>
        </>
      ),
    },
    {
      id: 'andamento',
      label: 'Andamento',
      node: (
        <>
            <div ref={trendRef} className="scroll-mt-4">
              <SectionTitle>Andamento</SectionTitle>
            </div>
            <Card>
              <div className="num text-[28px] font-bold tracking-tight">
                {fmtN(avg)}
                <span className="ml-1 text-[13px] font-medium text-mute">{unit} / sett.</span>
              </div>
              <div className="mb-3 text-[12px] text-mute">Media ultime 10 settimane</div>
              <Chart id="train-week" data={weeks} highlight={9} height={150} fmt={(v) => fmtN(v)} />
              <Segmented
                className="mt-3"
                value={metric}
                onChange={setMetric}
                options={[
                  { v: 'vol', label: 'Volume' },
                  { v: 'n', label: 'Sessioni' },
                  { v: 'min', label: 'Minuti' },
                ]}
              />
            </Card>
        </>
      ),
    },
    {
      id: 'muscoli',
      label: 'Muscoli allenati',
      node: (
        <>
            {workouts.length > 0 && <MuscleHeatCard workouts={workouts} byId={byId} />}
        </>
      ),
    },
    {
      id: 'recupero',
      label: 'Recupero',
      node: (
        <>
            <div data-tour="recupero">
              <RecoveryCard workouts={workouts} byId={byId} />
            </div>
        </>
      ),
    },
    {
      id: 'storico',
      label: 'Storico',
      node: (
        <>
            <div ref={historyRef} className="scroll-mt-4">
              <SectionTitle action={hasGarmin ? (filtered ? 'Mostra tutti' : 'Solo Garmin') : undefined}
                onAction={() => { setOnlyGarmin(!filtered); setVisible(PAGE) }}>
                {filtered ? 'Storico Garmin' : 'Storico'}
              </SectionTitle>
            </div>
            {!workouts.length && <div className="py-6 text-center text-[14px] text-mute">Nessun allenamento registrato</div>}
            {grouped.map((g) => (
              <div key={g.title} className="mb-4">
                <div className="mb-1 px-1 text-[12px] font-semibold text-dim uppercase">{g.title}</div>
                <Card className="!py-1">
                  {g.items.map((w, i) => (
                    <button
                      key={w.id}
                      onClick={() => nav.push(<WorkoutDetail id={w.id} />)}
                      className={`press flex w-full items-center gap-3 py-3 text-left ${i ? 'border-t border-line' : ''}`}
                    >
                      <div className="flex w-9 flex-col items-center">
                        <span className="num text-[18px] leading-none font-semibold">{new Date(w.start).getDate()}</span>
                        <span className="text-[10px] text-mute uppercase">{fmtShort(dayKey(w.start)).split(' ')[1]}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-semibold">{w.name}</div>
                        <div className="num truncate text-[12px] text-mute">
                          {w.activity ? activitySummary(w) : `${fmtMin(dur(w))} · ${workText(w)} · ${wSets(w)} serie`}
                        </div>
                      </div>
                      <WorkoutDot id={iconOfWorkout(w, routines)} size={36} />
                    </button>
                  ))}
                </Card>
              </div>
            ))}
            {ordered.length > visible && (
              <button
                onClick={() => setVisible((v) => v + PAGE)}
                className="press mb-2 flex w-full items-center justify-center gap-1.5 rounded-full bg-s2 py-3 text-[14px] font-semibold"
              >
                <ChevronDown size={16} /> Carica altro
                <span className="num text-mute">· {ordered.length - visible}</span>
              </button>
            )}
        </>
      ),
    },
  ])

  return (
    <div className="px-5">
      <BigTitle
        // tre pulsanti: un po' più piccoli e fino al bordo delle schede, per non toccare il titolo
        right={
          <div className="-mr-5 flex gap-1.5 [&_button]:h-9 [&_button]:w-9">
            <span data-tour="timer-btn" className="rounded-full">
              <IconBtn icon={Timer} label="Timer a intervalli" onClick={() => setTimerOpen(true)} />
            </span>
            <IconBtn icon={BookOpen} label="Esercizi" onClick={() => nav.push(<ExercisePicker browse />)} />
            {layout.button}
          </div>
        }
      >
        <span className="text-[clamp(26px,7.4vw,30px)]">Allenamento</span>
      </BigTitle>

      {layout.sections}
      {layout.sheet}
      <StartWorkoutSheet open={chooser} onClose={() => setChooser(false)} />
      {timerOpen && <IntervalTimer onClose={() => setTimerOpen(false)} />}

      <Sheet open={!!preview} onClose={() => setPreview(null)} title={preview?.name}>
        {preview && (
          <>
            <div className="flex flex-col">
              {preview.activity &&
                [
                  ['Disciplina', sportOf(preview.activity.sport).name],
                  ['Durata', `${preview.activity.minutes} min`],
                  ...(preview.activity.km ? [['Distanza', fmtKm(preview.activity.km)]] : []),
                  ['Intensità', EFFORT[preview.activity.effort]],
                  [preview.activity.kcal != null ? 'Calorie' : 'Calorie stimate', `${fmtN(routineKcal(preview.activity))} kcal`],
                ].map(([l, v]) => (
                  <div key={l} className="flex items-center justify-between py-2 text-[15px]">
                    <span className="text-mute">{l}</span>
                    <span className="num font-semibold">{v}</span>
                  </div>
                ))}
              {preview.exercises.map((e, i) => (
                <div key={i} className="flex items-center gap-3 py-2">
                  <button
                    aria-label={`Scheda di ${exName(byId[e.exId])}`}
                    onClick={() => {
                      setPreview(null)
                      nav.push(<ExerciseDetail id={e.exId} />)
                    }}
                    className="press"
                  >
                    <ExThumb ex={byId[e.exId]} size={40} />
                  </button>
                  <div className="min-w-0 flex-1 truncate text-[15px] font-medium">{exName(byId[e.exId])}</div>
                  <span className="num text-[13px] text-mute">
                    {e.sets > 1 || !kindOf(e.exId).cardio ? `${e.sets} × ` : ''}
                    {kindOf(e.exId).measure === 'reps' ? e.reps : setText(kindOf(e.exId).measure, { sec: e.sec ?? defaultTarget(kindOf(e.exId)).sec, km: e.km })}
                  </span>
                </div>
              ))}
              {!preview.activity &&
                (() => {
                  const est = routineEstimate(preview.exercises, weight, restSec)
                  return (
                    <div className="num mt-1 flex items-center justify-between py-2 text-[15px]">
                      <span className="text-mute">Stima media</span>
                      <span className="font-semibold">
                        circa {est.minutes} min · {fmtN(est.kcal)} kcal
                      </span>
                    </div>
                  )
                })()}
            </div>
            <div className="mt-4 flex gap-2">
              <Btn
                icon={Play}
                className="flex-1"
                onClick={() => {
                  const r = preview
                  setPreview(null)
                  start(r)
                }}
              >
                {preview.activity ? 'Registra' : 'Inizia'}
              </Btn>
              <Btn
                variant="dark"
                icon={Pencil}
                onClick={() => {
                  const r = preview
                  setPreview(null)
                  nav.push(r.activity ? <ActivityScreen routine={r.id} /> : <RoutineEditor routine={r} />)
                }}
              />
            </div>
          </>
        )}
      </Sheet>
    </div>
  )
}
