/** ID muscolari standard della mappa SVG (vista frontale / posteriore) */
export const FRONT_MUSCLES = [
  'chest',
  'biceps',
  'abs',
  'obliques',
  'front-delt',
  'side-delt',
  'quadriceps',
  'forearms',
  'traps',
] as const
export const BACK_MUSCLES = [
  'lats',
  'upper-back',
  'rear-delt',
  'triceps',
  'glutes',
  'hamstrings',
  'calves',
  'lower-back',
] as const

export type MuscleId = (typeof FRONT_MUSCLES)[number] | (typeof BACK_MUSCLES)[number]
/** muscolo "primario" speciale per esercizi cardio: non contribuisce alla heatmap */
export type PrimaryMuscle = MuscleId | 'cardio'

export const MUSCLES: MuscleId[] = [...FRONT_MUSCLES, ...BACK_MUSCLES]

export const MUSCLE_IT: Record<PrimaryMuscle, string> = {
  chest: 'Petto',
  biceps: 'Bicipiti',
  abs: 'Addominali',
  obliques: 'Obliqui',
  'front-delt': 'Deltoide ant.',
  'side-delt': 'Deltoide lat.',
  quadriceps: 'Quadricipiti',
  forearms: 'Avambracci',
  traps: 'Trapezio',
  lats: 'Dorsali',
  'upper-back': 'Dorso alto',
  'rear-delt': 'Deltoide post.',
  triceps: 'Tricipiti',
  glutes: 'Glutei',
  hamstrings: 'Femorali',
  calves: 'Polpacci',
  'lower-back': 'Lombari',
  cardio: 'Cardio',
}

/** colori delle iconcine (pallino muscolo) */
export const MUSCLE_COLOR: Record<PrimaryMuscle, string> = {
  chest: '#ff6b5a',
  biceps: '#ff4fa0',
  abs: '#ffd23d',
  obliques: '#f5b82e',
  'front-delt': '#ffa53d',
  'side-delt': '#ff8a3d',
  quadriceps: '#2fd27a',
  forearms: '#c084fc',
  traps: '#8f7bff',
  lats: '#4f8cff',
  'upper-back': '#3d6fe0',
  'rear-delt': '#ffbf73',
  triceps: '#d65cff',
  glutes: '#22c3a6',
  hamstrings: '#1fb36a',
  calves: '#5ad1e6',
  'lower-back': '#7a8cff',
  cardio: '#ff5a5f',
}

/** gruppi per i filtri della libreria */
export const MUSCLE_GROUPS: { id: string; label: string; muscles: PrimaryMuscle[] }[] = [
  { id: 'petto', label: 'Petto', muscles: ['chest'] },
  { id: 'schiena', label: 'Schiena', muscles: ['lats', 'upper-back', 'lower-back', 'traps'] },
  { id: 'spalle', label: 'Spalle', muscles: ['front-delt', 'side-delt', 'rear-delt'] },
  { id: 'braccia', label: 'Braccia', muscles: ['biceps', 'triceps', 'forearms'] },
  { id: 'gambe', label: 'Gambe', muscles: ['quadriceps', 'hamstrings', 'glutes', 'calves'] },
  { id: 'core', label: 'Core', muscles: ['abs', 'obliques'] },
  { id: 'cardio', label: 'Cardio', muscles: ['cardio'] },
]
