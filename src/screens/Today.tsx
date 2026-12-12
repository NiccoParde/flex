import { isIOS } from '../lib/flex'
import { useShallow } from 'zustand/react/shallow'
import { BicepsFlexed, ChefHat, ChevronRight, Dumbbell, Flame, Footprints, Moon, Plus, Scale, ShoppingCart, User, Utensils } from 'lucide-react'
import Avatar from '../ui/Avatar'
import { APP_NAME } from '../lib/version'
import { useMemo, useState } from 'react'
import { useNav } from '../nav'
import { currentBF, currentWeight, useStore } from '../store'
import { burnedOn, fmtKm, workText } from '../lib/sports'
import { useSections } from '../ui/layout'
import { activeMs, addDays, bmi, dayKey, dayTotals, dow, fmtMin, fmtN, fmtShort, latestMeasure, r1, sleepGoalOf, weekStart } from '../lib/calc'
import { guessMeal } from '../lib/nlp'
import { jumpTo } from '../lib/jump'
import { Chart, Sparkline } from '../ui/charts'
import { MC } from '../lib/theme'
import { iconOfWorkout, WorkoutDot } from '../ui/workout-icons'
import StartWorkoutSheet from './StartWorkout'
import { Btn, Card, cx, NumField, Ring, SectionTitle, Sheet, Tile } from '../ui/kit'
import { Rings } from '../ui/extras'
import WaterCard from '../ui/WaterCard'
import AddFood from './AddFood'
import Recipes from './Recipes'
import Shopping from './Shopping'
import { shoppingList } from '../lib/recipes'
import ActiveWorkout from './ActiveWorkout'
import { WeightSheet } from './Body'
import WorkoutDetail from './WorkoutDetail'

export default function Today() {
  const nav = useNav()
  // solo i dati usati qui: le altre modifiche non ridisegnano la Home
  const s = useStore(useShallow((x) => ({ log: x.log, targets: x.targets, steps: x.steps, workouts: x.workouts, active: x.active, settings: x.settings, profile: x.profile, sleep: x.sleep, body: x.body, kitchen: x.kitchen, routines: x.routines, setSteps: x.setSteps })))
  const today = dayKey()
  const tot = dayTotals(s.log, today)
  const t = s.targets
  // gli allenamenti del giorno allargano le calorie disponibili
  const burned = burnedOn(s.workouts, today, currentWeight(s.body, s.profile))
  const budget = t.kcal + burned
  const left = Math.round(budget - tot.kcal)
  const [wOpen, setWOpen] = useState(false)
  const [chooser, setChooser] = useState(false)
  const [manual, setManual] = useState(false)
  const [mv, setMv] = useState<number | null>(null)

  // anello Attività: passi se ci sono (telefono, Health Connect o a mano), altrimenti minuti di allenamento
  const steps = s.steps[today]
  const trainMin = Math.round(
    (s.workouts.filter((w) => dayKey(w.start) === today).reduce((a, w) => a + ((w.end ?? w.start) - w.start), 0) + (s.active && dayKey(s.active.start) === today ? activeMs(s.active) : 0)) / 60000,
  )
  const stepGoal = s.settings.stepGoal
  const act = steps != null ? { v: steps, max: stepGoal, label: `${fmtN(steps)} passi`, sub: `di ${fmtN(stepGoal)}` } : { v: trainMin, max: 30, label: `${trainMin} min`, sub: 'di 30 min' }
  const sleepGoal = sleepGoalOf(s.profile)
  const slept = s.sleep[today]

  const weights = s.body.filter((b) => b.weight).slice(-20)
  const w = currentWeight(s.body, s.profile)
  const w30 = s.body.find((b) => b.weight && b.date >= addDays(today, -30))?.weight
  const delta = w30 ? r1(w - w30) : null
  const bf = currentBF(s.body)
  const waist = latestMeasure(s.body, 'vita')

  const week = useMemo(() => {
    const ws = weekStart(today)
    return Array.from({ length: 7 }, (_, i) => {
      const k = addDays(ws, i)
      return { k, done: s.workouts.some((w) => dayKey(w.start) === k) }
    })
  }, [s.workouts, today])

  const kcal7 = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const k = addDays(today, i - 6)
        const v = Math.round(dayTotals(s.log, k).kcal)
        return { label: dow(k).slice(0, 1).toUpperCase(), value: v, tip: `${fmtN(v)} kcal · ${fmtShort(k)}` }
      }),
    [s.log, today],
  )

  const last = s.workouts[s.workouts.length - 1]
  const toBuy = shoppingList(s.kitchen).filter((i) => !s.kitchen.checked.includes(i.id)).length
  const hello = new Date().getHours() < 13 ? 'Buongiorno' : new Date().getHours() < 18 ? 'Buon pomeriggio' : 'Buonasera'

  const quick = [
    { icon: Utensils, color: '#ffa53d', label: 'Pasto', on: () => nav.push(<AddFood meal={guessMeal()} date={today} />) },
    {
      icon: Dumbbell,
      color: '#ff6b5a',
      label: s.active ? 'Riprendi' : 'Allenamento',
      on: () => (s.active ? nav.push(<ActiveWorkout />) : setChooser(true)),
    },
    { icon: Scale, color: '#4f8cff', label: 'Peso', on: () => setWOpen(true) },
    { icon: BicepsFlexed, color: '#8f5cf7', label: 'Corpo', on: () => nav.setTab('corpo') },
  ]

  const layout = useSections('oggi', [
    {
      id: 'anelli',
      label: 'Anelli della giornata',
      node: (
        <>
            {/* attività · alimentazione · sonno */}
            <div data-tour="anelli">
            <Card className="mt-3">
              <div className="flex items-center gap-4">
                <Rings
                  size={128}
                  stroke={11}
                  rings={[
                    { value: act.v, max: act.max, color: '#2fd27a' },
                    { value: tot.kcal, max: budget, color: '#ffa53d' },
                    { value: slept ?? 0, max: sleepGoal, color: '#8f7bff' },
                  ]}
                />
                <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                  {[
                    { icon: Footprints, color: '#2fd27a', name: 'Attività', val: act.label, sub: act.sub, on: () => { setMv(steps ?? null); setManual(true) } },
                    { icon: Utensils, color: '#ffa53d', name: 'Alimentazione', val: `${fmtN(tot.kcal)} kcal`, sub: `di ${fmtN(budget)}`, on: () => nav.setTab('cibo') },
                    { icon: Moon, color: '#8f7bff', name: 'Sonno', val: slept ? `${fmtN(slept, 1)} h` : '–', sub: `di ${fmtN(sleepGoal, 1)} h`, on: () => { jumpTo('sonno'); nav.setTab('corpo') } },
                  ].map((r) => (
                    <button key={r.name} onClick={r.on} className="press flex items-center gap-2.5 text-left">
                      <r.icon size={16} strokeWidth={2.3} style={{ color: r.color }} className="shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[12px] text-mute">{r.name}</div>
                        <div className="num truncate text-[14.5px] leading-tight font-semibold">
                          {r.val} <span className="text-[11.5px] font-medium text-dim">{r.sub}</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </Card>
            </div>
        </>
      ),
    },
    {
      id: 'calorie',
      label: 'Calorie rimanenti',
      node: (
        <>
            {/* HERO calorie */}
            <button onClick={() => nav.setTab('cibo')} className="energy-card press mt-5 flex w-full items-center justify-between gap-3 px-1 text-left">
              <div className="min-w-0">
              <div className="num text-[56px] leading-none font-bold tracking-tighter">
                {fmtN(Math.abs(left))}
                <span className="ml-2 text-[18px] font-semibold tracking-normal text-mute">kcal</span>
              </div>
              <div className={cx('mt-2 text-[14px] font-medium', left >= 0 ? 'text-up' : 'text-down')}>
                {left >= 0 ? 'rimanenti' : 'oltre l’obiettivo'} <span className="text-mute">· {fmtN(tot.kcal)} / {fmtN(budget)}</span>
              </div>
              {burned > 0 && (
                <div className="num mt-0.5 text-[12.5px] text-mute">
                  Obiettivo {fmtN(t.kcal)} + {fmtN(burned)} di allenamento
                </div>
              )}
              </div>
              {/* la stessa ruota del widget, in piccolo e senza numeri */}
              <div className="mr-2 shrink-0" aria-hidden>
                <Ring value={tot.kcal} max={budget} size={76} stroke={8} color={left >= 0 ? (isIOS ? 'var(--color-warn)' : 'var(--color-accent)') : 'var(--color-down)'} />
              </div>
            </button>
        </>
      ),
    },
    {
      id: 'macro',
      label: 'Macronutrienti',
      node: (
        <>
            {/* macro rings */}
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                { l: 'Carboidrati', v: tot.c, max: t.c, c: MC.c },
                { l: 'Proteine', v: tot.p, max: t.p, c: MC.p },
                { l: 'Grassi', v: tot.f, max: t.f, c: MC.f },
              ].map((m) => (
                <div key={m.l} className="flex flex-col items-center rounded-3xl bg-s2 py-4">
                  <Ring value={m.v} max={m.max} size={58} stroke={5} color={m.c}>
                    <span className="num text-[14px] font-semibold">{Math.round(m.v)}</span>
                  </Ring>
                  <div className="mt-2 text-[12px] font-medium">{m.l}</div>
                  <div className="num text-[11px] text-mute">di {m.max} g</div>
                </div>
              ))}
            </div>
        </>
      ),
    },
    {
      id: 'rapide',
      label: 'Azioni rapide',
      node: (
        <>
            {/* azioni rapide */}
            <div data-tour="rapide" className="mt-5 grid grid-cols-4 gap-2">
              {quick.map((q) => (
                <button key={q.label} onClick={q.on} className="press flex flex-col items-center gap-2 rounded-3xl bg-s2 py-3.5">
                  <Tile icon={q.icon} color={q.color} size={34} />
                  <span className="text-[12px] font-medium">{q.label}</span>
                </button>
              ))}
            </div>
        </>
      ),
    },
    {
      id: 'acqua',
      label: 'Acqua',
      node: (
        <>
            {/* acqua */}
            <SectionTitle>Acqua</SectionTitle>
            <WaterCard date={today} />
        </>
      ),
    },
    {
      id: 'corpo',
      label: 'Corpo',
      node: (
        <>
            {/* corpo */}
            <Card className="mt-3" onClick={() => nav.setTab('corpo')}>
              <div className="flex items-center gap-3">
                <Tile icon={BicepsFlexed} color="#8f5cf7" size={30} />
                <span className="flex-1 text-[15px] font-semibold">Corpo</span>
                <ChevronRight size={18} className="text-dim" />
              </div>
              <div className="mt-3 flex items-end justify-between">
                <div>
                  <div className="num text-[34px] leading-none font-bold tracking-tight">
                    {fmtN(w, 1)}
                    <span className="ml-1 text-[15px] font-medium text-mute">kg</span>
                  </div>
                  {delta != null && (
                    <div className={cx('num mt-1.5 text-[13px] font-medium', delta <= 0 === (s.profile.goal !== 'bulk') ? 'text-up' : 'text-down')}>
                      {delta > 0 ? '▲' : '▼'} {fmtN(Math.abs(delta), 1)} kg <span className="text-mute">· 30 giorni</span>
                    </div>
                  )}
                </div>
                <Sparkline values={weights.map((b) => b.weight!)} w={120} h={44} />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3">
                {[
                  { l: 'Grasso', v: bf ? `${fmtN(bf, 1)}%` : '–' },
                  { l: 'BMI', v: fmtN(bmi(w, s.profile.height), 1) },
                  { l: 'Vita', v: waist ? `${fmtN(waist, 0)} cm` : '–' },
                ].map((x) => (
                  <div key={x.l}>
                    <div className="text-[12px] text-mute">{x.l}</div>
                    <div className="num text-[16px] font-semibold">{x.v}</div>
                  </div>
                ))}
              </div>
            </Card>
        </>
      ),
    },
    {
      id: 'settimana',
      label: 'Settimana',
      node: (
        <>
            {/* settimana allenamento */}
            <SectionTitle action="Vedi" onAction={() => nav.setTab('allena')}>
              Settimana
            </SectionTitle>
            <Card>
              <div className="flex justify-between">
                {week.map((d) => (
                  <div key={d.k} className="flex flex-col items-center gap-2">
                    <span className={cx('text-[11px] font-medium uppercase', d.k === today ? 'text-white' : 'text-dim')}>{dow(d.k).slice(0, 1)}</span>
                    <span
                      className={cx(
                        'flex h-9 w-9 items-center justify-center rounded-full text-[15px]',
                        d.done ? 'bg-accent text-on-accent' : d.k === today ? 'border border-white/40' : 'bg-s3',
                      )}
                    >
                      {d.done ? <Flame size={16} strokeWidth={2.6} /> : ''}
                    </span>
                  </div>
                ))}
              </div>
              {last && (
                <button
                  onClick={() => nav.push(<WorkoutDetail id={last.id} />)}
                  className="press mt-4 flex w-full items-center justify-between border-t border-line pt-3 text-left"
                >
                  <WorkoutDot id={iconOfWorkout(last, s.routines)} size={38} />
                  <div className="ml-3 flex-1">
                    <div className="text-[13px] text-mute">Ultimo · {fmtShort(dayKey(last.start))}</div>
                    <div className="text-[15px] font-semibold">{last.name}</div>
                  </div>
                  <div className="num text-right text-[13px] text-mute">
                    {last.activity ? (last.activity.km ? fmtKm(last.activity.km) : `${fmtN(last.kcal ?? last.activity.kcal)} kcal`) : workText(last)}
                    <br />
                    {fmtMin((last.end ?? last.start) - last.start)}
                  </div>
                </button>
              )}
            </Card>
        </>
      ),
    },
    {
      id: 'calorie7',
      label: 'Calorie · 7 giorni',
      node: (
        <>
            {/* calorie 7gg */}
            <SectionTitle>Calorie · 7 giorni</SectionTitle>
            <Card>
              <Chart id="today-kcal" data={kcal7} goal={t.kcal} highlight={6} height={140} />
            </Card>
        </>
      ),
    },
    {
      id: 'aggiungi',
      label: 'Aggiungi cibo',
      node: (
        <>
            <button
              onClick={() => nav.push(<AddFood meal={guessMeal()} date={today} />)}
              className="press mt-6 flex w-full items-center justify-center gap-2 rounded-full border border-line py-3.5 text-[14px] font-semibold"
            >
              <Plus size={18} /> Aggiungi cosa hai mangiato
            </button>
        </>
      ),
    },
    {
      id: 'accesso',
      label: 'Accesso rapido',
      node: (
        <>
            <SectionTitle>Accesso rapido</SectionTitle>
            <div className="mb-6 grid grid-cols-2 gap-3">
              <Card onClick={() => nav.push(<Recipes />)}>
                <Tile icon={ChefHat} color="#ff9f2f" size={40} />
                <div className="mt-3 text-[15px] font-semibold">Ricette</div>
                <div className="text-[12.5px] text-mute">Per te e dalla dispensa</div>
              </Card>
              <Card onClick={() => nav.push(<Shopping />)}>
                <Tile icon={ShoppingCart} color="#2fd27a" size={40} />
                <div className="mt-3 text-[15px] font-semibold">Lista della spesa</div>
                <div className="num text-[12.5px] text-mute">{toBuy === 0 ? 'Nessuna voce' : toBuy === 1 ? '1 voce' : `${toBuy} voci`}</div>
              </Card>
            </div>
        </>
      ),
    },
  ])

  return (
    <div className="px-5">
      <div className="stagger">
      <div className="pt-safe">
        <div className="flex items-center gap-3 pt-4">
          <div className="min-w-0 flex-1">
            {isIOS ? <>
              <div className="today-date">{new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
              <h1 className="today-heading">Oggi</h1>
            </> : <div className="text-[22px] leading-tight font-bold tracking-tight">{APP_NAME} App</div>}
            <div className="truncate text-[14px] font-medium text-mute">
              {hello}
              {s.profile.name ? <span className="text-white">, {s.profile.name}</span> : ''}
            </div>
          </div>
          {layout.button}
          <button data-tour="profilo" aria-label="Profilo" onClick={() => nav.setTab('profilo')} className="press shrink-0 rounded-full">
            {s.profile.photo || s.profile.name ? (
              <Avatar p={s.profile} size={42} />
            ) : (
              <span className="flex h-[42px] w-[42px] items-center justify-center rounded-full bg-s2">
                <User size={20} strokeWidth={2.2} />
              </span>
            )}
          </button>
        </div>
      </div>

      {layout.sections}
      </div>

      {layout.sheet}
      <WeightSheet open={wOpen} onClose={() => setWOpen(false)} />
      <StartWorkoutSheet open={chooser} onClose={() => setChooser(false)} />
      <Sheet open={manual} onClose={() => setManual(false)} title="Passi di oggi">
        <NumField autoFocus optional int value={mv} onChange={setMv} placeholder="0" suffix="passi" className="!h-16 [&_input]:!text-[28px]" />
        <div className="mt-1 text-[12.5px] text-mute">Con Health Connect collegato nelle impostazioni, il dato si aggiorna automaticamente.</div>
        <Btn
          className="mt-4 w-full"
          onClick={() => {
            s.setSteps(today, mv)
            setManual(false)
          }}
        >
          Salva
        </Btn>
      </Sheet>
    </div>
  )
}
