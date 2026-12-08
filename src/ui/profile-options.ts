/** Scelte sulla persona, uguali nel primo avvio e nel profilo. */
export const JOBS = [
  { v: 'seduto', label: 'Seduto' },
  { v: 'in piedi', label: 'In piedi' },
  { v: 'attivo', label: 'Fisico' },
] as const satisfies readonly { v: string; label: string }[]

export const EXPERIENCE = [
  { v: 'principiante', label: 'Principiante' },
  { v: 'intermedio', label: 'Intermedio' },
  { v: 'avanzato', label: 'Avanzato' },
] as const satisfies readonly { v: string; label: string }[]

export const DIETS = [
  { v: 'onnivora', label: 'Onnivora' },
  { v: 'vegetariana', label: 'Vegetariana' },
  { v: 'vegana', label: 'Vegana' },
  { v: 'pescetariana', label: 'Pescetariana' },
] as const satisfies readonly { v: string; label: string }[]

export const AVOID = [
  { v: 'lattosio', label: 'Lattosio' },
  { v: 'glutine', label: 'Glutine' },
  { v: 'uova', label: 'Uova' },
  { v: 'pesce', label: 'Pesce' },
  { v: 'frutta secca', label: 'Frutta secca' },
  { v: 'soia', label: 'Soia' },
] as const satisfies readonly { v: string; label: string }[]
