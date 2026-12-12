/** Tema chiaro o scuro del telefono, per chi sceglie di seguirlo. */
import { create } from 'zustand'
import { isIOS, isNative, onSystemTheme } from './flex'

const query = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null

export const useSystemDark = create<{ dark: boolean }>(() => ({ dark: query?.matches ?? true }))
const set = (dark: boolean) => useSystemDark.setState({ dark })

/** segue i cambi di tema; restituisce come smettere */
export function watchSystemTheme(): () => void {
  // nell'app Android la risposta arriva dal telefono: la WebView, con il tema scuro dell'app, direbbe sempre "scuro"
  if (isNative && !isIOS) return onSystemTheme(set)
  const on = () => set(!!query?.matches)
  on()
  query?.addEventListener('change', on)
  return () => query?.removeEventListener('change', on)
}
