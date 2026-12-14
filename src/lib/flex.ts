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

interface FlexNativePlugin {
  appIcon(data: { name?: string }): Promise<{ name: string; supported: boolean }>
  liveEnabled(): Promise<{ enabled: boolean }>
  openAppSettings(): Promise<void>
  workout(data: LiveState): Promise<void>
  setWidgetData(data: WidgetData): Promise<void>
  biometricAvailable(): Promise<{ ok: boolean }>
  biometricAuth(): Promise<{ ok: boolean; cancelled?: boolean }>
  openNotificationSettings(): Promise<void>
}

const Native = isIOS ? registerPlugin<FlexNativePlugin>('FlexNative') : null

export const appIcon = (name?: string) => Native?.appIcon({ name }) ?? Promise.resolve({ name: '', supported: false })
export const liveEnabled = async () => (await Native?.liveEnabled().catch(() => undefined))?.enabled
export const openAppSettings = () => Native?.openAppSettings().catch(() => {})
type LiveState = { session: string; start: number; pausedAt?: number; sets: number; restEnd?: number } | { session?: never }
let liveError = ''
export const getLiveError = () => liveError
export function watchLiveError(change: () => void) {
  window.addEventListener('flex-live-status', change)
  return () => window.removeEventListener('flex-live-status', change)
}
let queue = Promise.resolve()
export function updateLiveActivity(data: LiveState) {
  queue = queue.then(async () => {
    try {
      await Native?.workout(data)
      liveError = ''
    } catch (error) {
      liveError = error instanceof Error ? error.message : 'Attività in tempo reale non disponibile'
    }
    window.dispatchEvent(new Event('flex-live-status'))
  })
}

export const setWidgetData = (d: WidgetData) => Native?.setWidgetData(d).catch(() => {})
export const biometricAvailable = async () => (Native ? (await Native.biometricAvailable().catch(() => ({ ok: false }))).ok : false)
// La prova nelle impostazioni e lo sblocco condividono la stessa finestra di sistema.
let authenticating = false
export async function biometricAuth(): Promise<{ ok: boolean; cancelled?: boolean }> {
  if (!Native || authenticating) return { ok: false }
  authenticating = true
  try {
    return await Native.biometricAuth()
  } catch {
    return { ok: false }
  } finally {
    authenticating = false
  }
}
export const openNotificationSettings = () => Native?.openNotificationSettings().catch(() => {})
