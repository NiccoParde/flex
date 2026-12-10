/**
 * Accesso ai dati: conversione righe SQL ↔ tipi dell'app e operazioni di scrittura.
 * La UI tiene una copia in memoria (zustand) e scrive qui in write-through.
 */
import { db } from './client'
import type { FoodRow, Params } from './protocol'
import { SET_TYPE_APP, SET_TYPE_DB, workoutVolume, type PREvent } from '../lib/training'
import { catOf, classify } from '../lib/cats'
import type { Exercise, Food, LogEntry, Meal, Routine, WExercise, Workout } from '../lib/types'

// ------------------------------------------------------------------ alimenti
const SRC_APP: Record<FoodRow['source'], Food['source']> = { crea: 'crea', usda: 'usda', openfoodfacts: 'off', user: 'custom' }
const SRC_DB: Record<Food['source'], FoodRow['source']> = { crea: 'crea', usda: 'usda', off: 'openfoodfacts', custom: 'user' }

const num = (v: number | null | undefined) => (v == null ? undefined : v)

export function rowToFood(r: FoodRow): Food {
  return {
    id: r.id,
    name: r.name,
    brand: r.brand ?? undefined,
    cat: classify(r.name, r.category),
    per100: {
      kcal: r.calories_100g,
      p: r.protein_100g,
      c: r.carbs_100g,
      f: r.fat_100g,
      fib: num(r.fiber_100g),
      sug: num(r.sugars_100g),
      sat: num(r.sat_fat_100g),
      salt: num(r.salt_100g),
    },
    portions: safeJson(r.portions_json, []),
    source: SRC_APP[r.source] ?? 'custom',
    aliases: r.aliases || undefined,
    barcode: r.barcode ?? undefined,
    image: r.image_url ?? undefined,
    nutriscore: r.nutriscore ?? undefined,
  }
}

function safeJson<T>(s: string | null | undefined, d: T): T {
  try {
    return s ? (JSON.parse(s) as T) : d
  } catch {
    return d
  }
}

const UPSERT_FOOD = `INSERT INTO foods (id, barcode, name, brand, is_custom, source, serving_size_g, calories_100g, protein_100g,
  carbs_100g, fat_100g, fiber_100g, created_at, sugars_100g, sat_fat_100g, salt_100g, aliases, emoji, category, portions_json,
  image_url, nutriscore)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET barcode = excluded.barcode, name = excluded.name, brand = excluded.brand,
  serving_size_g = excluded.serving_size_g, calories_100g = excluded.calories_100g, protein_100g = excluded.protein_100g,
  carbs_100g = excluded.carbs_100g, fat_100g = excluded.fat_100g, fiber_100g = excluded.fiber_100g,
  sugars_100g = excluded.sugars_100g, sat_fat_100g = excluded.sat_fat_100g, salt_100g = excluded.salt_100g,
  aliases = excluded.aliases, emoji = excluded.emoji, category = excluded.category, portions_json = excluded.portions_json,
  image_url = excluded.image_url, nutriscore = excluded.nutriscore`

export function foodParams(f: Food): Params {
  const p = f.per100
  return [
    f.id,
    f.barcode ?? null,
    f.name,
    f.brand ?? null,
    f.source === 'custom' ? 1 : 0,
    SRC_DB[f.source] ?? 'user',
    f.portions[0]?.g ?? null,
    p.kcal,
    p.p,
    p.c,
    p.f,
    p.fib ?? null,
    Date.now(),
    p.sug ?? null,
    p.sat ?? null,
    p.salt ?? null,
    f.aliases ?? '',
    '',
    catOf(f),
    JSON.stringify(f.portions),
    f.image ?? null,
    f.nutriscore ?? null,
  ]
}

export const upsertFoodStmt = (f: Food): [string, Params] => [UPSERT_FOOD, foodParams(f)]
/** salva un alimento personale (es. un piatto composto), così compare nella ricerca */
export const saveFood = (f: Food) => db.tx('main', [upsertFoodStmt(f)])

/** alimenti generici del seed (usati dal parser del testo libero, che lavora in memoria) */
export async function loadGenericFoods(): Promise<Food[]> {
  const rows = await db.all<FoodRow>('ref', 'SELECT * FROM foods ORDER BY source, name')
  return rows.map(rowToFood)
}

export async function searchFoodsLocal(q: string, limit = 30) {
  const hits = await db.searchFoods(q, limit)
  return hits.map((h) => ({ food: rowToFood(h.row), score: h.score, db: h.db }))
}

/** cerca un codice EAN in cache/pacchetto offline */
export async function foodByBarcode(code: string): Promise<Food | null> {
  const r = await db.barcode(code)
  if (r) void db.run('main', 'UPDATE cached_foods SET last_used_at = ?, hits = hits + 1 WHERE barcode = ?', [Date.now(), code])
  return r ? rowToFood(r) : null
}

/** limite della cache OFF (LRU) */
const CACHE_MAX = 5000

/** salva un prodotto Open Food Facts nella cache locale (record completo + riga ricercabile in foods) */
export async function cacheOffProducts(items: { code: string; payload: unknown; food: Food }[]) {
  if (!items.length) return
  const now = Date.now()
  const stmts: [string, Params][] = []
  for (const it of items) {
    stmts.push(upsertFoodStmt(it.food))
    stmts.push([
      `INSERT INTO cached_foods (barcode, food_id, payload_json, fetched_at, last_used_at, hits) VALUES (?, ?, ?, ?, ?, 1)
       ON CONFLICT(barcode) DO UPDATE SET payload_json = excluded.payload_json, fetched_at = excluded.fetched_at, food_id = excluded.food_id`,
      [it.code, it.food.id, JSON.stringify(it.payload), now, now],
    ])
  }
  // potatura LRU: elimina i prodotti meno usati e mai registrati nel diario
  stmts.push([
    `DELETE FROM foods WHERE id IN (
       SELECT c.food_id FROM cached_foods c
       WHERE c.food_id NOT IN (SELECT food_id FROM food_logs)
       ORDER BY c.last_used_at DESC LIMIT -1 OFFSET ?)`,
    [CACHE_MAX],
  ])
  stmts.push([`DELETE FROM cached_foods WHERE food_id NOT IN (SELECT id FROM foods)`, []])
  await db.tx('main', stmts)
}

// ------------------------------------------------------------------ diario
export const MEAL_DB: Record<Meal, string> = { colazione: 'breakfast', pranzo: 'lunch', cena: 'dinner', spuntino: 'snack' }
const MEAL_APP: Record<string, Meal> = { breakfast: 'colazione', lunch: 'pranzo', dinner: 'cena', snack: 'spuntino' }

const INSERT_LOG = `INSERT INTO food_logs (id, user_id, food_id, meal_type, amount_grams, logged_at, log_date, slot)
  VALUES (?, 'local', ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET food_id = excluded.food_id, meal_type = excluded.meal_type,
  amount_grams = excluded.amount_grams, log_date = excluded.log_date, slot = excluded.slot`

const logStmts = (e: LogEntry): [string, Params][] => [
  upsertFoodStmt(e.food),
  [INSERT_LOG, [e.id, e.food.id, MEAL_DB[e.meal], e.grams, e.at, e.date, e.slot ?? null]],
]

export const saveLog = (e: LogEntry) => db.tx('main', logStmts(e))
export const deleteLog = (id: string) => db.run('main', 'DELETE FROM food_logs WHERE id = ?', [id])

// ------------------------------------------------------------------ esercizi
interface ExRow {
  id: string
  name: string
  name_en: string | null
  category: string
  equipment: string | null
  primary_muscle: string
  secondary_muscles_json: string
  instructions_json: string
  images_json: string
  animation_url: string | null
  popularity: number
  is_custom: number
  /** solo nel database utente: tipo scelto per un esercizio personale */
  measure?: Exercise['measure'] | null
}

const rowToEx = (r: ExRow): Exercise => ({
  id: r.id,
  name: r.name,
  nameEn: r.name_en && r.name_en !== r.name ? r.name_en : undefined,
  category: r.category,
  equipment: r.equipment,
  primaryMuscles: [r.primary_muscle],
  secondaryMuscles: safeJson(r.secondary_muscles_json, []),
  instructions: safeJson(r.instructions_json, []),
  images: safeJson(r.images_json, []),
  animation: r.animation_url,
  popularity: r.popularity,
  custom: !!r.is_custom,
  measure: r.measure ?? undefined,
})

const EX_COLS = `id, name, name_en, category, equipment, primary_muscle, secondary_muscles_json, instructions_json,
  images_json, animation_url, popularity, is_custom`

export async function loadExercises(): Promise<Exercise[]> {
  const [custom, ref] = await Promise.all([
    db.all<ExRow>('main', `SELECT ${EX_COLS}, measure FROM exercises ORDER BY created_at DESC`),
    db.all<ExRow>('ref', `SELECT ${EX_COLS} FROM exercises ORDER BY popularity DESC, name`),
  ])
  return [...custom, ...ref].map(rowToEx)
}

/** solo gli esercizi personali, come sono stati scritti (per il backup) */
export const loadCustomExercises = async (): Promise<Exercise[]> =>
  (await db.all<ExRow>('main', `SELECT ${EX_COLS}, measure FROM exercises WHERE is_custom = 1 ORDER BY created_at`)).map(rowToEx)

export const saveCustomExercise = (e: Exercise) =>
  db.run(
    'main',
    `INSERT INTO exercises (id, name, category, equipment, primary_muscle, secondary_muscles_json, instructions_json,
     animation_url, name_en, images_json, is_custom, created_at, measure) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL, '[]', 1, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, category = excluded.category, equipment = excluded.equipment,
     primary_muscle = excluded.primary_muscle, measure = excluded.measure`,
    [
      e.id,
      e.name,
      e.category,
      e.equipment,
      e.primaryMuscles[0] ?? 'chest',
      JSON.stringify(e.secondaryMuscles),
      JSON.stringify(e.instructions),
      Date.now(),
      e.measure ?? null,
    ],
  )

// ------------------------------------------------------------------ allenamenti
export function workoutStmts(w: Workout, prs: PREvent[] = []): [string, Params][] {
  const s: [string, Params][] = [
    ['DELETE FROM workout_sets WHERE workout_id = ?', [w.id]],
    ['DELETE FROM workout_exercises WHERE workout_id = ?', [w.id]],
    [
      `INSERT INTO workouts (id, user_id, template_id, name, start_time, end_time, duration_seconds, notes, total_volume_kg, icon, photos, activity, kcal, photo_fx)
       VALUES (?, 'local', (SELECT id FROM workout_templates WHERE id = ?), ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET icon = excluded.icon, name = excluded.name, start_time = excluded.start_time, end_time = excluded.end_time,
       duration_seconds = excluded.duration_seconds, total_volume_kg = excluded.total_volume_kg, photos = excluded.photos, activity = excluded.activity, kcal = excluded.kcal, photo_fx = excluded.photo_fx`,
      [
        w.id,
        w.routineId ?? null,
        w.name,
        w.start,
        w.end ?? null,
        w.end ? Math.round((w.end - w.start) / 1000) : null,
        workoutVolume(w),
        w.icon ?? null,
        w.photos?.length ? JSON.stringify(w.photos) : null,
        w.activity ? JSON.stringify(w.activity) : null,
        w.kcal ?? null,
        w.photoFx && Object.keys(w.photoFx).length ? JSON.stringify(w.photoFx) : null,
      ],
    ],
  ]
  w.exercises.forEach((e, pos) => {
    s.push(['INSERT INTO workout_exercises (workout_id, position, exercise_id, note, rest_sec) VALUES (?, ?, ?, ?, ?)', [w.id, pos, e.exId, e.note ?? null, e.rest ?? null]])
    e.sets.forEach((st, i) =>
      s.push([
        `INSERT INTO workout_sets (id, workout_id, exercise_id, exercise_position, set_index, weight_kg, reps, rpe, set_type, is_completed, completed_at, side, duration_sec, distance_km)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [st.id, w.id, e.exId, pos, i, st.kg, st.reps, st.rpe ?? null, SET_TYPE_DB[st.type], st.done ? 1 : 0, st.at ?? null, st.side ?? null, st.sec ?? null, st.km ?? null],
      ]),
    )
  })
  for (const pr of prs)
    s.push([
      `INSERT INTO personal_records (id, user_id, exercise_id, max_weight_kg, max_volume_set, max_reps, estimated_1rm, achieved_at, workout_id, kinds)
       VALUES (?, 'local', ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `${w.id}:${pr.exId}`,
        pr.exId,
        pr.now.maxWeight,
        pr.now.maxVolumeSet,
        pr.now.maxReps,
        Math.round(pr.now.e1rm * 10) / 10,
        w.end ?? w.start,
        w.id,
        pr.kinds.join(','),
      ],
    ])
  return s
}

export const saveWorkout = (w: Workout, prs: PREvent[] = []) => db.tx('main', workoutStmts(w, prs))
/** salvataggio di un allenamento modificato: i suoi record vengono ricalcolati da capo */
export const rewriteWorkout = (w: Workout, prs: PREvent[]) => db.tx('main', [['DELETE FROM personal_records WHERE workout_id = ?', [w.id]], ...workoutStmts(w, prs)])
export const deleteWorkoutDb = (id: string) => db.run('main', 'DELETE FROM workouts WHERE id = ?', [id])

export function templateStmts(r: Routine): [string, Params][] {
  return [
    [
      `INSERT INTO workout_templates (id, user_id, title, notes, created_at, color, icon, activity) VALUES (?, 'local', ?, NULL, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET title = excluded.title, color = excluded.color, icon = excluded.icon, activity = excluded.activity`,
      [r.id, r.name, Date.now(), r.color, r.icon ?? null, r.activity ? JSON.stringify(r.activity) : null],
    ],
    ['DELETE FROM template_exercises WHERE template_id = ?', [r.id]],
    ...r.exercises.map(
      (e, i) =>
        [
          'INSERT INTO template_exercises (template_id, position, exercise_id, target_sets, target_reps, target_sec, target_km, rest_sec) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [r.id, i, e.exId, e.sets, e.reps, e.sec ?? null, e.km ?? null, e.rest ?? null],
        ] as [string, Params],
    ),
  ]
}
export const saveTemplate = (r: Routine) => db.tx('main', templateStmts(r))
export const deleteTemplate = (id: string) => db.run('main', 'DELETE FROM workout_templates WHERE id = ?', [id])

export interface PRRow {
  exercise_id: string
  max_weight_kg: number
  max_volume_set: number
  max_reps: number
  estimated_1rm: number
  achieved_at: number
  kinds: string
}
// ------------------------------------------------------------------ caricamento completo
export async function loadUserData() {
  const [logRows, foodRows, wRows, weRows, sRows, tRows, teRows] = await Promise.all([
    db.all<{ id: string; food_id: string; meal_type: string; amount_grams: number; logged_at: number; log_date: string; slot: string | null }>(
      'main',
      'SELECT id, food_id, meal_type, amount_grams, logged_at, log_date, slot FROM food_logs ORDER BY logged_at',
    ),
    db.all<FoodRow>('main', 'SELECT * FROM foods WHERE id IN (SELECT food_id FROM food_logs) OR is_custom = 1'),
    db.all<{ id: string; template_id: string | null; name: string; start_time: number; end_time: number | null; icon: string | null; photos: string | null; activity: string | null; kcal: number | null; photo_fx: string | null }>(
      'main',
      'SELECT id, template_id, name, start_time, end_time, icon, photos, activity, kcal, photo_fx FROM workouts ORDER BY start_time',
    ),
    db.all<{ workout_id: string; position: number; exercise_id: string; note: string | null; rest_sec: number | null }>(
      'main',
      'SELECT workout_id, position, exercise_id, note, rest_sec FROM workout_exercises ORDER BY workout_id, position',
    ),
    db.all<{
      id: string
      workout_id: string
      exercise_position: number
      set_index: number
      weight_kg: number | null
      reps: number | null
      rpe: number | null
      set_type: string
      is_completed: number
      completed_at: number | null
      side: 'sx' | 'dx' | null
      duration_sec: number | null
      distance_km: number | null
    }>('main', 'SELECT * FROM workout_sets ORDER BY workout_id, exercise_position, set_index'),
    db.all<{ id: string; title: string; color: string | null; created_at: number; icon: string | null; activity: string | null }>(
      'main',
      'SELECT id, title, color, created_at, icon, activity FROM workout_templates ORDER BY created_at',
    ),
    db.all<{ template_id: string; exercise_id: string; target_sets: number; target_reps: number; target_sec: number | null; target_km: number | null; rest_sec: number | null }>(
      'main',
      'SELECT template_id, exercise_id, target_sets, target_reps, target_sec, target_km, rest_sec FROM template_exercises ORDER BY template_id, position',
    ),
  ])
  const foods = new Map(foodRows.map((r) => [r.id, rowToFood(r)]))
  const log: LogEntry[] = []
  for (const r of logRows) {
    const food = foods.get(r.food_id)
    if (food) log.push({ id: r.id, date: r.log_date, meal: MEAL_APP[r.meal_type] ?? 'spuntino', food, grams: r.amount_grams, at: r.logged_at, slot: r.slot ?? undefined })
  }
  const exBy = new Map<string, WExercise[]>()
  for (const r of weRows) {
    const list = exBy.get(r.workout_id) ?? []
    list[r.position] = { id: `${r.workout_id}:${r.position}`, exId: r.exercise_id, sets: [], note: r.note ?? undefined, rest: r.rest_sec ?? undefined }
    exBy.set(r.workout_id, list)
  }
  for (const s of sRows) {
    const e = exBy.get(s.workout_id)?.[s.exercise_position]
    if (e)
      e.sets.push({
        id: s.id,
        kg: s.weight_kg,
        reps: s.reps,
        rpe: s.rpe,
        done: !!s.is_completed,
        type: SET_TYPE_APP[s.set_type] ?? 'n',
        at: s.completed_at ?? undefined,
        side: s.side ?? undefined,
        sec: s.duration_sec ?? undefined,
        km: s.distance_km ?? undefined,
      })
  }
  const workouts: Workout[] = wRows.map((w) => ({
    id: w.id,
    name: w.name,
    start: w.start_time,
    end: w.end_time ?? undefined,
    routineId: w.template_id ?? undefined,
    icon: w.icon ?? undefined,
    photos: safeJson<string[]>(w.photos, []).slice(0, 5),
    photoFx: safeJson<Workout['photoFx']>(w.photo_fx, undefined),
    activity: safeJson<Workout['activity']>(w.activity, undefined),
    kcal: w.kcal ?? undefined,
    exercises: (exBy.get(w.id) ?? []).filter(Boolean),
  }))
  const routines: Routine[] = tRows.map((t) => ({
    id: t.id,
    name: t.title,
    color: t.color ?? '#4f8cff',
    icon: t.icon ?? undefined,
    activity: safeJson<Routine['activity']>(t.activity, undefined),
    exercises: teRows
      .filter((e) => e.template_id === t.id)
      .map((e) => ({ exId: e.exercise_id, sets: e.target_sets, reps: e.target_reps, sec: e.target_sec ?? undefined, km: e.target_km ?? undefined, rest: e.rest_sec ?? undefined })),
  }))
  const custom = foodRows.filter((r) => r.is_custom).map(rowToFood)
  return { log, workouts, routines, custom }
}

/** importa in blocco (migrazione dalla versione localStorage o ripristino backup) */
export async function importAll(d: { log?: LogEntry[]; workouts?: Workout[]; routines?: Routine[] }) {
  const stmts: [string, Params][] = []
  for (const r of d.routines ?? []) stmts.push(...templateStmts(r))
  for (const w of d.workouts ?? []) stmts.push(...workoutStmts(w))
  for (const e of d.log ?? []) stmts.push(...logStmts(e))
  if (stmts.length) await db.tx('main', stmts)
}

/** ripristino di un backup: i dati presenti nel file prendono il posto di quelli sul telefono */
export async function replaceAll(d: { log?: LogEntry[]; workouts?: Workout[]; routines?: Routine[] }) {
  const stmts: [string, Params][] = []
  if (d.log) stmts.push(['DELETE FROM food_logs', []])
  if (d.workouts) stmts.push(['DELETE FROM workouts', []], ['DELETE FROM personal_records', []])
  if (d.routines) stmts.push(['DELETE FROM workout_templates', []])
  for (const r of d.routines ?? []) stmts.push(...templateStmts(r))
  for (const w of d.workouts ?? []) stmts.push(...workoutStmts(w))
  for (const e of d.log ?? []) stmts.push(...logStmts(e))
  if (stmts.length) await db.tx('main', stmts)
}

/** per il backup: gli alimenti creati sul telefono e i preferiti, che altrove non esisterebbero */
export async function backupFoods(favorites: string[]): Promise<Food[]> {
  const own = (await db.all<FoodRow>('main', 'SELECT * FROM foods WHERE is_custom = 1')).map(rowToFood)
  const have = new Set(own.map((f) => f.id))
  return [...own, ...(await foodsByIds(favorites.filter((id) => !have.has(id))))]
}
export const saveFoods = (list: Food[]) => (list.length ? db.tx('main', list.map(upsertFoodStmt)) : Promise.resolve())

/** alimenti per id da tutti i database (preferiti, recenti) */
export async function foodsByIds(ids: string[]): Promise<Food[]> {
  if (!ids.length) return []
  const ph = ids.map(() => '?').join(',')
  const out = new Map<string, Food>()
  for (const name of ['main', 'ref', 'pack'] as const) {
    const rows = await db.all<FoodRow>(name, `SELECT * FROM foods WHERE id IN (${ph})`, ids).catch(() => [])
    for (const r of rows) if (!out.has(r.id)) out.set(r.id, rowToFood(r))
  }
  return ids.map((id) => out.get(id)).filter((f): f is Food => !!f)
}

/** cancella i dati dell'utente (mantiene la cache OFF e il pacchetto) */
export const resetUserData = () =>
  db.tx('main', [
    ['DELETE FROM food_logs', []],
    ['DELETE FROM workouts', []],
    ['DELETE FROM workout_templates', []],
    ['DELETE FROM personal_records', []],
  ])
