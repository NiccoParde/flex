import type { Clip } from './body-paths'

/** altezza del disegno, larghezza 100: la vista posteriore arriva fino a 220 */
export const FIGURE_H = 222

/** rettangoli di ritaglio per dividere deltoidi e trapezio (coordinate viewBox 0 0 100 200) */
export const CLIPS: Record<Clip, [number, number, number, number][]> = {
  dInner: [[24.2, 0, 51.6, 200]],
  dOuter: [
    [0, 0, 24.2, 200],
    [75.8, 0, 24.2, 200],
  ],
  bInner: [[21.5, 0, 57, 200]],
  bOuter: [
    [0, 0, 21.5, 200],
    [78.5, 0, 21.5, 200],
  ],
  tTop: [[0, 0, 100, 40]],
  tBottom: [[0, 40, 100, 160]],
}
