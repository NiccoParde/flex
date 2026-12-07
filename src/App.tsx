import { BicepsFlexed, Dumbbell, House, User, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavProvider, useNav, type Tab } from './nav'
import { useStore } from './store'
import { bootData } from './db/boot'
import PRToast from './ui/PRToast'
import { activeMs, dayKey, dayTotals, fmtDur, weekStart } from './lib/calc'
import { setBarColor, setHaptics, tap } from './lib/native'
import { applyTheme, BG_TONES } from './lib/theme'
import { setWeekStartDay } from './lib/calc'
import { App as CapApp } from '@capacitor/app'
import { clearWorkout, notifStatus, notifyMedal, onNotifReady, requestNotif, showWorkout, syncReminders } from './lib/notify'
import { isInCall, isNative, setWidgetData } from './lib/flex'
import { computeMedals } from './lib/medals'
import { healthAvailable, syncHealth } from './lib/health'
import { unlockAudio } from './lib/sound'
import { enableSteps, syncSteps } from './lib/steps'
import Splash from './ui/Splash'
import { cx } from './ui/kit'
import { Aurora } from './ui/extras'
import { MedalToast } from './screens/Medals'
import Today from './screens/Today'
import Train from './screens/Train'
import Nutrition from './screens/Nutrition'
import Body from './screens/Body'
import Profile from './screens/Profile'
import Onboarding from './screens/Onboarding'
import ActiveWorkout from './screens/ActiveWorkout'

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
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[480px] border-t border-line/60 bg-black/90 backdrop-blur-xl">
      <div className="flex h-[60px] items-stretch">
        {TABS.map((t) => {
          const on = nav.tab === t.id
          return (
            <button
              key={t.id}
              onClick={() => {
                tap()
                nav.setTab(t.id)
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
      className="anim-pop press fixed inset-x-3 z-30 mx-auto flex max-w-[456px] items-center gap-3 rounded-2xl bg-accent px-4 py-3 text-on-accent shadow-2xl"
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
    <div className="relative mx-auto h-full max-w-[480px] overflow-hidden bg-black">
      <Aurora />
      <main key={nav.tab} className="anim-fade no-scrollbar relative h-full overflow-y-auto pb-[110px]">
        <Cur />
      </main>
      <ActiveBar />
      <TabBar />
    </div>
  )
}

/** tema, notifiche e impostazioni globali: si aggiornano quando cambiano le impostazioni */
function useGlobalSettings() {
  const accent = useStore((s) => s.settings.accent)
  const bg = useStore((s) => s.settings.bg)
  const macro = useStore((s) => s.settings.macro)
  const text = useStore((s) => s.settings.text)
  const haptics = useStore((s) => s.settings.haptics)
  const weekStart = useStore((s) => s.settings.weekStart)
  const notif = useStore((s) => s.settings.notif)
  const active = useStore((s) => s.active)
  const hydrated = useStore((s) => s.hydrated)
  const onboarded = useStore((s) => s.onboarded)
  // cambia quando Android concede il permesso o si torna nell'app: promemoria e notifica fissa si ripianificano
  const [permTick, setPermTick] = useState(0)

  useEffect(() => unlockAudio(), [])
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
  // permessi Android chiesti all'avvio (dopo la presentazione): notifiche al massimo due volte, passi una
  useEffect(() => {
    if (!isNative || !hydrated || !onboarded) return
    const t = setTimeout(async () => {
      const asked = Number(localStorage.getItem('flex-notif-asked') ?? 0)
      if (asked < 2 && (await notifStatus()) === 'prompt') {
        localStorage.setItem('flex-notif-asked', String(asked + 1))
        await requestNotif()
      }
      const st = await syncSteps()
      if (st.available && st.permission === 'prompt' && !localStorage.getItem('flex-steps-asked')) {
        localStorage.setItem('flex-steps-asked', '1')
        await enableSteps()
      }
    }, 1500)
    return () => clearTimeout(t)
  }, [hydrated, onboarded])
  // passi: si rileggono quando si torna nell'app
  useEffect(() => {
    if (isNative && hydrated && permTick) void syncSteps()
  }, [hydrated, permTick])
  useEffect(() => {
    applyTheme({ accent, bg, macro, text })
    const tone = BG_TONES[bg] ?? BG_TONES.nero
    setBarColor(tone.bg, tone.light)
  }, [accent, bg, macro, text])
  useEffect(() => setHaptics(haptics), [haptics])
  useEffect(() => setWeekStartDay(weekStart), [weekStart])

  // promemoria ricorrenti
  const key = JSON.stringify([notif.meals, notif.mealTimes, notif.water, notif.waterEvery, notif.weigh, notif.weighDay, notif.weighTime, notif.train, notif.trainDays, notif.trainTime])
  useEffect(() => {
    if (!hydrated) return
    const t = setTimeout(() => void syncReminders(notif), 500)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, hydrated, permTick])

  // notifica fissa durante l'allenamento
  const doneSets = active ? active.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0) : 0
  useEffect(() => {
    if (active && notif.workout) void showWorkout(active.name, active.start, doneSets, active.exercises.length, !!active.pausedAt)
    else void clearWorkout()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id, active?.name, active?.exercises.length, doneSets, notif.workout, !!active?.pausedAt, permTick])
}

/** pausa automatica durante una telefonata (solo Android): riparte da sola a fine chiamata */
function useCallPause() {
  const running = useStore((s) => !!s.active)
  const auto = useStore((s) => s.settings.autoPause)
  useEffect(() => {
    if (!isNative || !running || !auto) return
    let stop = false
    const t = setInterval(async () => {
      const inCall = await isInCall()
      const st = useStore.getState()
      const a = st.active
      if (stop || !a) return
      if (inCall && !a.pausedAt) st.pauseActive(true)
      else if (!inCall && a.pausedAt && a.autoPaused) st.resumeActive()
    }, 2000)
    return () => {
      stop = true
      clearInterval(t)
    }
  }, [running, auto])
}

/** dati del widget della Home */
function useWidgetSync() {
  const hydrated = useStore((s) => s.hydrated)
  const log = useStore((s) => s.log)
  const water = useStore((s) => s.water)
  const workouts = useStore((s) => s.workouts)
  const targets = useStore((s) => s.targets)
  const notif = useStore((s) => s.settings.notif)
  useEffect(() => {
    if (!isNative || !hydrated) return
    const t = setTimeout(() => {
      const today = dayKey()
      const tot = dayTotals(log, today)
      const ws = weekStart(today)
      void setWidgetData({
        date: today,
        kcalLeft: Math.round(targets.kcal - tot.kcal),
        kcalPct: targets.kcal > 0 ? Math.round((tot.kcal / targets.kcal) * 100) : 0,
        workouts: workouts.filter((w) => dayKey(w.start) >= ws).length,
        workoutGoal: notif.train ? notif.trainDays.length : 0,
        waterMl: water[today] ?? 0,
        protein: Math.round(tot.p),
      })
    }, 1000)
    return () => clearTimeout(t)
  }, [hydrated, log, water, workouts, targets, notif.train, notif.trainDays.length])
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
  useEffect(() => {
    if (!hydrated) return
    const t = setTimeout(() => {
      const st = useStore.getState()
      const medals = computeMedals({ workouts: st.workouts, log: st.log, water: st.water, body: st.body, targets: st.targets, steps: st.steps, stepGoal: st.settings.stepGoal })
      const got = medals.filter((m) => m.unlocked).map((m) => m.id)
      if (st.medalsSeen == null) return st.setMedals(got, [])
      // nuovi livelli aggiunti da un aggiornamento: chi li ha già raggiunti non riceve una raffica di avvisi
      if (localStorage.getItem('flex-obiettivi-v') !== '3') {
        localStorage.setItem('flex-obiettivi-v', '3')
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
  }, [hydrated, workouts, log, water, body, targets, steps])
}

/** con Health Connect collegato aggiorna passi e sonno all'apertura (al massimo ogni 2 ore) */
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
        localStorage.setItem('flex-hc-last', String(Date.now()))
        useStore.getState().appendData({ body: r.body, steps: r.stepsByDay, sleep: r.sleepByDay })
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
  useGlobalSettings()
  useCallPause()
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
    const t = setTimeout(() => setGone(true), 550)
    return () => clearTimeout(t)
  }, [ready])

  return (
    <>
      {ready && (
        <div className="anim-fade h-full" style={{ animationDuration: '550ms' }}>
          <NavProvider>
            {(stack) => (
              <>
                <PRToast />
                <MedalToast />
                {onboarded ? <Shell /> : <Onboarding />}
                {stack.map((s, i) => (
                  <div
                    key={s.id}
                    className="anim-slide no-scrollbar fixed inset-0 z-40 mx-auto max-w-[480px] overflow-y-auto bg-black"
                    style={{ zIndex: 40 + i }}
                  >
                    {s.el}
                  </div>
                ))}
              </>
            )}
          </NavProvider>
        </div>
      )}
      {!gone && <Splash error={err} leaving={ready} />}
    </>
  )
}
