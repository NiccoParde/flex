/**
 * Recupero tra le serie. Sta fuori dalla schermata dell'allenamento: continua anche se la si riduce
 * (e si ritrova riaprendo l'app), con il suono a schermo acceso e la notifica quando Flex è in secondo piano.
 */
import { useEffect } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useStore } from '../store'
import { success } from './native'
import { cancelRestEnd, canNotify, scheduleRestEnd } from './notify'
import { playSound } from './sound'

type Update = number | null | ((x: number | null) => number | null)

interface Rest {
  /** istante in cui finisce */
  end: number | null
  /** durata scelta, per la barra */
  total: number
  /** millisecondi che restavano quando l'allenamento è andato in pausa */
  frozen: number | null
  setEnd: (end: Update) => void
  setTotal: (total: number | ((x: number) => number)) => void
  clear: () => void
}

export const useRest = create<Rest>()(
  persist(
    (set) => ({
      end: null,
      total: 60,
      frozen: null,
      setEnd: (end) => set((s) => ({ end: typeof end === 'function' ? end(s.end) : end })),
      setTotal: (total) => set((s) => ({ total: typeof total === 'function' ? total(s.total) : total })),
      clear: () => set((s) => (s.end == null && s.frozen == null ? s : { end: null, frozen: null })),
    }),
    { name: 'flex-rest' },
  ),
)

const alarm = () => {
  success()
  playSound('rest')
}

/** avvisi del recupero e del cronometro delle serie: si attiva una volta sola, nell'app */
export function useRestAlerts() {
  const end = useRest((r) => r.end)
  const notifRest = useStore((s) => s.settings.notif.rest)
  const hydrated = useStore((s) => s.hydrated)
  const running = useStore((s) => !!s.active)
  const paused = useStore((s) => !!s.active?.pausedAt)

  // finito o annullato l'allenamento, non resta nessun recupero
  useEffect(() => {
    if (hydrated && !running) useRest.getState().clear()
  }, [hydrated, running])

  // avviso di fine recupero anche con l'app in secondo piano (+1 s: in primo piano ci pensa il timer)
  useEffect(() => {
    if (!hydrated) return
    if (end && notifRest) void scheduleRestEnd(Math.max(1, Math.round((end - Date.now()) / 1000)) + 1)
    else void cancelRestEnd()
  }, [end, notifRest, hydrated])

  // fine del recupero con l'app aperta
  useEffect(() => {
    if (!end) return
    const finish = () => {
      // a schermo spento avvisa la notifica: toglierla adesso la farebbe sparire
      if (document.hidden && canNotify && useStore.getState().settings.notif.rest) return
      // riaprendo molto dopo non si suona più
      if (Date.now() - end < 3000) alarm()
      useRest.getState().setEnd(null)
    }
    const back = () => {
      if (!document.hidden && Date.now() >= end) finish()
    }
    const t = setTimeout(finish, Math.max(0, end - Date.now()))
    document.addEventListener('visibilitychange', back)
    return () => {
      clearTimeout(t)
      document.removeEventListener('visibilitychange', back)
    }
  }, [end])

  // in pausa il recupero si ferma e riparte da dove era
  useEffect(() => {
    if (!hydrated) return
    const r = useRest.getState()
    if (paused && r.end) useRest.setState({ end: null, frozen: Math.max(0, r.end - Date.now()) })
    else if (!paused && r.frozen != null) useRest.setState({ end: Date.now() + r.frozen, frozen: null })
  }, [paused, hydrated])

  // il cronometro della serie ha raggiunto il tempo previsto: suono e vibrazione
  const goalAt = useStore((s) => {
    const set = s.active?.exercises.flatMap((e) => e.sets).find((x) => x.t0 != null)
    return set?.sec && !s.active?.pausedAt ? set.t0! + set.sec * 1000 : null
  })
  useEffect(() => {
    if (!goalAt || goalAt <= Date.now()) return
    const t = setTimeout(alarm, goalAt - Date.now())
    return () => clearTimeout(t)
  }, [goalAt])
}
