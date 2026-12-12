import { create } from 'zustand'
import { connectHealth, readHealthSteps } from './health'
import { useStore } from '../store'

interface StepsState {
  /** Salute: connessione disattivata, lettura riuscita o fallita */
  hc?: 'off' | 'ok' | 'error'
}

export const useStepsStatus = create<StepsState>(() => ({}))

let hcAt = 0

export async function syncSteps(force = false) {
  if (!useStore.getState().settings.health) return useStepsStatus.setState({ hc: 'off' })
  // la schermata Passi rilegge spesso: a Salute si chiede al massimo una volta al minuto
  if (!force && Date.now() - hcAt < 60_000) return
  hcAt = Date.now()
  try {
    const byDay = await readHealthSteps(7)
    useStore.getState().mergeSteps(Object.entries(byDay).map(([date, steps]) => ({ date, steps })))
    useStepsStatus.setState({ hc: 'ok' })
  } catch {
    useStepsStatus.setState({ hc: 'error' })
  }
}

/** collega Salute (o ne richiede i permessi mancanti) e rilegge subito i passi */
export async function connectHealthSteps() {
  const r = await connectHealth()
  if (r.ok) {
    useStore.getState().setSettings({ health: true })
    await syncSteps(true)
  }
  return r
}

/** distanza (km) stimata dall'altezza e calorie (kcal) stimate dal peso */
export const stepsKm = (steps: number, heightCm: number) => (steps * heightCm * 0.415) / 100000
export const stepsKcal = (steps: number, heightCm: number, kg: number) => Math.round(stepsKm(steps, heightCm) * kg * 0.53)
