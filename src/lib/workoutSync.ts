import { create } from 'zustand'
import { useStore } from '../store'
import { readHealthWorkouts } from './health'
import { readTcx } from './garminTcx'
import { isGarminWorkout, planWorkouts } from './workoutImport'
import { sportOf } from './sports'

type Mode = 'auto' | 'all' | 'garmin' | 'tcx'
interface Report {
  mode: Mode
  at: number
  found: number
  garmin: number
  added: number
  duplicates: number
  skipped: number
  own: number
  invalid: number
  sources: [string, number][]
}

interface Status {
  busy: boolean
  report?: Report
  error?: string
}
export const useWorkoutSync = create<Status>(() => ({ busy: false }))

// Un'unica coda per il rientro in Flex, il pulsante Importa e il file TCX.
// Due letture in parallelo potrebbero salvare lo stesso UUID due volte nello store.
let pending: Promise<Report | undefined> | undefined
export async function syncWorkouts(request: 'auto' | 'all' | 'garmin' | File): Promise<Report | undefined> {
  if (request === 'auto' && pending) return
  while (pending) await pending
  const mode = typeof request === 'string' ? request : 'tcx'
  async function run() {
    useWorkoutSync.setState({ busy: true, error: undefined })
    let writing = false
    try {
      if (typeof request !== 'string' && request.size > 32 * 1024 * 1024) throw new Error('Il file TCX supera 32 MB. Esporta una singola attività.')
      const batch = typeof request === 'string'
        ? await readHealthWorkouts(mode === 'auto')
        : readTcx(await request.text())
      const state = useStore.getState()
      if (!state.hydrated || !state.onboarded || (mode !== 'tcx' && !state.settings.health) || (mode === 'auto' && !state.settings.garminAuto)) return
      const garmin = batch.workouts.filter(isGarminWorkout)
      const incoming = mode === 'all' ? batch.workouts : garmin
      const plan = planWorkouts(state.workouts, incoming, mode === 'auto' ? state.settings.garminHidden : undefined)
      if (plan.added.length) {
        writing = true
        await state.appendData({ workouts: plan.added.map(w => ({ ...w, icon: sportOf(w.activity!.sport).icon })) })
      }
      const report: Report = {
        mode, at: Date.now(), found: batch.workouts.length, garmin: garmin.length,
        added: plan.added.length, duplicates: plan.duplicates, skipped: plan.skipped,
        own: batch.own, invalid: batch.invalid, sources: [...batch.sources],
      }
      useWorkoutSync.setState({ report })
      return report
    } catch (e) {
      const message = writing ? 'Salvataggio delle attività non riuscito. Controlla lo spazio libero e riprova.'
        : e instanceof Error ? e.message : 'Lettura non riuscita. Riprova con iPhone sbloccato.'
      useWorkoutSync.setState({ error: message, report: undefined })
    } finally {
      useWorkoutSync.setState({ busy: false })
    }
  }
  pending = run()
  try { return await pending } finally { pending = undefined }
}
