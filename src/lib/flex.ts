/**
 * Ponte verso il plugin nativo Android "FlexNative" (chiamata in corso, widget, passi, impostazioni di sistema).
 * Su web ogni funzione è un no-op che restituisce un valore neutro.
 */
import { Capacitor, registerPlugin } from '@capacitor/core'

export const isNative = Capacitor.isNativePlatform()

export interface WidgetData {
  /** giorno a cui si riferiscono i dati (YYYY-MM-DD): se non è oggi il widget chiede di aprire l'app */
  date: string
  kcalLeft: number
  kcalPct: number
  workouts: number
  workoutGoal: number
  waterMl: number
  protein: number
}

export interface StepsStatus {
  /** Google Play services abbastanza recente */
  available: boolean
  permission: 'granted' | 'prompt' | 'denied'
}

interface FlexNativePlugin {
  isInCall(): Promise<{ inCall: boolean }>
  setWidgetData(d: WidgetData): Promise<void>
  pinWidget(): Promise<{ ok: boolean }>
  openNotificationSettings(): Promise<void>
  canExactAlarms(): Promise<{ ok: boolean }>
  openExactAlarmSettings(): Promise<void>
  openStore(o: { pkg: string }): Promise<void>
  stepsStatus(): Promise<StepsStatus>
  requestSteps(): Promise<StepsStatus>
  readSteps(o: { days: number }): Promise<{ days: { date: string; steps: number }[] }>
  openAppSettings(): Promise<void>
}

const Plugin = isNative ? registerPlugin<FlexNativePlugin>('FlexNative') : null

export const isInCall = async () => (Plugin ? (await Plugin.isInCall().catch(() => ({ inCall: false }))).inCall : false)
export const setWidgetData = (d: WidgetData) => Plugin?.setWidgetData(d).catch(() => {})
export const pinWidget = async () => (Plugin ? (await Plugin.pinWidget().catch(() => ({ ok: false }))).ok : false)
export const openNotificationSettings = async () => {
  if (Plugin) await Plugin.openNotificationSettings().catch(() => {})
}
/** false se Android nega gli allarmi precisi (i promemoria possono arrivare in ritardo) */
export const canExactAlarms = async () => (Plugin ? (await Plugin.canExactAlarms().catch(() => ({ ok: true }))).ok : true)
export const openExactAlarmSettings = async () => {
  if (Plugin) await Plugin.openExactAlarmSettings().catch(() => {})
}
export const openStore = async (pkg: string) => {
  if (Plugin) await Plugin.openStore({ pkg }).catch(() => {})
}

const NO_STEPS: StepsStatus = { available: false, permission: 'denied' }
export const stepsStatus = async (): Promise<StepsStatus> => (Plugin ? Plugin.stepsStatus().catch(() => NO_STEPS) : NO_STEPS)
export const requestSteps = async (): Promise<StepsStatus> => (Plugin ? Plugin.requestSteps().catch(() => NO_STEPS) : NO_STEPS)
/** passi degli ultimi giorni; elenco vuoto se il conteggio non è attivo */
export const readSteps = async (days = 10) => (Plugin ? (await Plugin.readSteps({ days }).catch(() => ({ days: [] }))).days : [])
/** scheda di Flex nelle impostazioni di Android (per concedere un permesso negato) */
export const openAppSettings = async () => {
  if (Plugin) await Plugin.openAppSettings().catch(() => {})
}
