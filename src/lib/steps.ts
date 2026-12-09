/**
 * Passi. Due origini, per ogni giorno si tiene il valore più alto:
 * - il contapassi del telefono (Recording API di Android: dati solo sul telefono, ultimi 10 giorni, conta
 *   da quando viene attivato);
 * - Health Connect, se collegato (orologi e altre app).
 * Flex li copia nei suoi dati a ogni apertura e ritorno nell'app, così lo storico cresce nel tempo.
 */
import { create } from 'zustand'
import { isNative, readSteps, requestSteps, stepsStatus, type StepsStatus } from './flex'
import { connectHealth, healthStepsAllowed, readHealthSteps } from './health'
import { useStore } from '../store'

interface StepsState {
  status: StepsStatus | null
  /** motivo dell'ultima lettura fallita del contapassi del telefono */
  error?: string
  /** Health Connect: non collegato, permesso mancante, lettura riuscita o fallita */
  hc?: 'off' | 'denied' | 'ok' | 'error'
}

export const useStepsStatus = create<StepsState>(() => ({ status: null }))

export const stepsOn = (s: StepsStatus | null) => !!s && s.available && s.permission === 'granted'

let hcAt = 0

async function syncHealthSteps(force = false) {
  if (!useStore.getState().settings.health) return useStepsStatus.setState({ hc: 'off' })
  // la schermata Passi rilegge spesso: a Health Connect si chiede al massimo una volta al minuto
  if (!force && Date.now() - hcAt < 60_000) return
  hcAt = Date.now()
  try {
    if (!(await healthStepsAllowed())) return useStepsStatus.setState({ hc: 'denied' })
    const byDay = await readHealthSteps(7)
    useStore.getState().mergeSteps(Object.entries(byDay).map(([date, steps]) => ({ date, steps })))
    useStepsStatus.setState({ hc: 'ok' })
  } catch {
    useStepsStatus.setState({ hc: 'error' })
  }
}

export async function syncSteps() {
  const status = await stepsStatus()
  useStepsStatus.setState({ status })
  if (stepsOn(status)) {
    const r = await readSteps(10)
    useStepsStatus.setState({ error: r.error })
    if (r.days.length) useStore.getState().mergeSteps(r.days)
  }
  if (isNative) await syncHealthSteps()
  return status
}

/** collega Health Connect (o ne richiede i permessi mancanti) e rilegge subito i passi */
export async function connectHealthSteps() {
  const r = await connectHealth()
  if (r.ok) {
    useStore.getState().setSettings({ health: true })
    await syncHealthSteps(true)
  }
  return r
}

/** chiede il permesso "Attività fisica" e avvia il conteggio */
export async function enableSteps() {
  await requestSteps()
  return syncSteps()
}

/** distanza (km) stimata dall'altezza e calorie (kcal) stimate dal peso */
export const stepsKm = (steps: number, heightCm: number) => (steps * heightCm * 0.415) / 100000
export const stepsKcal = (steps: number, heightCm: number, kg: number) => Math.round(stepsKm(steps, heightCm) * kg * 0.53)
