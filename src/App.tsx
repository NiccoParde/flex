import { BicepsFlexed, Dumbbell, GraduationCap, House, User, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavProvider, useNav, type Tab } from './nav'
import { currentWeight, useStore } from './store'
import { burnedOn } from './lib/sports'
import { bootData } from './db/boot'
import PRToast from './ui/PRToast'
import { activeMs, dayKey, dayTotals, fmtDur, weekStart } from './lib/calc'
import { setBarColor, setHaptics, tap } from './lib/native'
import { applyTheme, BG_TONES, toneOf } from './lib/theme'
import { useSystemDark, watchSystemTheme } from './lib/systemTheme'
import { setWeekStartDay } from './lib/calc'
import { App as CapApp } from '@capacitor/app'
import { notifStatus, notifyMedal, onNotifReady, onSummaryTap, requestNotif, syncReminders } from './lib/notify'
import { useRest, useRestAlerts } from './lib/restTimer'
import { isIOS, updateLiveActivity, isNative, setWidgetData } from './lib/flex'
import { computeMedals } from './lib/medals'
import { healthAvailable, syncHealth } from './lib/health'
import { syncWorkouts, useWorkoutSync } from './lib/workoutSync'
import { playSound, unlockAudio } from './lib/sound'
import { syncSteps } from './lib/steps'
import { cleanExports } from './lib/files'
import Splash from './ui/Splash'
import { Btn, cx, Sheet } from './ui/kit'
import { ConfirmHost } from './ui/confirm'
import { Aurora } from './ui/extras'
import { TastesSheet } from './ui/Tastes'
import { MedalToast } from './screens/Medals'
import Today from './screens/Today'
import Train from './screens/Train'
import Nutrition from './screens/Nutrition'
import Body from './screens/Body'
import Profile from './screens/Profile'
import Onboarding from './screens/Onboarding'
import ActiveWorkout from './screens/ActiveWorkout'
import AddFood from './screens/AddFood'
import StartWorkoutSheet from './screens/StartWorkout'
import { WeightSheet } from './screens/Body'
import LockScreen from './ui/LockScreen'
import Tour, { startTour, useTour } from './ui/Tour'
import Summaries from './screens/Summaries'
import { guessMeal } from './lib/nlp'

const TABS: { id: Tab; icon: LucideIcon; label: string }[] = [
  { id: 'oggi', icon: House, label: 'Oggi' },
  { id: 'allena', icon: Dumbbell, label: 'Allena' },
  { id: 'cibo', icon: UtensilsCrossed, label: 'Cibo' },
  { id: 'corpo', icon: BicepsFlexed, label: 'Corpo' },
  { id: 'profilo', icon: User, label: 'Profilo' },
]

function TabBar() {
  const nav = useNav()
  return (
    <nav aria-label="Navigazione principale" className="flex-tabs pb-safe fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[480px]">
      {/* nessuno stacco netto: la barra sfuma nel contenuto */}
      <div aria-hidden className="tabbar-fade pointer-events-none absolute inset-x-0 -top-9 bottom-0" />
      <div className="relative flex h-[60px] items-stretch">
        {TABS.map((t) => {
          const on = nav.tab === t.id
          return (
            <button
              key={t.id}
              aria-current={on ? "page" : undefined}
              data-tour={`tab-${t.id}`}
              onClick={() => {
                tap()
                if (isIOS && on) {
                  document.querySelector('[data-shell] main')?.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
                } else nav.setTab(t.id)
              }}
              className="flex flex-1 flex-col items-center justify-center gap-1"
            >
              <t.icon key={on ? 'on' : 'off'} size={22} strokeWidth={on ? 2.4 : 1.8} className={cx(on ? 'text-white' : 'text-dim', on && 'tab-on')} />
              <span className={cx('text-[10.5px] font-medium', on ? 'text-white' : 'text-dim')}>{t.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}

function ActiveBar() {
  const active = useStore((s) => s.active)
  const nav = useNav()
  const [, tick] = useState(0)
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => tick((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [active])
  if (!active || nav.depth > 0) return null
  return (
    <button
      onClick={() => nav.push(<ActiveWorkout />)}
      data-float
      className="anim-pop press fixed inset-x-3 z-[31] mx-auto flex max-w-[456px] items-center gap-3 rounded-2xl bg-accent px-4 py-3 text-on-accent shadow-2xl"
      style={{ bottom: 'calc(68px + var(--sab))' }}
    >
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-up opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-up" />
      </span>
      <span className="flex-1 truncate text-left text-[14px] font-semibold">{active.name}</span>
      <span className={cx('num text-[14px] font-semibold', !!active.pausedAt && 'pause-pulse')}>{active.pausedAt ? 'In pausa · ' : ''}{fmtDur(activeMs(active))}</span>
    </button>
  )
}

function Shell() {
  const nav = useNav()
  const screens = { oggi: Today, allena: Train, cibo: Nutrition, corpo: Body, profilo: Profile }
  const Cur = screens[nav.tab]
  return (
    <div data-shell inert={nav.depth > 0} data-covered={nav.depth > 0 || undefined} className="relative mx-auto h-full max-w-[480px] overflow-hidden bg-black">
      <Aurora />
      <main key={nav.tab} className="anim-fade no-scrollbar relative h-full overflow-y-auto pb-[110px]">
        <Cur />
      </main>
      <ActiveBar />
      <TabBar />
      <FirstTastes />
      <TourOffer />
      <DeepLinks />
      <Tour />
    </div>
  )
}

/** dopo i gusti, una sola volta, la proposta del tutorial guidato */
function TourOffer() {
  const nav = useNav()
  const ask = useStore((s) => s.hydrated && s.tastes !== null && !s.tourSeen)
  const setTourSeen = useStore((s) => s.setTourSeen)
  const running = useTour((s) => s.step != null)
  return (
    <Sheet open={ask && !running && nav.depth === 0} onClose={setTourSeen}>
      <div className="py-2 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-s2">
          <GraduationCap size={28} />
        </span>
        <div className="mt-3 text-[20px] font-bold">Tutorial guidato</div>
        <div className="mt-1 text-[14px] text-mute">Due minuti per conoscere le funzioni di Flex, direttamente sulle schermate.</div>
        <Btn
          className="mt-5 w-full"
          onClick={() => {
            setTourSeen()
            startTour()
          }}
        >
          Avvia il tutorial
        </Btn>
        <Btn variant="dark" className="mt-2 w-full" onClick={setTourSeen}>
          Non ora
        </Btn>
      </div>
    </Sheet>
  )
}

/** scorciatoie dell'icona e widget: app.forma.fitness://open/meal | workout | weight */
function DeepLinks() {
  const nav = useNav()
  const hydrated = useStore((s) => s.hydrated)
  const [sheet, setSheet] = useState<'workout' | 'weight' | null>(null)
  const go = useRef<(url: string) => void>(() => {})
  go.current = (url) => {
    const action = /^app\.forma\.fitness:\/\/open\/(meal|workout|weight|oggi|cibo|corpo)\/?(?:[?#].*)?$/.exec(url)?.[1]
    if (!action) return
    nav.popAll()
    setSheet(null)
    if (action === 'oggi' || action === 'cibo' || action === 'corpo') {
      nav.setTab(action)
    } else if (action === 'meal') {
      nav.setTab('cibo')
      nav.push(<AddFood meal={guessMeal()} date={dayKey()} />)
    } else if (action === 'workout') {
      nav.setTab('allena')
      if (useStore.getState().active) nav.push(<ActiveWorkout />)
      else setSheet('workout')
    } else {
      nav.setTab('corpo')
      setSheet('weight')
    }
  }
  const openSummary = useRef<(kind: number) => void>(() => {})
  openSummary.current = (kind) => {
    nav.popAll()
    // se la settimana o il mese sono appena iniziati, interessa quello concluso
    nav.push(<Summaries start={kind === 1 ? 'month' : kind === 2 ? 'year' : 'week'} previous={kind === 1 || (kind === 0 && dayKey() === weekStart(dayKey()))} />)
  }
  useEffect(() => (hydrated ? onSummaryTap((k) => openSummary.current(k)) : undefined), [hydrated])
  useEffect(() => {
    if (!isNative || !hydrated) return
    // avvio da scorciatoia: una volta sola per apertura dell'app
    if (!launched) {
      launched = true
      void CapApp.getLaunchUrl().then((r) => r?.url && go.current(r.url))
    }
    const sub = CapApp.addListener('appUrlOpen', (e) => go.current(e.url))
    return () => {
      void sub.then((x) => x.remove())
    }
  }, [hydrated])
  return (
    <>
      <StartWorkoutSheet open={sheet === 'workout'} onClose={() => setSheet(null)} />
      <WeightSheet open={sheet === 'weight'} onClose={() => setSheet(null)} />
    </>
  )
}
let launched = false

/** chi aggiorna da una versione precedente riceve una volta sola la domanda sui gusti */
function FirstTastes() {
  const ask = useStore((s) => s.hydrated && s.tastes === null)
  const [closed, setClosed] = useState(false)
  return <TastesSheet first open={ask && !closed} onClose={() => setClosed(true)} />
}

/** tema, notifiche e impostazioni globali: si aggiornano quando cambiano le impostazioni */
function useGlobalSettings(locked: boolean) {
  const accent = useStore((s) => s.settings.accent)
  const chosen = useStore((s) => s.settings.bg)
  const autoTone = useStore((s) => s.settings.autoTone)
  const systemDark = useSystemDark((s) => s.dark)
  const bg = toneOf({ bg: chosen, autoTone }, systemDark)
  const macro = useStore((s) => s.settings.macro)
  const text = useStore((s) => s.settings.text)
  const haptics = useStore((s) => s.settings.haptics)
  const weekStart = useStore((s) => s.settings.weekStart)
  const notif = useStore((s) => s.settings.notif)
  const active = useStore((s) => s.active)
  const hydrated = useStore((s) => s.hydrated)
  const onboarded = useStore((s) => s.onboarded)
  const [permTick, setPermTick] = useState(0)
  const garmin = useStore(s => s.settings.health && s.settings.garminAuto)

  useEffect(() => unlockAudio(), [])
  useEffect(() => watchSystemTheme(), [])
  useEffect(() => {
    onNotifReady(() => setPermTick((x) => x + 1))
    if (!isNative) return
    const sub = CapApp.addListener('appStateChange', (st) => {
      if (st.isActive) setPermTick((x) => x + 1)
    })
    return () => {
      void sub.then((x) => x.remove())
    }
  }, [])
  useEffect(() => {
    if (!isNative || !hydrated || !onboarded || locked) return
    const t = setTimeout(async () => {
      const asked = Number(localStorage.getItem('flex-notif-asked') ?? 0)
      if (asked < 2 && (await notifStatus()) === 'prompt') {
        localStorage.setItem('flex-notif-asked', String(asked + 1))
        await requestNotif()
      }
    }, 1500)
    return () => clearTimeout(t)
  }, [hydrated, onboarded, locked])
  // le copie dei file condivisi non si accumulano sul telefono
  useEffect(() => void cleanExports(), [])
  // passi: si rileggono quando si torna nell'app
  useEffect(() => {
    if (isNative && hydrated) void syncSteps()
  }, [hydrated, permTick])
  // Connect può aver appena scritto una sessione in Salute, anche se i passi sono già aggiornati.
  useEffect(() => {
    if (!isIOS || !hydrated || !onboarded || locked || !garmin || useWorkoutSync.getState().busy) return
    // Il selettore file e il foglio dei permessi possono riattivare l'app.
    // Mantieni visibile l'esito se nel frattempo è partita un'importazione manuale.
    const before = useWorkoutSync.getState()
    const timer = setTimeout(() => {
      if (before === useWorkoutSync.getState()) void syncWorkouts('auto')
    }, 800)
    return () => clearTimeout(timer)
  }, [hydrated, onboarded, locked, garmin, permTick])
  useEffect(() => {
    applyTheme({ accent, bg, macro, text })
    const tone = BG_TONES[bg] ?? BG_TONES.nero
    setBarColor(tone.bg, tone.light)
  }, [accent, bg, macro, text])
  useEffect(() => setHaptics(haptics), [haptics])
  useEffect(() => setWeekStartDay(weekStart), [weekStart])

  // promemoria ricorrenti
  const resting = useStore((s) => !!s.profile.mode && s.profile.mode !== 'standard')
  const key = JSON.stringify([notif.meals, notif.mealTimes, notif.water, notif.waterEvery, notif.weigh, notif.weighDay, notif.weighTime, notif.train, notif.trainDays, notif.trainTime, notif.summary, notif.summaryDay, notif.summaryTime, notif.summaryMonth, notif.summaryYear, resting])
  useEffect(() => {
    if (!hydrated) return
    const t = setTimeout(() => void syncReminders(notif, resting), 500)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, hydrated, permTick])

  const privacy = useStore((s) => s.lock.on) && !notif.liveWithLock
  const restEnd = useRest((r) => r.end)
  // attività in tempo reale durante l'allenamento
  const doneSets = active ? active.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0) : 0
  useEffect(() => {
    if (isIOS) {
      if (hydrated) updateLiveActivity(active && notif.workout && !privacy ? {
        session: active.id,
        start: active.start + (active.pausedMs ?? 0),
        pausedAt: active.pausedAt ?? undefined,
        restEnd: !active.pausedAt && restEnd && restEnd > Date.now() ? restEnd : undefined,
        sets: doneSets,
      } : {})
      return
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id, active?.name, active?.exercises.length, doneSets, restEnd, notif.workout, active?.pausedAt, active?.pausedMs, active?.start, privacy, hydrated, permTick])
}


/** dati dei widget della Home */
function useWidgetSync() {
  const hydrated = useStore((s) => s.hydrated)
  const log = useStore((s) => s.log)
  const water = useStore((s) => s.water)
  const steps = useStore((s) => s.steps)
  const workouts = useStore((s) => s.workouts)
  const targets = useStore((s) => s.targets)
  const notif = useStore((s) => s.settings.notif)
  const macro = useStore((s) => s.settings.macro)
  const stepGoal = useStore((s) => s.settings.stepGoal)
  const locked = useStore((s) => s.lock.on)
  const weight = useStore((s) => currentWeight(s.body, s.profile))
  useEffect(() => {
    if (!isNative || !hydrated) return
    const t = setTimeout(() => {
      const today = dayKey()
      const tot = dayTotals(log, today)
      const budget = targets.kcal + burnedOn(workouts, today, weight)
      const ws = weekStart(today)
      void setWidgetData({
        date: today,
        locked,
        kcalLeft: Math.round(budget - tot.kcal),
        kcalPct: budget > 0 ? Math.round((tot.kcal / budget) * 100) : 0,
        workouts: workouts.filter((w) => dayKey(w.start) >= ws).length,
        workoutGoal: notif.train ? notif.trainDays.length : 0,
        waterMl: water[today] ?? 0,
        protein: Math.round(tot.p),
        proteinGoal: Math.round(targets.p),
        carbs: Math.round(tot.c),
        carbsGoal: Math.round(targets.c),
        fat: Math.round(tot.f),
        fatGoal: Math.round(targets.f),
        steps: steps[today] ?? 0,
        stepGoal,
        colorP: macro.p,
        colorC: macro.c,
        colorF: macro.f,
      })
    }, 0)
    return () => clearTimeout(t)
  }, [hydrated, log, water, steps, workouts, targets, weight, notif.train, notif.trainDays.length, macro, stepGoal, locked])
}

/** obiettivi nuovi: avviso nell'app e notifica; la prima volta (e quando cambia l'elenco) registra solo quelli già raggiunti */
function useMedalWatch() {
  const hydrated = useStore((s) => s.hydrated)
  const workouts = useStore((s) => s.workouts)
  const log = useStore((s) => s.log)
  const water = useStore((s) => s.water)
  const body = useStore((s) => s.body)
  const targets = useStore((s) => s.targets)
  const steps = useStore((s) => s.steps)
  const counters = useStore((s) => s.counters)
  const clips = useStore((s) => s.clips.length)
  useEffect(() => {
    if (!hydrated) return
    const t = setTimeout(() => {
      const st = useStore.getState()
      const medals = computeMedals({ workouts: st.workouts, log: st.log, water: st.water, body: st.body, weight: currentWeight(st.body, st.profile), targets: st.targets, steps: st.steps, stepGoal: st.settings.stepGoal, counters: st.counters, clips: st.clips.length })
      const got = medals.filter((m) => m.unlocked).map((m) => m.id)
      if (st.medalsSeen == null) return st.setMedals(got, [])
      // nuovi livelli aggiunti da un aggiornamento: chi li ha già raggiunti non riceve una raffica di avvisi
      if (localStorage.getItem('flex-obiettivi-v') !== '4') {
        localStorage.setItem('flex-obiettivi-v', '4')
        return st.setMedals([...new Set([...st.medalsSeen, ...got])], [])
      }
      const seen = new Set(st.medalsSeen)
      const fresh = got.filter((id) => !seen.has(id))
      if (!fresh.length) return
      st.setMedals([...st.medalsSeen, ...fresh], fresh)
      if (st.settings.notif.medals) {
        const first = medals.find((m) => m.id === fresh[0])!
        void notifyMedal('Nuovo obiettivo', first.title + (fresh.length > 1 ? ` e altri ${fresh.length - 1}` : ''))
      }
    }, 1200)
    return () => clearTimeout(t)
  }, [hydrated, workouts, log, water, body, targets, steps, counters, clips])
}

/** con Salute collegata aggiorna passi e sonno all'apertura (al massimo ogni 2 ore) */
function useHealthAutoSync() {
  const hydrated = useStore((s) => s.hydrated)
  const on = useStore((s) => s.settings.health)
  useEffect(() => {
    if (!isNative || !hydrated || !on) return
    const last = Number(localStorage.getItem('flex-hc-last') ?? 0)
    if (Date.now() - last < 2 * 3600_000) return
    void healthAvailable().then(async (a) => {
      if (!a.ok) return
      try {
        const r = await syncHealth(7)
        if (!useStore.getState().settings.health) return
        await useStore.getState().appendData({ body: r.body, steps: r.stepsByDay, sleep: r.sleepByDay })
        localStorage.setItem('flex-hc-last', String(Date.now()))
      } catch {
        /* permessi revocati: l'utente può ricollegare dalle impostazioni */
      }
    })
  }, [hydrated, on])
}

export default function App() {
  const onboarded = useStore((s) => s.onboarded)
  const hydrated = useStore((s) => s.hydrated)
  const [err, setErr] = useState<string>()
  const [locked, setLocked] = useState(() => useStore.getState().lock.on)
  useGlobalSettings(locked)
  useRestAlerts()
  useWidgetSync()
  useMedalWatch()
  useHealthAutoSync()
  useEffect(() => {
    bootData().catch((e) => {
      console.error(e)
      setErr('Database locale non disponibile: ' + (e instanceof Error ? e.message : String(e)))
    })
  }, [])

  // il braccio fa almeno una flessione intera, poi il caricamento sfuma sulla Home
  const [shown, setShown] = useState(false)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setShown(true), 1500)
    return () => clearTimeout(t)
  }, [])
  const ready = hydrated && shown
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => {
      setGone(true)
      if (useStore.getState().settings.introSound) playSound('enter')
    }, 550)
    return () => clearTimeout(t)
  }, [ready])

  return (
    <>
      {ready && (
        <div data-app-content inert={locked} className="anim-fade h-full" style={{ animationDuration: '550ms' }}>
          <NavProvider>
            {(stack) => (
              <>
                <PRToast />
                <MedalToast />
                {onboarded ? <Shell /> : <Onboarding />}
                {stack.map((s, i) => (
                  <div
                    key={s.id}
                    inert={i < stack.length - 1}
                    data-covered={i < stack.length - 1 || undefined}
                    className="anim-slide no-scrollbar fixed inset-0 z-40 mx-auto max-w-[480px] overflow-y-auto bg-black"
                    style={{ zIndex: 40 + i }}
                  >
                    {s.el}
                  </div>
                ))}
                <ConfirmHost />
              </>
            )}
          </NavProvider>
        </div>
      )}
      <LockScreen ready={gone} onLockChange={setLocked} />
      {!gone && <Splash error={err} leaving={ready} />}
    </>
  )
}
