/**
 * Ponte verso il plugin nativo Android "FlexNative" (chiamata in corso, widget, passi, icona, blocco, impostazioni di sistema).
 * Su web ogni funzione è un no-op che restituisce un valore neutro.
 */
import { Capacitor, registerPlugin } from '@capacitor/core'

export const isIOS = Capacitor.getPlatform() === 'ios'
export const isNative = Capacitor.isNativePlatform()

export interface WidgetData {
  /** giorno a cui si riferiscono i dati (YYYY-MM-DD): se non è oggi il widget chiede di aprire l'app */
  date: string
  /** con il blocco privacy i widget non mostrano numeri */
  locked: boolean
  kcalLeft: number
  kcalPct: number
  workouts: number
  workoutGoal: number
  waterMl: number
  protein: number
  proteinGoal: number
  carbs: number
  carbsGoal: number
  fat: number
  fatGoal: number
  steps: number
  stepGoal: number
  colorP: string
  colorC: string
  colorF: string
}

export type WidgetName = 'day' | 'kcal' | 'macro' | 'steps' | 'actions'

export interface StepsStatus {
  /** Google Play services abbastanza recente */
  available: boolean
  permission: 'granted' | 'prompt' | 'denied'
}

interface FlexNativePlugin {
  workout(data: LiveState): Promise<void>
  isInCall(): Promise<{ inCall: boolean }>
  setWidgetData(d: WidgetData): Promise<void>
  pinWidget(o: { name: WidgetName }): Promise<{ ok: boolean }>
  setIcon(o: { name: string }): Promise<void>
  biometricAvailable(): Promise<{ ok: boolean }>
  biometricAuth(): Promise<{ ok: boolean }>
  setSecure(o: { on: boolean }): Promise<void>
  openNotificationSettings(): Promise<void>
  setNotifLevel(o: { level: number }): Promise<void>
  previewNotifSound(o: { level: number }): Promise<void>
  canExactAlarms(): Promise<{ ok: boolean }>
  openExactAlarmSettings(): Promise<void>
  openStore(o: { pkg: string }): Promise<void>
  stepsStatus(): Promise<StepsStatus>
  requestSteps(): Promise<StepsStatus>
  readSteps(o: { days: number }): Promise<{ days: { date: string; steps: number }[] }>
  openAppSettings(): Promise<void>
  usageStatus(): Promise<{ granted: boolean }>
  openUsageAccess(): Promise<void>
  phoneUsage(o: { days: number }): Promise<{ sessions: [number, number][] }>
  systemTheme(): Promise<{ dark: boolean }>
  addListener(event: 'systemTheme', fn: (d: { dark: boolean }) => void): Promise<{ remove: () => Promise<void> }>
}

const Native = isNative ? registerPlugin<FlexNativePlugin>('FlexNative') : null

const Plugin = isIOS ? null : Native

type LiveState = { session: string; start: number; pausedAt?: number; sets: number } | { session?: never }
let queue = Promise.resolve()
export function updateLiveActivity(data: LiveState) {
  queue = queue.then(() => Native?.workout(data)).catch((error) => console.warn('Flex Live', error))
}

/** dice subito se il telefono è in tema scuro e poi a ogni cambio; restituisce come smettere */
export function onSystemTheme(fn: (dark: boolean) => void): () => void {
  if (!Plugin) return () => {}
  void Plugin.systemTheme()
    .then((r) => fn(r.dark))
    .catch(() => {})
  const sub = Plugin.addListener('systemTheme', (r) => fn(r.dark))
  return () => void sub.then((x) => x.remove())
}

export const isInCall = async () => (Plugin ? (await Plugin.isInCall().catch(() => ({ inCall: false }))).inCall : false)
export const setWidgetData = (d: WidgetData) => Native?.setWidgetData(d).catch(() => {})
export const pinWidget = async (name: WidgetName) => (Plugin ? (await Plugin.pinWidget({ name }).catch(() => ({ ok: false }))).ok : false)
/** icona nel launcher (es. "braccio_nero"): Android la cambia quando si esce dall'app */
export const setAppIcon = (name: string) => Plugin?.setIcon({ name }).catch(() => {})
export const biometricAvailable = async () => (Native ? (await Native.biometricAvailable().catch(() => ({ ok: false }))).ok : false)
export const biometricAuth = async () => (Native ? (await Native.biometricAuth().catch(() => ({ ok: false }))).ok : false)
/** impedisce schermate e anteprima nelle app recenti */
export const setSecure = (on: boolean) => Plugin?.setSecure({ on }).catch(() => {})
/** livello delle notifiche Android per un volume tra 0 e 1 (Android non ha un volume per app) */
export const notifLevel = (volume: number) => (volume <= 0.001 ? 0 : volume < 0.34 ? 1 : volume < 0.67 ? 2 : 3)
export const NOTIF_LEVEL_LABEL = ['Muto', 'Basso', 'Medio', 'Alto']
export const setNotifLevel = async (level: number) => {
  await Plugin?.setNotifLevel({ level }).catch(() => {})
}
export const previewNotifSound = (level: number) => void Plugin?.previewNotifSound({ level }).catch(() => {})
export const openNotificationSettings = async () => {
  if (Native) await Native.openNotificationSettings().catch(() => {})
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
/** passi degli ultimi giorni; se la lettura fallisce, elenco vuoto e il motivo */
export async function readSteps(days = 10): Promise<{ days: { date: string; steps: number }[]; error?: string }> {
  if (!Plugin) return { days: [] }
  try {
    return await Plugin.readSteps({ days })
  } catch (e) {
    return { days: [], error: e instanceof Error ? e.message : String(e) }
  }
}
/** accesso ai dati di utilizzo (sonno stimato dal telefono) */
export const usageGranted = async () => (Plugin ? (await Plugin.usageStatus().catch(() => ({ granted: false }))).granted : false)
export const openUsageAccess = async () => {
  if (Plugin) await Plugin.openUsageAccess().catch(() => {})
}
/** periodi di uso del telefono negli ultimi giorni; se la lettura fallisce, elenco vuoto e il motivo */
export async function phoneSessions(days: number): Promise<{ sessions: [number, number][]; error?: string }> {
  if (!Plugin) return { sessions: [] }
  try {
    return await Plugin.phoneUsage({ days })
  } catch (e) {
    return { sessions: [], error: e instanceof Error ? e.message : String(e) }
  }
}

/** scheda di Flex nelle impostazioni di Android (per concedere un permesso negato) */
export const openAppSettings = async () => {
  if (Native) await Native.openAppSettings().catch(() => {})
}
