import { genericFoods, mapExId } from '../db/boot'
import { addDays, dayKey, fromKey, suggestTargets, uid } from './calc'
import type { BodyEntry, LogEntry, Meal, Profile, Routine, Workout } from './types'
import type { State } from '../store'

const food = (name: string) => {
  const f = genericFoods().find((x) => x.name === name && x.source === 'crea')
  if (!f) throw new Error('demo food ' + name)
  return f
}

const ROUTINES: Routine[] = [
  {
    id: 'r-push',
    name: 'Push',
    color: '#ff6b5a',
    exercises: [
      { exId: 'Barbell_Bench_Press_-_Medium_Grip', sets: 4, reps: 8 },
      { exId: 'Incline_Dumbbell_Press', sets: 3, reps: 10 },
      { exId: 'Dumbbell_Shoulder_Press', sets: 3, reps: 10 },
      { exId: 'Side_Lateral_Raise', sets: 3, reps: 15 },
      { exId: 'Triceps_Pushdown', sets: 3, reps: 12 },
    ],
  },
  {
    id: 'r-pull',
    name: 'Pull',
    color: '#4f8cff',
    exercises: [
      { exId: 'Barbell_Deadlift', sets: 3, reps: 5 },
      { exId: 'Pullups', sets: 4, reps: 8 },
      { exId: 'Seated_Cable_Rows', sets: 3, reps: 10 },
      { exId: 'Face_Pull', sets: 3, reps: 15 },
      { exId: 'Barbell_Curl', sets: 3, reps: 10 },
    ],
  },
  {
    id: 'r-legs',
    name: 'Gambe',
    color: '#2fd27a',
    exercises: [
      { exId: 'Barbell_Squat', sets: 4, reps: 6 },
      { exId: 'Romanian_Deadlift', sets: 3, reps: 8 },
      { exId: 'Leg_Press', sets: 3, reps: 12 },
      { exId: 'Lying_Leg_Curls', sets: 3, reps: 12 },
      { exId: 'Standing_Calf_Raises', sets: 4, reps: 15 },
    ],
  },
]

const START_KG: Record<string, number> = {
  'Barbell_Bench_Press_-_Medium_Grip': 70,
  Incline_Dumbbell_Press: 24,
  Dumbbell_Shoulder_Press: 20,
  Side_Lateral_Raise: 9,
  Triceps_Pushdown: 25,
  Barbell_Deadlift: 110,
  Pullups: 0,
  Seated_Cable_Rows: 55,
  Face_Pull: 20,
  Barbell_Curl: 30,
  Barbell_Squat: 85,
  Romanian_Deadlift: 70,
  Leg_Press: 160,
  Lying_Leg_Curls: 35,
  Standing_Calf_Raises: 60,
}

export function demoState(): Partial<State> {
  const today = dayKey()
  const profile: Profile = {
    name: 'Alex',
    sex: 'm',
    birthYear: 1997,
    height: 180,
    weight: 82,
    activity: 1.55,
    goal: 'cut',
    rate: 0.4,
    sleep: 7.5,
  }

  // allenamenti: 10 settimane, lun/mer/ven + qualche sabato
  const workouts: Workout[] = []
  let ri = 0
  for (let d = -70; d <= -1; d++) {
    const k = addDays(today, d)
    const wd = fromKey(k).getDay()
    if (![1, 3, 5].includes(wd) && !(wd === 6 && d % 3 === 0)) continue
    const r = ROUTINES[ri++ % 3]
    const prog = (70 + d) / 70 // 0 → 1
    const start = fromKey(k).getTime() + (18 + (d % 2)) * 3600000
    workouts.push({
      id: uid(),
      name: r.name,
      routineId: r.id,
      start,
      end: start + (52 + ((d * 7) % 20)) * 60000,
      exercises: r.exercises.map((e) => {
        const base = START_KG[e.exId] ?? 20
        const kg = Math.round((base * (1 + prog * 0.14)) / 2.5) * 2.5
        return {
          id: uid(),
          exId: mapExId(e.exId),
          sets: Array.from({ length: e.sets }, (_, i) => ({
            id: uid(),
            kg,
            reps: Math.max(3, e.reps - (i === e.sets - 1 ? 1 : 0) + (d % 4 === 0 ? 1 : 0)),
            done: true,
            type: 'n' as const,
          })),
        }
      }),
    })
  }

  // corpo: ogni 4 giorni
  const body: BodyEntry[] = []
  for (let d = -84, i = 0; d <= 0; d += 4, i++) {
    const t = (d + 84) / 84
    const noise = Math.sin(i * 1.7) * 0.35
    const e: BodyEntry = {
      id: uid(),
      date: addDays(today, d),
      weight: Math.round((84.6 - t * 4.2 + noise) * 10) / 10,
      m: {},
    }
    if (i % 3 === 0 || d === 0) {
      e.bf = Math.round((19.5 - t * 3.1) * 10) / 10
      e.m = {
        collo: 39.5,
        spalle: Math.round((120 + t * 1.5) * 10) / 10,
        petto: Math.round((104 - t * 1.5) * 10) / 10,
        braccio: Math.round((35.5 + t * 0.6) * 10) / 10,
        avambraccio: 30,
        vita: Math.round((90 - t * 5) * 10) / 10,
        fianchi: Math.round((101 - t * 2.5) * 10) / 10,
        coscia: Math.round((60 - t * 1) * 10) / 10,
        polpaccio: 39,
      }
    }
    body.push(e)
  }

  // alimentazione: ultimi 14 giorni + oggi parziale
  const DAYPLAN: [Meal, string, number][][] = [
    [
      ['colazione', 'Yogurt greco 0%', 170],
      ['colazione', "Fiocchi d'avena", 40],
      ['colazione', 'Mirtilli', 80],
      ['colazione', 'Caffè', 30],
      ['pranzo', 'Pasta di semola', 90],
      ['pranzo', 'Tonno al naturale', 112],
      ['pranzo', 'Pomodorini', 150],
      ["pranzo", "Olio extravergine d'oliva", 10],
      ['spuntino', 'Mela', 180],
      ['spuntino', 'Mandorle', 20],
      ['cena', 'Petto di pollo', 200],
      ['cena', 'Patate', 250],
      ['cena', 'Zucchine', 200],
      ['cena', "Olio extravergine d'oliva", 10],
    ],
    [
      ['colazione', 'Cappuccino', 150],
      ['colazione', 'Cornetto', 50],
      ['pranzo', 'Riso basmati', 80],
      ['pranzo', 'Salmone', 150],
      ['pranzo', 'Insalata', 100],
      ['spuntino', 'Proteine whey', 30],
      ['spuntino', 'Banana', 120],
      ['cena', 'Pizza margherita', 330],
      ['cena', 'Birra', 330],
    ],
    [
      ['colazione', 'Fette biscottate', 32],
      ['colazione', 'Marmellata', 20],
      ['colazione', 'Latte parzialmente scremato', 200],
      ['pranzo', 'Piadina', 120],
      ['pranzo', 'Bresaola', 60],
      ['pranzo', 'Rucola', 40],
      ['spuntino', 'Skyr', 150],
      ['cena', 'Merluzzo', 220],
      ['cena', 'Pane', 60],
      ['cena', 'Broccoli', 200],
      ['cena', "Olio extravergine d'oliva", 10],
    ],
  ]
  const log: LogEntry[] = []
  for (let d = -14; d <= 0; d++) {
    const date = addDays(today, d)
    const plan = DAYPLAN[(d + 30) % 3]
    for (const [meal, name, g] of plan) {
      if (d === 0 && (meal === 'cena' || meal === 'spuntino')) continue
      log.push({ id: uid(), date, meal, food: food(name), grams: Math.round(g * (0.9 + ((d * 13 + g) % 20) / 100)), at: Date.now() })
    }
  }

  const water: Record<string, number> = {}
  for (let d = -14; d <= 0; d++) water[addDays(today, d)] = d === 0 ? 1250 : 1750 + ((d * 250) % 1000)

  const steps: Record<string, number> = {}
  for (let d = -45; d <= 0; d++) steps[addDays(today, d)] = d === 0 ? 6240 : 5200 + (((d * 1973) % 7400) + 7400) % 7400

  // sonno: tra 6 e 8,5 ore, a passi di mezz'ora
  const sleep: Record<string, number> = {}
  for (let d = -45; d <= -1; d++) sleep[addDays(today, d)] = 6 + ((((d * 7) % 6) + 6) % 6) / 2

  const weight = body[body.length - 1].weight!
  return {
    // gli obiettivi già raggiunti dai dati di prova si registrano senza avvisi
    medalsSeen: null,
    onboarded: true,
    profile,
    autoTargets: true,
    targets: suggestTargets(profile, weight),
    workouts,
    routines: ROUTINES.map((r) => ({ ...r, exercises: r.exercises.map((e) => ({ ...e, exId: mapExId(e.exId) })) })),
    body,
    log,
    recents: [...new Set(log.map((l) => l.food.name))].slice(0, 12).map((n) => food(n)),
    water,
    steps,
    sleep,
    sleepAuto: {},
    sleepEst: {},
    sleepSkip: {},
  }
}
