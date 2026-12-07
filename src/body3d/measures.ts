import type { MeasureKey, Sex } from '../lib/types'

export type Measures = Record<MeasureKey, number>

export const defaultMeasures = (sex: Sex, weight: number, height: number): Measures => {
  const k = Math.sqrt(weight / (sex === 'm' ? 75 : 60)) * Math.sqrt(height / (sex === 'm' ? 178 : 165))
  const base: Measures =
    sex === 'm'
      ? { collo: 39, spalle: 118, petto: 100, braccio: 34, avambraccio: 29, vita: 84, fianchi: 98, coscia: 57, polpaccio: 38 }
      : { collo: 33, spalle: 102, petto: 90, braccio: 29, avambraccio: 24, vita: 72, fianchi: 98, coscia: 56, polpaccio: 36 }
  return Object.fromEntries(Object.entries(base).map(([key, v]) => [key, Math.round(v * k)])) as Measures
}

