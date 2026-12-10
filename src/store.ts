import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { dayKey, suggestTargets, uid } from './lib/calc'
import { detectPRs, type PREvent } from './lib/training'
import * as repo from './db/repo'
import { DEFAULT_SETTINGS, MACRO_DEFAULT, type Settings } from './lib/theme'
import { deleteMedia } from './lib/media'
import { placeFood } from './lib/meals'
import { defaultTarget, kindOf } from './lib/measure'
import { upgradeKitchen, upgradeTastes } from './lib/upgrade'
import type { Preset } from './lib/presets'
import { forgetHealthLedger } from './lib/healthWrite'
import type { BodyEntry, Food, LogEntry, Meal, MealSlot, PlanMode, Profile, Routine, Targets, WExercise, Workout, WSet } from './lib/types'

/** scrittura su SQLite in background: un errore non blocca la UI ma resta visibile in console */
const bg = (p: Promise<unknown>) => void p.catch((e) => console.error('[db]', e))

const DEFAULT_PROFILE: Profile = {
  name: '',
  sex: 'm',
  birthYear: 1998,
  height: 178,
  weight: 75,
  activity: 1.55,
  goal: 'maintain',
  rate: 0.25,
}

export interface State {
  onboarded: boolean
  profile: Profile
  targets: Targets
  autoTargets: boolean
  log: LogEntry[]
  recents: Food[]
  favorites: string[]
  water: Record<string, number>
  /** pasti modificati o aggiunti, per giorno (orari e pasti extra) */
  mealSlots: Record<string, MealSlot[]>
  /** ore di sonno per giorno (a mano o da Health Connect) */
  sleep: Record<string, number>
  /** giorni il cui sonno è stato registrato in automatico */
  sleepAuto: Record<string, true>
  /** notti stimate dal telefono: giorno del risveglio → [addormentato, sveglio] */
  sleepEst: Record<string, [number, number]>
  /** notti cancellate a mano: la stima non le ripropone */
  sleepSkip: Record<string, true>
  applySleepEstimates: (nights: { date: string; hours: number; from: number; to: number }[]) => void
  /** passi per giorno (telefono, Health Connect o a mano) */
  steps: Record<string, number>
  /** ricette: alimenti in casa, scadenze, ricette pianificate e limiti scelti */
  kitchen: Kitchen
  setKitchen: (p: Partial<Kitchen>) => void
  /** gusti dichiarati (null = non ancora chiesti) */
  tastes: Tastes | null
  setTastes: (t: Tastes) => void
  /** foto e video di esecuzione, per esercizio */
  clips: Clip[]
  addClip: (c: Omit<Clip, 'id'>) => void
  removeClip: (id: string) => void
  /** quante volte sono state usate alcune funzioni (obiettivi) */
  counters: Record<string, number>
  bump: (key: string) => void
  /** blocco con PIN o impronta: non entra nei backup */
  lock: Lock
  setLock: (p: Partial<Lock>) => void
  /** obiettivi scritti a mano, messi da parte mentre è attivo un profilo diverso da quello standard */
  manualTargets: Targets | null
  setMode: (m: PlanMode) => void
  setTdee: (kcal: number | undefined, source?: Profile['tdeeSource']) => void
  /** avvisi chiusi: chiave → giorno di chiusura */
  dismissed: Record<string, string>
  dismiss: (key: string) => void
  /** tutorial guidato già proposto */
  tourSeen: boolean
  setTourSeen: () => void
  /** medaglie già viste (null = non ancora inizializzato) */
  medalsSeen: string[] | null
  /** medaglie appena sbloccate (da mostrare) */
  newMedals: string[]
  workouts: Workout[]
  active: Workout | null
  routines: Routine[]
  body: BodyEntry[]
  restSec: number
  settings: Settings
  setSettings: (p: Partial<Settings>) => void
  /** preset di impostazioni salvati dall'utente */
  presets: Preset[]
  setPresets: (p: Preset[]) => void
  /** dati utente caricati da SQLite */
  hydrated: boolean
  /** record appena battuti (notifica) */
  prs: { workoutId: string; events: PREvent[] } | null
  clearPRs: () => void
  hydrate: (d: { log: LogEntry[]; workouts: Workout[]; routines: Routine[] }) => void

  setProfile: (p: Partial<Profile>) => void
  setTargets: (t: Partial<Targets>) => void
  setAuto: (v: boolean) => void
  finishOnboarding: () => void

  addFood: (food: Food, grams: number, meal: Meal, date?: string, slot?: string) => void
  setMealSlot: (date: string, slot: MealSlot) => void
  removeMealSlot: (date: string, id: string) => void
  setSleep: (date: string, hours: number | null) => void
  setSteps: (date: string, n: number | null) => void
  /** passi letti dal telefono: per ogni giorno si tiene il valore più alto */
  mergeSteps: (days: { date: string; steps: number }[]) => void
  setMedals: (seen: string[], fresh: string[]) => void
  clearNewMedals: () => void
  updateEntry: (id: string, patch: Partial<LogEntry>) => void
  removeEntry: (id: string) => void
  toggleFav: (id: string) => void
  addWater: (ml: number, date?: string) => void

  /** aggiunge o sostituisce un'attività di cardio o sport */
  saveActivity: (w: Workout) => void
  startWorkout: (routine?: Routine, lastFor?: (exId: string) => WSet[] | undefined, opts?: { name?: string; icon?: string }) => void
  updateActive: (fn: (w: Workout) => Workout) => void
  finishWorkout: () => Workout | null
  discardWorkout: () => void
  pauseActive: (auto?: boolean) => void
  resumeActive: () => void
  /** modifica una sessione già salvata (foto, nome…) */
  updateWorkout: (id: string, patch: Partial<Workout>) => void
  /** salva un allenamento modificato (serie, esercizi, data) */
  editWorkout: (w: Workout) => void
  deleteWorkout: (id: string) => void
  saveRoutine: (r: Routine) => void
  deleteRoutine: (id: string) => void

  addBody: (e: Omit<BodyEntry, 'id'>) => void
  updateBody: (e: BodyEntry) => void
  deleteBody: (id: string) => void
  setRest: (s: number) => void

  importData: (d: Partial<State>) => void
  /** aggiunge dati importati (CSV, Health Connect) senza toccare quelli esistenti */
  appendData: (d: { log?: LogEntry[]; workouts?: Workout[]; body?: BodyEntry[]; water?: Record<string, number>; sleep?: Record<string, number>; steps?: Record<string, number> }) => void
  reset: () => void
}

export interface PlannedRecipe {
  id: string
  name: string
  servings: number
  /** ingredienti per una porzione: chiave (se riconosciuto), nome e grammi */
  items: { key?: string; name: string; grams: number }[]
}

export interface Kitchen {
  pantry: string[]
  basics: boolean
  maxKcal: number
  maxMin: number
  /** ingredienti acquistabili: 0 nessuno, n al massimo n, -1 tutti i necessari */
  maxMissing: number
  /** ultimo numero scelto per "al massimo n" */
  missingN: number
  /** data di scadenza facoltativa (YYYY-MM-DD) */
  expiry: Record<string, string>
  /** alimenti quasi finiti */
  low: string[]
  planned: PlannedRecipe[]
  /** voci aggiunte a mano alla lista della spesa */
  manual: { id: string; name: string }[]
  /** voci spuntate nella lista della spesa */
  checked: string[]
}
export const DEFAULT_KITCHEN: Kitchen = { pantry: [], basics: true, maxKcal: 700, maxMin: 45, maxMissing: 3, missingN: 3, expiry: {}, low: [], planned: [], manual: [], checked: [] }

export interface Tastes {
  cuisines: string[]
  foods: string[]
  /** nomi degli ingredienti non graditi */
  dislikes: string[]
}

export interface Clip {
  id: string
  exId: string
  date: string
  /** id del file in lib/media */
  media: string
  kind: 'photo' | 'video'
}

export interface Lock {
  on: boolean
  hash?: string
  salt?: string
  /** consenti impronta o volto */
  bio: boolean
  /** secondi in secondo piano dopo i quali si richiede di nuovo lo sblocco */
  after: number
}
const DEFAULT_LOCK: Lock = { on: false, bio: false, after: 30 }

const newSet = (kg: number | null = null, reps: number | null = null): WSet => ({
  id: uid(),
  kg,
  reps,
  done: false,
  type: 'n',
})
export const makeSet = newSet

/** ferma il cronometro di una serie: il tempo trascorso diventa la sua durata e la serie è fatta */
export const stopSet = ({ t0, ...s }: WSet, at = Date.now()): WSet =>
  t0 == null ? s : { ...s, sec: Math.max(1, Math.round((at - t0) / 1000)), done: true, at }

/** dati della versione 1 (localStorage) in attesa di essere importati in SQLite */
export const LEGACY_KEY = 'flex-legacy-v1'
const STORE_KEY = 'flex-v1'
/** fino alla Alpha 1.12 le impostazioni erano salvate col primo nome dell'app: si spostano una volta sola */
function moveOldSettings() {
  const old = 'forma-v1'
  try {
    const saved = localStorage.getItem(old)
    if (!saved) return
    if (localStorage.getItem(STORE_KEY)) return localStorage.removeItem(old)
    // prima si libera lo spazio: le due copie insieme potrebbero non starci
    localStorage.removeItem(old)
    try {
      localStorage.setItem(STORE_KEY, saved)
    } catch {
      localStorage.setItem(old, saved)
    }
  } catch {
    /* archivio non disponibile */
  }
}
moveOldSettings()

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      onboarded: false,
      profile: DEFAULT_PROFILE,
      targets: suggestTargets(DEFAULT_PROFILE),
      autoTargets: true,
      log: [],
      recents: [],
      favorites: [],
      water: {},
      mealSlots: {},
      sleep: {},
      sleepAuto: {},
      sleepEst: {},
      sleepSkip: {},
      applySleepEstimates: (nights) =>
        set((s) => {
          const sleep = { ...s.sleep }
          const sleepAuto = { ...s.sleepAuto }
          const sleepEst = { ...s.sleepEst }
          let changed = false
          for (const n of nights) {
            // ciò che è scritto a mano o arriva da Health Connect non si tocca
            if (s.sleepSkip[n.date] || (sleep[n.date] != null && !sleepEst[n.date])) continue
            if (sleep[n.date] === n.hours && sleepEst[n.date]?.[0] === n.from && sleepEst[n.date]?.[1] === n.to) continue
            sleep[n.date] = n.hours
            sleepAuto[n.date] = true
            sleepEst[n.date] = [n.from, n.to]
            changed = true
          }
          return changed ? { sleep, sleepAuto, sleepEst } : s
        }),
      steps: {},
      medalsSeen: null,
      newMedals: [],
      workouts: [],
      active: null,
      routines: [],
      body: [],
      kitchen: DEFAULT_KITCHEN,
      setKitchen: (p) => set((s) => ({ kitchen: { ...s.kitchen, ...p } })),
      tastes: null,
      setTastes: (tastes) => set({ tastes }),
      clips: [],
      addClip: (c) => set((s) => ({ clips: [...s.clips, { ...c, id: uid() }] })),
      removeClip: (id) =>
        set((s) => {
          const c = s.clips.find((x) => x.id === id)
          if (c) void deleteMedia([c.media])
          return { clips: s.clips.filter((x) => x.id !== id) }
        }),
      counters: {},
      bump: (key) => set((s) => ({ counters: { ...s.counters, [key]: (s.counters[key] ?? 0) + 1 } })),
      lock: DEFAULT_LOCK,
      setLock: (p) => set((s) => ({ lock: { ...s.lock, ...p } })),
      manualTargets: null,
      setMode: (mode) =>
        set((s) => {
          const profile = { ...s.profile, mode }
          const auto = suggestTargets(profile, currentWeight(s.body, profile), currentBF(s.body))
          // un profilo diverso usa obiettivi calcolati; quelli scritti a mano tornano con il profilo standard
          if (mode !== 'standard') return { profile, manualTargets: s.autoTargets ? s.manualTargets : s.targets, autoTargets: true, targets: auto }
          if (s.manualTargets) return { profile, targets: s.manualTargets, autoTargets: false, manualTargets: null }
          return { profile, targets: s.autoTargets ? auto : s.targets }
        }),
      setTdee: (tdeeOverride, source = 'misurato') =>
        set((s) => {
          const profile = { ...s.profile, tdeeOverride, tdeeSource: tdeeOverride == null ? undefined : source }
          return { profile, targets: s.autoTargets ? suggestTargets(profile, currentWeight(s.body, profile), currentBF(s.body)) : s.targets }
        }),
      dismissed: {},
      dismiss: (key) => set((s) => ({ dismissed: { ...s.dismissed, [key]: dayKey() } })),
      tourSeen: false,
      setTourSeen: () => set({ tourSeen: true }),
      restSec: 60,
      settings: DEFAULT_SETTINGS,
      setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
      presets: [],
      setPresets: (presets) => set({ presets }),
      hydrated: false,
      prs: null,
      clearPRs: () => set({ prs: null }),
      hydrate: ({ log, workouts, routines }) => {
        const seen = new Set<string>()
        const recents: Food[] = []
        for (let i = log.length - 1; i >= 0 && recents.length < 40; i--) {
          const f = log[i].food
          if (!seen.has(f.id)) {
            seen.add(f.id)
            recents.push(f)
          }
        }
        set({ log, workouts, routines, recents, hydrated: true })
      },

      setProfile: (p) =>
        set((s) => {
          const profile = { ...s.profile, ...p }
          return { profile, targets: s.autoTargets ? suggestTargets(profile, currentWeight(s.body, profile), currentBF(s.body)) : s.targets }
        }),
      setTargets: (t) => set((s) => ({ targets: { ...s.targets, ...t }, autoTargets: false })),
      setAuto: (v) =>
        set((s) => ({ autoTargets: v, targets: v ? suggestTargets(s.profile, currentWeight(s.body, s.profile), currentBF(s.body)) : s.targets })),
      finishOnboarding: () => set({ onboarded: true }),

      addFood: (food, grams, meal, date = dayKey(), slot) => {
        let target = slot
        // senza un pasto scelto, oggi la voce prende l'ora attuale: se è passato un po', apre un pasto nuovo
        if (!slot && date === dayKey()) {
          const place = placeFood(get().log.filter((e) => e.date === date), meal)
          if (place.create) get().setMealSlot(date, place.create)
          target = place.slot
        }
        const entry: LogEntry = { id: uid(), date, meal, food, grams, at: Date.now(), slot: target && target !== meal ? target : undefined }
        bg(repo.saveLog(entry))
        set((s) => ({
          log: [...s.log, entry],
          recents: [food, ...s.recents.filter((f) => f.id !== food.id)].slice(0, 40),
        }))
      },
      updateEntry: (id, patch) =>
        set((s) => ({
          log: s.log.map((e) => {
            if (e.id !== id) return e
            const n = { ...e, ...patch }
            bg(repo.saveLog(n))
            return n
          }),
        })),
      removeEntry: (id) => {
        bg(repo.deleteLog(id))
        set((s) => ({ log: s.log.filter((e) => e.id !== id) }))
      },
      toggleFav: (id) =>
        set((s) => ({ favorites: s.favorites.includes(id) ? s.favorites.filter((x) => x !== id) : [...s.favorites, id] })),
      addWater: (ml, date = dayKey()) =>
        set((s) => ({ water: { ...s.water, [date]: Math.max(0, (s.water[date] ?? 0) + ml) } })),
      setMealSlot: (date, slot) =>
        set((s) => {
          const cur = s.mealSlots[date] ?? []
          return { mealSlots: { ...s.mealSlots, [date]: cur.some((x) => x.id === slot.id) ? cur.map((x) => (x.id === slot.id ? slot : x)) : [...cur, slot] } }
        }),
      removeMealSlot: (date, id) =>
        set((s) => ({
          mealSlots: { ...s.mealSlots, [date]: (s.mealSlots[date] ?? []).filter((x) => x.id !== id) },
          // le voci di un pasto eliminato tornano al pasto predefinito del loro tipo
          log: s.log.map((e) => {
            if (e.date !== date || e.slot !== id) return e
            const n = { ...e, slot: undefined }
            bg(repo.saveLog(n))
            return n
          }),
        })),
      setSleep: (date, hours) =>
        set((s) => {
          const sleep = { ...s.sleep }
          const sleepAuto = { ...s.sleepAuto }
          // modificato a mano: non è più un dato automatico
          delete sleepAuto[date]
          const sleepEst = { ...s.sleepEst }
          const sleepSkip = { ...s.sleepSkip }
          delete sleepEst[date]
          // cancellata a mano: la stima del telefono non deve rimetterla
          if (hours == null || hours <= 0) sleepSkip[date] = true
          else delete sleepSkip[date]
          if (hours == null || hours <= 0) delete sleep[date]
          else sleep[date] = Math.min(24, Math.round(hours * 10) / 10)
          return { sleep, sleepAuto, sleepEst, sleepSkip }
        }),
      setSteps: (date, n) =>
        set((s) => {
          const steps = { ...s.steps }
          if (n == null || n <= 0) delete steps[date]
          else steps[date] = Math.round(n)
          return { steps }
        }),
      mergeSteps: (days) =>
        set((s) => {
          const up = days.filter((d) => d.steps > (s.steps[d.date] ?? 0))
          return up.length ? { steps: { ...s.steps, ...Object.fromEntries(up.map((d) => [d.date, Math.round(d.steps)])) } } : s
        }),
      setMedals: (seen, fresh) => set((s) => ({ medalsSeen: seen, newMedals: [...s.newMedals, ...fresh] })),
      clearNewMedals: () => set({ newMedals: [] }),

      saveActivity: (w) => {
        bg(repo.saveWorkout(w))
        set((s) => ({ workouts: [...s.workouts.filter((x) => x.id !== w.id), w].sort((a, b) => a.start - b.start) }))
      },

      startWorkout: (routine, lastFor, opts) => {
        const h = new Date().getHours()
        const name = opts?.name ?? routine?.name ?? (h < 12 ? 'Allenamento mattutino' : h < 18 ? 'Allenamento pomeridiano' : 'Allenamento serale')
        const exercises: WExercise[] =
          routine?.exercises.map((re) => {
            const prev = lastFor?.(re.exId)
            return {
              id: uid(),
              exId: re.exId,
              rest: re.rest,
              sets: Array.from({ length: re.sets }, (_, i): WSet => {
                const p = prev?.[i]
                const k = kindOf(re.exId)
                if (k.measure === 'reps') return newSet(p?.kg ?? null, p?.reps ?? re.reps)
                return { ...newSet(p?.kg ?? null), sec: p?.sec ?? re.sec ?? defaultTarget(k).sec ?? null, km: p?.km ?? re.km ?? null }
              }),
            }
          }) ?? []
        set({ active: { id: uid(), name, start: Date.now(), exercises, routineId: routine?.id, icon: opts?.icon ?? routine?.icon } })
      },
      updateActive: (fn) => set((s) => (s.active ? { active: fn(s.active) } : {})),
      finishWorkout: () => {
        const a = get().active
        if (!a) return null
        const now = Date.now()
        // la durata esclude le pause: la fine viene spostata indietro del tempo in pausa
        const paused = (a.pausedMs ?? 0) + (a.pausedAt ? now - a.pausedAt : 0)
        const { pausedAt: _pa, pausedMs: _pm, autoPaused: _ap, ...base } = a
        void _pa
        void _pm
        void _ap
        const done: Workout = {
          ...base,
          end: Math.max(a.start + 1000, now - paused),
          // un cronometro ancora acceso si ferma qui
          exercises: a.exercises
            .map((e) => ({ ...e, sets: e.sets.map((s) => stopSet(s, a.pausedAt ?? now)).filter((s) => s.done) }))
            .filter((e) => e.sets.length),
        }
        // record personali rispetto allo storico, salvati insieme alla sessione
        const events = detectPRs(done, get().workouts)
        bg(repo.saveWorkout(done, events))
        set((s) => ({ workouts: [...s.workouts, done], active: null, prs: events.length ? { workoutId: done.id, events } : null }))
        return done
      },
      discardWorkout: () => set({ active: null }),
      pauseActive: (auto = false) =>
        set((s) => (s.active && !s.active.pausedAt ? { active: { ...s.active, pausedAt: Date.now(), autoPaused: auto } } : {})),
      resumeActive: () =>
        set((s) => {
          const a = s.active
          if (!a?.pausedAt) return {}
          const gap = Date.now() - a.pausedAt
          // i cronometri delle serie non contano la pausa
          const exercises = a.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => (s.t0 ? { ...s, t0: s.t0 + gap } : s)) }))
          return { active: { ...a, exercises, pausedMs: (a.pausedMs ?? 0) + gap, pausedAt: undefined, autoPaused: false } }
        }),
      updateWorkout: (id, patch) => {
        const cur = get().workouts.find((w) => w.id === id)
        if (!cur) return
        const next = { ...cur, ...patch }
        bg(repo.saveWorkout(next))
        set((s) => ({ workouts: s.workouts.map((w) => (w.id === id ? next : w)) }))
      },
      editWorkout: (next) => {
        const others = get().workouts.filter((w) => w.id !== next.id)
        bg(repo.rewriteWorkout(next, detectPRs(next, others.filter((w) => w.start < next.start))))
        set({ workouts: [...others, next].sort((a, b) => a.start - b.start) })
      },
      deleteWorkout: (id) => {
        bg(repo.deleteWorkoutDb(id))
        set((s) => ({ workouts: s.workouts.filter((w) => w.id !== id) }))
      },
      saveRoutine: (r) => {
        bg(repo.saveTemplate(r))
        set((s) => ({
          routines: s.routines.some((x) => x.id === r.id) ? s.routines.map((x) => (x.id === r.id ? r : x)) : [...s.routines, r],
        }))
      },
      deleteRoutine: (id) => {
        bg(repo.deleteTemplate(id))
        set((s) => ({ routines: s.routines.filter((r) => r.id !== id) }))
      },

      addBody: (e) =>
        set((s) => {
          const body = [...s.body.filter((b) => b.date !== e.date), { ...mergeSameDay(s.body, e), id: uid() }].sort((a, b) =>
            a.date.localeCompare(b.date),
          )
          return { body, targets: s.autoTargets ? suggestTargets(s.profile, currentWeight(body, s.profile), currentBF(body)) : s.targets }
        }),
      updateBody: (e) =>
        set((s) => {
          const old = s.body.find((b) => b.id === e.id)
          const gone = (old?.photos ?? []).filter((p) => !e.photos?.includes(p))
          if (gone.length) void deleteMedia(gone)
          // spostando la data su un giorno già registrato le due voci si uniscono
          const other = s.body.find((b) => b.id !== e.id && b.date === e.date)
          const next = other ? { ...mergeSameDay([other], e), id: e.id } : e
          const body = [...s.body.filter((b) => b.id !== e.id && b.date !== e.date), next as BodyEntry].sort((a, b) => a.date.localeCompare(b.date))
          return { body, targets: s.autoTargets ? suggestTargets(s.profile, currentWeight(body, s.profile), currentBF(body)) : s.targets }
        }),
      deleteBody: (id) =>
        set((s) => {
          const old = s.body.find((b) => b.id === id)
          if (old?.photos?.length) void deleteMedia(old.photos)
          const body = s.body.filter((b) => b.id !== id)
          return { body, targets: s.autoTargets ? suggestTargets(s.profile, currentWeight(body, s.profile), currentBF(body)) : s.targets }
        }),
      setRest: (restSec) => set({ restSec }),

      importData: (d) => {
        bg(repo.replaceAll(d))
        set(d)
      },
      appendData: (d) => {
        bg(repo.importAll({ log: d.log, workouts: d.workouts }))
        set((s) => {
          const log = d.log ? [...s.log, ...d.log].sort((a, b) => a.at - b.at) : s.log
          const workouts = d.workouts ? [...s.workouts, ...d.workouts].sort((a, b) => a.start - b.start) : s.workouts
          let body = s.body
          for (const e of d.body ?? []) body = mergeBody(body, e)
          const water = d.water ? { ...s.water, ...d.water } : s.water
          const sleep = { ...s.sleep }
          const sleepAuto = { ...s.sleepAuto }
          const sleepEst = { ...s.sleepEst }
          for (const [k, v] of Object.entries(d.sleep ?? {})) {
            // un valore scritto a mano non viene sovrascritto; uno identico veniva già da qui
            if (sleep[k] != null && !sleepAuto[k] && Math.abs(sleep[k] - v) > 0.05) continue
            sleep[k] = v
            sleepAuto[k] = true
            // Health Connect ha la precedenza sulla stima del telefono
            delete sleepEst[k]
          }
          const steps = { ...s.steps }
          for (const [k, v] of Object.entries(d.steps ?? {})) steps[k] = Math.max(v, steps[k] ?? 0)
          return {
            log,
            workouts,
            body,
            water,
            sleep,
            sleepAuto,
            sleepEst,
            steps,
            targets: s.autoTargets ? suggestTargets(s.profile, currentWeight(body, s.profile), currentBF(body)) : s.targets,
          }
        })
      },
      reset: () => {
        bg(repo.resetUserData())
        forgetHealthLedger()
        set({
          settings: { ...get().settings, healthWrite: false },
          onboarded: false,
          profile: DEFAULT_PROFILE,
          targets: suggestTargets(DEFAULT_PROFILE),
          autoTargets: true,
          log: [],
          recents: [],
          favorites: [],
          water: {},
          mealSlots: {},
          sleep: {},
          sleepAuto: {},
          sleepEst: {},
          sleepSkip: {},
          steps: {},
          medalsSeen: null,
          newMedals: [],
          workouts: [],
          active: null,
          routines: [],
          body: [],
          kitchen: DEFAULT_KITCHEN,
          tastes: null,
          clips: [],
          counters: {},
          lock: DEFAULT_LOCK,
          manualTargets: null,
          dismissed: {},
          tourSeen: false,
          presets: [],
        })
        void deleteMedia()
      },
    }),
    {
      name: STORE_KEY,
      version: 7,
      // diario, allenamenti e routine vivono in SQLite; qui solo impostazioni, profilo, corpo e bozza attiva
      partialize: (s) => ({
        onboarded: s.onboarded,
        profile: s.profile,
        targets: s.targets,
        autoTargets: s.autoTargets,
        favorites: s.favorites,
        water: s.water,
        mealSlots: s.mealSlots,
        sleep: s.sleep,
        sleepAuto: s.sleepAuto,
        sleepEst: s.sleepEst,
        sleepSkip: s.sleepSkip,
        steps: s.steps,
        medalsSeen: s.medalsSeen,
        active: s.active,
        body: s.body,
        kitchen: s.kitchen,
        tastes: s.tastes,
        clips: s.clips,
        counters: s.counters,
        lock: s.lock,
        manualTargets: s.manualTargets,
        dismissed: s.dismissed,
        tourSeen: s.tourSeen,
        restSec: s.restSec,
        settings: s.settings,
        presets: s.presets,
      }),
      migrate: (old, version) => {
        const o = old as Partial<State>
        if (version < 2 && (o.log?.length || o.workouts?.length || o.routines?.length))
          localStorage.setItem(LEGACY_KEY, JSON.stringify({ log: o.log ?? [], workouts: o.workouts ?? [], routines: o.routines ?? [] }))
        // 1.4: chi aveva ancora i vecchi colori predefiniti di proteine e grassi passa ai nuovi
        const mc = o.settings?.macro as (Partial<Settings['macro']> & { o?: string }) | undefined
        if (version < 4 && mc) {
          if (mc.p === '#338ced') mc.p = MACRO_DEFAULT.p
          if (mc.f === '#e24d8b') mc.f = MACRO_DEFAULT.f
        }
        // 1.5: il colore unico "altro" diventa quello delle fibre; zuccheri, saturi e sale ne hanno uno proprio
        if (version < 5 && mc) {
          if (mc.o) mc.fib = mc.o
          delete mc.o
        }
        // 1.6: dispensa e gusti per nome; il vecchio ricettario non c'è più
        if (version < 6) {
          if (o.kitchen) o.kitchen = upgradeKitchen(o.kitchen)
          if (o.tastes) o.tastes = upgradeTastes(o.tastes)
        }
        // il recupero predefinito passa da 2:00 a 1:00 (chi ne aveva scelto un altro lo tiene)
        if (version < 7 && o.restSec === 120) o.restSec = 60
        return o as State
      },
      // unisce le impostazioni salvate con i valori predefiniti (nuove chiavi nelle versioni future)
      merge: (saved, cur) => {
        const sv = (saved ?? {}) as Partial<State>
        return {
          ...cur,
          ...sv,
          kitchen: { ...cur.kitchen, ...sv.kitchen },
          settings: {
            ...DEFAULT_SETTINGS,
            ...sv.settings,
            macro: { ...DEFAULT_SETTINGS.macro, ...sv.settings?.macro },
            notif: { ...DEFAULT_SETTINGS.notif, ...sv.settings?.notif },
            vol: { ...DEFAULT_SETTINGS.vol, ...sv.settings?.vol },
          },
        }
      },
    },
  ),
)

const mergeSameDay = (body: BodyEntry[], e: Omit<BodyEntry, 'id'>) => {
  const prev = body.find((b) => b.date === e.date)
  if (!prev) return e
  const photos = [...new Set([...(prev.photos ?? []), ...(e.photos ?? [])])]
  return {
    ...prev,
    ...e,
    weight: e.weight ?? prev.weight,
    bf: e.bf ?? prev.bf,
    comp: { ...prev.comp, ...e.comp },
    m: { ...prev.m, ...e.m },
    sides: { ...prev.sides, ...e.sides },
    photos: photos.length ? photos : undefined,
  }
}

const mergeBody = (body: BodyEntry[], e: Omit<BodyEntry, 'id'>) =>
  [...body.filter((b) => b.date !== e.date), { ...mergeSameDay(body, e), id: uid() }].sort((a, b) => a.date.localeCompare(b.date))

export const currentWeight = (body: BodyEntry[], p: Profile) => {
  for (let i = body.length - 1; i >= 0; i--) if (body[i].weight) return body[i].weight!
  return p.weight
}

/** ultima massa grassa % registrata (per il metabolismo basale) */
export const currentBF = (body: BodyEntry[]) => {
  for (let i = body.length - 1; i >= 0; i--) if (body[i].bf) return body[i].bf!
  return undefined
}

/** recupero usato l'ultima volta con un esercizio, se ne era stato scelto uno */
export const lastRestFor = (workouts: Workout[], exId: string) => {
  for (let i = workouts.length - 1; i >= 0; i--) {
    const e = workouts[i].exercises.find((x) => x.exId === exId)
    if (e) return e.rest
  }
  return undefined
}

/** Serie dell'ultima sessione per un esercizio */
export const lastSetsFor = (workouts: Workout[], exId: string) => {
  for (let i = workouts.length - 1; i >= 0; i--) {
    const e = workouts[i].exercises.find((x) => x.exId === exId)
    if (e) return e.sets
  }
  return undefined
}
