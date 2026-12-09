/**
 * Sonno in automatico, stimato dal telefono: la notte è il periodo più lungo in cui resta inattivo.
 * Serve "Accesso ai dati di utilizzo"; si usano solo gli istanti di inizio e fine uso, tutto sul dispositivo.
 * Un valore scritto a mano o arrivato da Health Connect ha sempre la precedenza (store.applySleepEstimates).
 */
import { create } from 'zustand'
import { dayKey } from './calc'
import { isNative, phoneSessions, usageGranted } from './flex'
import { useStore } from '../store'

/** periodo di uso del telefono: [inizio, fine] in millisecondi */
export type Session = [start: number, end: number]

export interface Night {
  /** giorno del risveglio */
  date: string
  hours: number
  from: number
  to: number
}

const MIN = 60_000
const HOUR = 60 * MIN

const at = (day: Date, offset: number, hour: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + offset, hour).getTime()

/**
 * Notti degli ultimi `days` giorni. Per il risveglio del giorno D si guardano le pause tra un uso e l'altro
 * dalle 20 di D−1 alle 16 di D. Non interrompono la notte (la loro durata però non conta) un controllo del
 * telefono sotto i 10 minuti tra mezzanotte e le 5 e un risveglio sotto un'ora tra le 2 e le 5. Vale la pausa
 * più lunga che copre almeno 90 minuti tra mezzanotte e le 5, di 3–13 ore: oltre, il telefono è rimasto
 * semplicemente fermo.
 */
export function nightsFromSessions(sessions: Session[], now: number, days = 7): Night[] {
  const list = [...sessions].sort((a, b) => a[0] - b[0])
  // pause tra un periodo e il successivo: senza un uso prima e dopo non si sa quando sono iniziate o finite
  const gaps: Session[] = []
  let end = list[0]?.[1] ?? 0
  for (let i = 1; i < list.length; i++) {
    if (list[i][0] > end) gaps.push([end, list[i][0]])
    end = Math.max(end, list[i][1])
  }

  const out: Night[] = []
  const today = new Date(now)
  for (let d = days - 1; d >= 0; d--) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - d)
    const evening = at(day, -1, 20)
    const midnight = at(day, 0, 0)
    const dawn = at(day, 0, 5)
    const deep = at(day, 0, 2)
    const latest = at(day, 0, 16)
    // pause consecutive separate da un breve controllo notturno: una sola notte
    const blocks: { from: number; to: number; awake: number }[] = []
    for (const [from, to] of gaps) {
      const prev = blocks[blocks.length - 1]
      const awake = prev ? from - prev.to : Infinity
      const limit = !prev || prev.to < midnight || prev.to >= dawn ? 0 : prev.to >= deep ? 60 * MIN : 10 * MIN
      if (prev && awake < limit && prev.to - prev.from >= 20 * MIN && to - from >= 20 * MIN) {
        prev.to = to
        prev.awake += awake
      } else blocks.push({ from, to, awake: 0 })
    }
    let best: Night | null = null
    for (const b of blocks) {
      if (Math.min(b.to, dawn) - Math.max(b.from, midnight) < 90 * MIN) continue
      if (b.to > latest || b.to - b.from > 15 * HOUR) continue
      const from = Math.max(b.from, evening)
      const ms = b.to - from - b.awake
      if (ms < 3 * HOUR || ms > 13 * HOUR) continue
      const hours = Math.round((ms / HOUR) * 10) / 10
      if (!best || hours > best.hours) best = { date: dayKey(day), hours, from, to: b.to }
    }
    if (best) out.push(best)
  }
  return out
}

export const useSleepStatus = create<{ granted: boolean | null; error?: string }>(() => ({ granted: null }))

/** legge l'uso del telefono e aggiorna le notti stimate; non fa nulla se la registrazione è spenta */
export async function syncPhoneSleep() {
  if (!isNative || !useStore.getState().settings.sleepPhone) return
  const granted = await usageGranted()
  useSleepStatus.setState({ granted, error: undefined })
  if (!granted) return
  const r = await phoneSessions(8)
  useSleepStatus.setState({ error: r.error })
  useStore.getState().applySleepEstimates(nightsFromSessions(r.sessions, Date.now()))
}
