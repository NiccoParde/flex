export type Sex = 'm' | 'f'
export type Goal = 'cut' | 'maintain' | 'bulk'

export interface Profile {
  name: string
  sex: Sex
  birthYear: number
  height: number // cm
  weight: number // kg (iniziale)
  activity: number // moltiplicatore PAL
  goal: Goal
  rate: number // kg/settimana
  /** foto profilo (data URL jpeg quadrata) */
  photo?: string
  goalWeight?: number
  /** calcolo "preciso" del fabbisogno: passi, lavoro e allenamenti al posto del livello generico */
  precise?: boolean
  job?: 'seduto' | 'in piedi' | 'attivo'
  /** passi medi al giorno */
  steps?: number
  /** allenamenti a settimana */
  trainDays?: number
  experience?: 'principiante' | 'intermedio' | 'avanzato'
  /** ore di sonno medie */
  sleep?: number
  diet?: 'onnivora' | 'vegetariana' | 'vegana' | 'pescetariana'
  /** intolleranze / alimenti da evitare: lattosio, glutine, uova, pesce, secca */
  avoid?: string[]
  /** profilo d'uso: adatta gli obiettivi senza toccare lo storico */
  mode?: PlanMode
  /** dispendio giornaliero al posto della formula: ricavato dai dati reali o scritto a mano */
  tdeeOverride?: number
  tdeeSource?: 'manuale' | 'misurato'
}

export type PlanMode = 'standard' | 'viaggio' | 'infortunio'

export interface Targets {
  kcal: number
  p: number
  c: number
  f: number
  fib: number
  sug: number
  salt: number
  water: number // ml
}

/** Valori nutrizionali per 100 g (o per porzione se usato come totale) */
export interface Nutr {
  kcal: number
  p: number
  c: number
  f: number
  fib?: number
  sug?: number
  sat?: number
  salt?: number
}

export interface Portion {
  label: string
  g: number
}

export interface Food {
  id: string
  name: string
  brand?: string
  /** non più usato (le icone sono delle categorie); resta per compatibilità con i dati salvati */
  emoji?: string
  /** ID categoria (vedi lib/cats.ts) */
  cat?: string
  per100: Nutr
  portions: Portion[]
  /** crea = alimenti generici curati (rif. CREA), usda = USDA FoodData Central tradotti, off = Open Food Facts */
  source: 'crea' | 'usda' | 'off' | 'custom'
  aliases?: string
  barcode?: string
  image?: string
  nutriscore?: string
}

export type Meal = 'colazione' | 'pranzo' | 'spuntino' | 'cena'

export interface LogEntry {
  id: string
  date: string // YYYY-MM-DD
  meal: Meal
  food: Food
  grams: number
  at: number
  /** pasto a cui appartiene (id di un MealSlot); se manca vale il pasto predefinito `meal` */
  slot?: string
}

/** Un pasto della giornata: tipo + orario. I quattro predefiniti hanno id = tipo; se ne possono aggiungere altri. */
export interface MealSlot {
  id: string
  type: Meal
  /** HH:MM */
  time: string
}

export type SetType = 'n' | 'w' | 'd' | 'f' // normale, riscaldamento, drop, cedimento

export interface WSet {
  id: string
  kg: number | null
  reps: number | null
  /** durata in secondi (esercizi a tempo e a distanza) */
  sec?: number | null
  /** distanza in km (esercizi a distanza) */
  km?: number | null
  /** istante di avvio del cronometro della serie, mentre sta contando */
  t0?: number
  done: boolean
  type: SetType
  /** sforzo percepito 1-10 (opzionale) */
  rpe?: number | null
  /** istante in cui la serie è stata completata (per il ritmo dell'allenamento) */
  at?: number
  /** lato, per gli esercizi eseguiti con un braccio o una gamba alla volta */
  side?: 'sx' | 'dx'
}

export interface WExercise {
  id: string
  exId: string
  sets: WSet[]
  note?: string
  /** recupero di questo esercizio in secondi (0 = nessuno); senza vale quello delle impostazioni */
  rest?: number
}

/** attività di cardio o sport registrata a durata, senza serie */
export interface Activity {
  /** id della disciplina (lib/sports.ts) */
  sport: string
  /** 0 leggera, 1 media, 2 intensa */
  effort: 0 | 1 | 2
  /** distanza in km, se indicata */
  km?: number
  /** calorie stimate al momento del salvataggio */
  kcal: number
  /** Inclusa nel JSON dell'attività, anche dopo aver riaperto SQLite. */
  origin?: { name: string; sourceId?: string; seconds?: number }
}

export interface Workout {
  id: string
  name: string
  /** presente per cardio e sport: la sessione non ha esercizi */
  activity?: Activity
  /** calorie scritte a mano, al posto della stima */
  kcal?: number
  start: number
  end?: number
  exercises: WExercise[]
  routineId?: string
  /** ID icona (ui/workout-icons) */
  icon?: string
  /** foto (data URL JPEG), massimo 5 */
  photos?: string[]
  /** risultati da mostrare sopra le foto (chiave: photoKey); la foto salvata resta pulita */
  photoFx?: Record<string, PhotoStat[]>
  /** istante in cui è stato messo in pausa (solo allenamento in corso) */
  pausedAt?: number
  /** millisecondi totali di pausa già trascorsi (solo allenamento in corso) */
  pausedMs?: number
}

/** routine di cardio o sport: i valori proposti quando si registra la sessione */
export interface RoutineActivity {
  sport: string
  effort: Activity['effort']
  minutes: number
  km?: number
  /** calorie scritte a mano; senza, si stimano */
  kcal?: number
}

export interface Routine {
  /** presente per cardio e sport: la routine non ha esercizi */
  activity?: RoutineActivity
  id: string
  name: string
  color: string
  icon?: string
  exercises: RoutineExercise[]
}

export interface RoutineExercise {
  exId: string
  sets: number
  reps: number
  /** obiettivi per gli esercizi a tempo (secondi) e a distanza (km) */
  sec?: number
  km?: number
  /** recupero di questo esercizio in secondi (0 = nessuno); senza vale quello delle impostazioni */
  rest?: number
}

export const MEASURES = [
  'collo',
  'spalle',
  'petto',
  'braccio',
  'avambraccio',
  'vita',
  'fianchi',
  'coscia',
  'polpaccio',
] as const
export type MeasureKey = (typeof MEASURES)[number]

/** Composizione corporea inserita a mano (bilancia impedenziometrica, plicometro, DEXA…) */
export interface BodyComp {
  /** massa muscolare scheletrica, kg */
  muscle?: number
  /** acqua corporea, % */
  water?: number
  /** massa ossea, kg */
  bone?: number
  /** grasso viscerale, livello 1-30 */
  visceral?: number
  /** metabolismo basale misurato, kcal */
  bmr?: number
}

/** misure che si possono prendere separatamente a sinistra e a destra */
export const SIDE_MEASURES = ['braccio', 'avambraccio', 'coscia', 'polpaccio'] as const
export type SideMeasure = (typeof SIDE_MEASURES)[number]
export type SideKey = `${SideMeasure}_${'sx' | 'dx'}`

/** cosa mostrare sopra una foto dell'allenamento */
export type PhotoStat = 'name' | 'date' | 'duration' | 'volume' | 'sets' | 'records' | 'exercises' | 'muscles'

export interface BodyEntry {
  fromHealth?: { weight?: number; bf?: number }
  id: string
  date: string
  weight?: number
  /** massa grassa, % */
  bf?: number
  comp?: BodyComp
  m: Partial<Record<MeasureKey, number>>
  /** circonferenze separate per lato (cm) */
  sides?: Partial<Record<SideKey, number>>
  /** foto della registrazione (id in lib/media) */
  photos?: string[]
}

/** Esercizio della libreria (tabella `exercises`) */
export interface Exercise {
  id: string
  /** nome italiano (o inglese se non traducibile in modo affidabile) */
  name: string
  nameEn?: string
  /** famiglia di attrezzo: Bilanciere, Manubri, Macchina, Cavi, Corpo libero… */
  category: string
  equipment: string | null
  /** un solo muscolo primario (ID della heatmap) */
  primaryMuscles: string[]
  secondaryMuscles: string[]
  instructions: string[]
  /** fotogrammi (pubblico dominio) relativi a IMG_BASE */
  images: string[]
  /** GIF/animazione locale o remota, se disponibile con licenza compatibile */
  animation?: string | null
  popularity?: number
  custom?: boolean
  /** come si misura: peso e ripetizioni, solo ripetizioni, durata, peso e durata, distanza (vedi lib/measure.ts) */
  measure?: 'reps' | 'count' | 'time' | 'load' | 'distance'
  /** altre parole con cui trovarlo nella ricerca */
  alias?: string
}
