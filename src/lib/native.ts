import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'

const native = Capacitor.isNativePlatform()
let hapticsOn = true
export const setHaptics = (on: boolean) => {
  hapticsOn = on
}

export const tap = () => {
  if (!hapticsOn) return
  if (native) Haptics.impact({ style: ImpactStyle.Light }).catch(() => {})
  else navigator.vibrate?.(8)
}
export const thud = () => {
  if (!hapticsOn) return
  if (native) Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {})
  else navigator.vibrate?.(15)
}
export const success = () => {
  if (!hapticsOn) return
  if (native) Haptics.notification({ type: NotificationType.Success }).catch(() => {})
  else navigator.vibrate?.([10, 40, 10])
}

/** barre di sistema: seguono lo sfondo del tema (icone scure sui temi chiari) */
export function setBarColor(color: string, light = false) {
  if (!native) return
  void SystemBars.setStyle({ style: light ? SystemBarsStyle.Light : SystemBarsStyle.Dark }).catch(() => {})
  void import('@capacitor/status-bar').then(({ StatusBar }) => StatusBar.setBackgroundColor({ color }).catch(() => {}))
}

export async function setupNative() {
  if (!native) return
  const { SplashScreen } = await import('@capacitor/splash-screen')
  SplashScreen.hide().catch(() => {})
}
