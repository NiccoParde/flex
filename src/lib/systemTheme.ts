/** Tema chiaro o scuro del telefono, per chi sceglie di seguirlo. */
import { create } from 'zustand'

const query = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null

export const useSystemDark = create<{ dark: boolean }>(() => ({ dark: query?.matches ?? true }))
const set = (dark: boolean) => useSystemDark.setState({ dark })

/** segue i cambi di tema; restituisce come smettere */
export function watchSystemTheme(): () => void {
  const on = () => set(!!query?.matches)
  on()
  query?.addEventListener('change', on)
  return () => query?.removeEventListener('change', on)
}
