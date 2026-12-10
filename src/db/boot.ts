/** Avvio dei dati: apre SQLite, migra la vecchia versione localStorage, idrata lo store. */
import { initDb } from './client'
import * as repo from './repo'
import { ensurePack } from '../lib/pack'
import { setNlpFoods } from '../lib/nlp'
import { useExDB } from '../lib/exercises'
import { LEGACY_KEY, useStore } from '../store'
import type { Food, LogEntry, Routine, Workout } from '../lib/types'

let legacyIds: Record<string, string> = {}
let generic: Food[] = []

/** id esercizio della versione precedente → id della nuova libreria */
export const mapExId = (id: string) => legacyIds[id] ?? id
export const genericFoods = () => generic

const mapFoodId = (id: string) => id.replace(/^crea-/, 'crea:').replace(/^off-/, 'off:').replace(/^custom-/, 'user:')

async function migrateLegacy() {
  const raw = localStorage.getItem(LEGACY_KEY)
  if (!raw) return
  const d = JSON.parse(raw) as { log: LogEntry[]; workouts: Workout[]; routines: Routine[] }
  const fixFood = (f: Food): Food => ({ ...f, id: mapFoodId(f.id), aliases: Array.isArray(f.aliases) ? (f.aliases as string[]).join(', ') : f.aliases })
  await repo.importAll({
    log: d.log.map((e) => ({ ...e, food: fixFood(e.food) })),
    workouts: d.workouts.map((w) => ({ ...w, exercises: w.exercises.map((e) => ({ ...e, exId: mapExId(e.exId) })) })),
    routines: d.routines.map((r) => ({ ...r, exercises: r.exercises.map((e) => ({ ...e, exId: mapExId(e.exId) })) })),
  })
  localStorage.removeItem(LEGACY_KEY)
  // bozza di allenamento in corso salvata con i vecchi id
  const a = useStore.getState().active
  if (a) useStore.setState({ active: { ...a, exercises: a.exercises.map((e) => ({ ...e, exId: mapExId(e.exId) })) } })
}

let booted: Promise<void> | null = null
export function bootData() {
  return (booted ??= (async () => {
    const info = await initDb()
    legacyIds = info.legacy
    await migrateLegacy()
    const [user, foods] = await Promise.all([repo.loadUserData(), repo.loadGenericFoods()])
    generic = foods
    setNlpFoods(foods)
    await useExDB.getState().load()
    useStore.getState().hydrate(user)
    // i prodotti italiani sono dentro l'app: si installano in sottofondo al primo avvio e agli aggiornamenti
    void ensurePack(info.pack?.version).catch((e) => console.warn('[db] pacchetto prodotti', e))
    console.info(`[db] ${info.mode} · seed ${info.seedVersion} · ${foods.length} alimenti${info.pack ? ` · pacchetto ${info.pack.products}` : ''}`)
  })())
}
