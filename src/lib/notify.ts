import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import type { NotifSettings } from './theme'

const native = Capacitor.isNativePlatform()
const ID_REST = 2
const ID_MEAL = 1000 // +1..4
const ID_WATER = 1100 // +0..12
const ID_WEIGH = 1200
const ID_TRAIN = 1300 // +0..6
export const ID_SUMMARY = 1400 // +1 mensile, +2 annuale

export const canNotify = native

/*
 * ATTENZIONE: un plugin Capacitor non va mai restituito da una funzione async né passato ad `await`.
 * Il proxy risponde anche a `.then`, quindi JavaScript lo scambia per una Promise e l'attesa non
 * finisce mai: fino alla 1.3 per questo notifiche e Salute non funzionavano sul telefono.
 */
const ln = LocalNotifications

/** chiamata quando il permesso passa a "concesso": chi la registra ripianifica i promemoria */
let ready: (() => void) | undefined
export const onNotifReady = (f: () => void) => {
  ready = f
}

export type NotifStatus = 'granted' | 'denied' | 'prompt' | 'unsupported'

export async function notifStatus(): Promise<NotifStatus> {
  if (!native) return 'unsupported'
  try {
    const d = (await ln.checkPermissions()).display
    return d === 'granted' ? 'granted' : d === 'denied' ? 'denied' : 'prompt'
  } catch {
    return 'denied'
  }
}

/** Chiede il permesso; restituisce lo stato dopo la richiesta. */
export async function requestNotif(): Promise<NotifStatus> {
  if (!native) return 'unsupported'
  try {
    const cur = (await ln.checkPermissions()).display
    if (cur === 'granted') return 'granted'
    const p = await ln.requestPermissions()
    if (p.display === 'granted') {
      ready?.()
      return 'granted'
    }
    return p.display === 'denied' ? 'denied' : 'prompt'
  } catch {
    return 'denied'
  }
}

async function granted() {
  return (await notifStatus()) === 'granted'
}

/* ── fine recupero ── */

export async function scheduleRestEnd(sec: number, next?: string) {
  if (!(await granted())) return
  await ln
    .schedule({
      notifications: [
        {
          id: ID_REST,
          title: 'Recupero terminato',
          body: next ? `Prossima serie: ${next}` : 'Puoi iniziare la serie successiva',
          schedule: { at: new Date(Date.now() + sec * 1000) },
        },
      ],
    })
    .catch(() => {})
}

export async function cancelRestEnd() {
  if (!native) return
  await ln.cancel({ notifications: [{ id: ID_REST }] }).catch(() => {})
}

/** apre l'app al riepilogo toccato: 0 = settimana, 1 = mese, 2 = anno */
export function onSummaryTap(open: (kind: number) => void) {
  if (!native) return () => {}
  const sub = ln.addListener('localNotificationActionPerformed', (e) => {
    const kind = e.notification.id - ID_SUMMARY
    if (kind >= 0 && kind <= 2) open(kind)
  })
  return () => void sub.then((x) => x.remove())
}

/* ── obiettivi ── */

let medalSeq = 0
export async function notifyMedal(title: string, body: string) {
  if (!(await granted())) return
  await ln.schedule({ notifications: [{ id: 2000 + (medalSeq++ % 50), title, body }] }).catch(() => {})
}

/* ── promemoria ricorrenti ── */

const hm = (s: string) => {
  const [h, m] = s.split(':').map(Number)
  return { hour: Number.isFinite(h) ? h : 8, minute: Number.isFinite(m) ? m : 0 }
}

const MEAL_MSG: Record<string, string> = {
  colazione: 'Registra la colazione',
  pranzo: 'Registra il pranzo',
  spuntino: 'Registra lo spuntino',
  cena: 'Registra la cena e completa il diario di oggi',
}

/** Ricrea tutti i promemoria in base alle impostazioni (chiamare ad ogni modifica e all'avvio). */
export async function syncReminders(n: NotifSettings, rest = false): Promise<{ ok: boolean; count: number; error?: string }> {
  if (!native) return { ok: false, count: 0 }
  const ids = [
    ...[1, 2, 3, 4].map((i) => ({ id: ID_MEAL + i })),
    ...Array.from({ length: 13 }, (_, i) => ({ id: ID_WATER + i })),
    { id: ID_WEIGH },
    ...Array.from({ length: 7 }, (_, i) => ({ id: ID_TRAIN + i })),
    ...[0, 1, 2].map((i) => ({ id: ID_SUMMARY + i })),
  ]
  await ln.cancel({ notifications: ids }).catch(() => {})
  if (!(await granted())) return { ok: false, count: 0, error: 'permesso mancante' }
  const list: Parameters<typeof ln.schedule>[0]['notifications'] = []

  if (n.meals) {
    ;(['colazione', 'pranzo', 'spuntino', 'cena'] as const).forEach((m, i) => {
      list.push({ id: ID_MEAL + i + 1, title: 'Flex', body: MEAL_MSG[m], schedule: { on: hm(n.mealTimes[m]) } })
    })
  }
  if (n.water) {
    const step = Math.max(1, n.waterEvery)
    let i = 0
    for (let h = 9; h <= 21 && i < 13; h += step, i++) {
      list.push({ id: ID_WATER + i, title: 'Idratazione', body: 'È il momento di bere un bicchiere d’acqua', schedule: { on: { hour: h, minute: 0 } } })
    }
  }
  if (n.weigh) {
    list.push({ id: ID_WEIGH, title: 'Peso', body: 'Registra il peso di oggi', schedule: { on: { weekday: (n.weighDay + 1) as 1, ...hm(n.weighTime) } } })
  }
  // in viaggio o durante un infortunio i promemoria di allenamento sono sospesi
  if (n.train && !rest) {
    for (const d of n.trainDays) {
      list.push({ id: ID_TRAIN + d, title: 'Allenamento', body: 'Per oggi è in programma un allenamento', schedule: { on: { weekday: (d + 1) as 1, ...hm(n.trainTime) } } })
    }
  }
  const summary = (id: number, title: string, on: { weekday?: 1; day?: number; month?: number }) =>
    list.push({ id, title, body: 'Tocca per aprire allenamenti, alimentazione e misure', schedule: { on: { ...on, ...hm(n.summaryTime) } } })
  if (n.summary) summary(ID_SUMMARY, 'Riepilogo della settimana', { weekday: (n.summaryDay + 1) as 1 })
  if (n.summaryMonth) summary(ID_SUMMARY + 1, 'Riepilogo del mese', { day: 1 })
  if (n.summaryYear) summary(ID_SUMMARY + 2, 'Riepilogo dell’anno', { month: 12, day: 31 })
  if (!list.length) return { ok: true, count: 0 }
  try {
    await ln.schedule({ notifications: list })
    return { ok: true, count: list.length }
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e)
    console.warn('[flex] promemoria non pianificati:', error)
    return { ok: false, count: 0, error }
  }
}
