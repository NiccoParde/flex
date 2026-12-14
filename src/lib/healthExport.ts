import type { BodyEntry, Workout } from './types'

interface Day {
  date: string
  body?: BodyEntry
  meals: { kcal: number; p: number; c: number; f: number }
  water: number
  sleep: number
  wake: string
  workouts: Workout[]
}

export interface ExportRow {
  id: string
  kind: string
  start: number
  end: number
  value?: number
  sport?: string
  label: string
}

export function exportRows(day: Day, now = Date.now()): ExportRow[] {
  const { date, body, meals } = day
  const midnight = new Date(date + 'T00:00:00')
  if (!Number.isFinite(+midnight) || +midnight > now) return []
  const stamp = Math.min(now, +new Date(date + 'T12:00:00'))
  const rows: ExportRow[] = []
  function add(kind: string, label: string, value: number | undefined, unit: string) {
    if (!value || !Number.isFinite(value) || value <= 0) return
    const rounded = Math.round(value * 100) / 100
    if (rounded) rows.push({ id: date, kind, value: rounded, start: stamp, end: stamp,
      label: label + ' · ' + rounded.toLocaleString('it-IT') + ' ' + unit })
  }
  if (body?.date === date) {
    if (body.weight !== body.fromHealth?.weight) add('weight', 'Peso', body.weight, 'kg')
    if (body.bf !== body.fromHealth?.bf) add('fat', 'Massa grassa', body.bf, '%')
  }
  add('water', 'Acqua', day.water, 'ml')
  add('energy', 'Energia alimentare', meals.kcal, 'kcal')
  add('protein', 'Proteine', meals.p, 'g')
  add('carbs', 'Carboidrati', meals.c, 'g')
  add('lipids', 'Grassi', meals.f, 'g')
  const wake = +new Date(date + 'T' + day.wake)
  if (day.sleep > 0 && day.sleep <= 24 && wake <= now && wake >= +midnight) {
    rows.push({ id: date, kind: 'sleep', start: wake - day.sleep * 3600000, end: wake,
      label: 'Sonno · ' + day.sleep + ' h · risveglio ' + day.wake })
  }
  const tomorrow = new Date(midnight)
  tomorrow.setDate(midnight.getDate() + 1)
  for (const w of day.workouts) {
    // Gli identificativi di importazione restano disponibili anche dopo il ripristino da SQLite.
    if (/^(health|garmin)-/.test(w.id)) continue
    if (!w.end || w.start < +midnight || w.start >= +tomorrow || w.end > now || w.end <= w.start) continue
    rows.push({ id: w.id, kind: 'workout', start: w.start, end: w.end, sport: w.activity?.sport ?? 'pesi',
      label: w.name + ' · ' + Math.round((w.end - w.start) / 60000) + ' min' })
  }
  return rows
}
