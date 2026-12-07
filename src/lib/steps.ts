/**
 * Passi del telefono. Il conteggio lo fa Android (Recording API, dati solo sul telefono, ultimi 10 giorni);
 * Flex li copia nei suoi dati a ogni apertura, così lo storico cresce nel tempo.
 */
import { create } from 'zustand'
import { readSteps, requestSteps, stepsStatus, type StepsStatus } from './flex'
import { useStore } from '../store'

export const useStepsStatus = create<{ status: StepsStatus | null }>(() => ({ status: null }))

export const stepsOn = (s: StepsStatus | null) => !!s && s.available && s.permission === 'granted'

export async function syncSteps() {
  const status = await stepsStatus()
  useStepsStatus.setState({ status })
  if (stepsOn(status)) {
    const days = await readSteps(10)
    if (days.length) useStore.getState().mergeSteps(days)
  }
  return status
}

/** chiede il permesso "Attività fisica" e avvia il conteggio */
export async function enableSteps() {
  await requestSteps()
  return syncSteps()
}

/** distanza (km) stimata dall'altezza e calorie (kcal) stimate dal peso */
export const stepsKm = (steps: number, heightCm: number) => (steps * heightCm * 0.415) / 100000
export const stepsKcal = (steps: number, heightCm: number, kg: number) => Math.round(stepsKm(steps, heightCm) * kg * 0.53)
