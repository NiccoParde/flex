/**
 * Notifiche locali (nessun server). Ogni categoria ha un canale Android proprio, così dalle
 * impostazioni di sistema si possono regolare suono, vibrazione e importanza una per una.
 * Su web le funzioni sono no-op. ID: 1 = allenamento, 2 = recupero, 1001+ = pasti, 1100+ = acqua,
 * 1200 = pesata, 1300+ = giorni di allenamento, 1400 = riepilogo, 2000+ = obiettivi, 3 = prova.
 * Le categorie (canali) vengono create anche dal codice nativo all'avvio (MainActivity), così compaiono
 * subito nelle impostazioni di Android, prima ancora del permesso: qui l'elenco deve restare identico.
 */
import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import type { NotifSettings } from './theme'

const native = Capacitor.isNativePlatform()
const ID_WORKOUT = 1
const ID_REST = 2
const ID_MEAL = 1000 // +1..4
const ID_WATER = 1100 // +0..12
const ID_WEIGH = 1200
const ID_TRAIN = 1300 // +0..6
const ID_SUMMARY = 1400

export const canNotify = native

/*
 * ATTENZIONE: un plugin Capacitor non va mai restituito da una funzione async né passato ad `await`.
 * Il proxy risponde anche a `.then`, quindi JavaScript lo scambia per una Promise e l'attesa non
 * finisce mai: fino alla 1.3 per questo notifiche e Health Connect non funzionavano sul telefono.
 */
const ln = LocalNotifications

/** categorie di notifica (come nelle impostazioni di Samsung Health) */
export const CHANNELS = [
  { id: 'workout', name: 'Allenamento in corso', description: 'Notifica fissa con tempo e serie', importance: 2 },
  { id: 'rest', name: 'Fine recupero', description: 'Avviso quando il recupero è finito', importance: 4 },
  { id: 'meals', name: 'Pasti', description: 'Promemoria per registrare i pasti', importance: 3 },
  { id: 'water', name: 'Acqua', description: 'Promemoria per bere', importance: 3 },
  { id: 'weigh', name: 'Pesata', description: 'Promemoria settimanale del peso', importance: 3 },
  { id: 'train', name: 'Giorni di allenamento', description: 'Promemoria dei giorni scelti', importance: 3 },
  { id: 'medals', name: 'Obiettivi e record', description: 'Quando raggiungi un obiettivo', importance: 3 },
  { id: 'summary', name: 'Riepilogo settimanale', description: 'La domenica sera', importance: 3 },
] as const

let channelsDone = false
/** crea le categorie (idempotente; non richiede il permesso) */
export async function channels() {
  if (!native || channelsDone) return
  for (const c of CHANNELS) await ln.createChannel({ id: c.id, name: c.name, description: c.description, importance: c.importance, vibration: c.id !== 'workout', visibility: 1 }).catch(() => {})
  channelsDone = true
}

/** chiamata quando il permesso passa a "concesso": chi la registra ripianifica promemoria e notifica fissa */
let ready: (() => void) | undefined
export const onNotifReady = (f: () => void) => {
  ready = f
}

export type NotifStatus = 'granted' | 'denied' | 'prompt' | 'unsupported'

/** stato del permesso di sistema (Android 13+ lo chiede a runtime) */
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
      await channels()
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

/** compatibilità: true se concesso */
export const ensureNotifPermission = async () => (await requestNotif()) === 'granted'

async function granted() {
  return (await notifStatus()) === 'granted'
}

/* ── allenamento in corso (fissa, come Hevy) ── */

export async function showWorkout(name: string, startedAt: number, doneSets: number, exercises: number, paused = false) {
  if (!(await granted())) return
  await channels()
  const t = new Date(startedAt)
  const hh = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`
  await ln
    .schedule({
      notifications: [
        {
          id: ID_WORKOUT,
          title: (name || 'Allenamento') + (paused ? ' · in pausa' : ''),
          body: `Dalle ${hh} · ${exercises} esercizi · ${doneSets} serie`,
          channelId: 'workout',
          ongoing: true,
          autoCancel: false,
          smallIcon: 'ic_stat_flex',
        },
      ],
    })
    .catch(() => {})
}

export async function clearWorkout() {
  if (!native) return
  await ln.cancel({ notifications: [{ id: ID_WORKOUT }, { id: ID_REST }] }).catch(() => {})
}

/* ── fine recupero ── */

export async function scheduleRestEnd(sec: number, next?: string) {
  if (!(await granted())) return
  await channels()
  await ln
    .schedule({
      notifications: [
        {
          id: ID_REST,
          title: 'Recupero finito',
          body: next ? `Prossima serie: ${next}` : 'Si riparte',
          channelId: 'rest',
          schedule: { at: new Date(Date.now() + sec * 1000), allowWhileIdle: true },
          smallIcon: 'ic_stat_flex',
        },
      ],
    })
    .catch(() => {})
}

export async function cancelRestEnd() {
  if (!native) return
  await ln.cancel({ notifications: [{ id: ID_REST }] }).catch(() => {})
}

/** Notifica di prova: dice subito se Android le lascia passare. */
export async function testNotification(): Promise<{ ok: boolean; msg: string }> {
  if (!native) return { ok: false, msg: 'Disponibile solo nell’app Android' }
  const st = await notifStatus()
  if (st !== 'granted') return { ok: false, msg: 'Android blocca le notifiche di Flex: consentile e riprova' }
  try {
    await channels()
      await ln.schedule({
      notifications: [{ id: 3, title: 'Flex', body: 'Le notifiche funzionano', channelId: 'medals', schedule: { at: new Date(Date.now() + 1500), allowWhileIdle: true }, smallIcon: 'ic_stat_flex' }],
    })
    return { ok: true, msg: 'Notifica inviata: arriva tra un secondo' }
  } catch (e) {
    return { ok: false, msg: 'Invio non riuscito' + (e instanceof Error && e.message ? ': ' + e.message : '') }
  }
}

/* ── obiettivi ── */

let medalSeq = 0
export async function notifyMedal(title: string, body: string) {
  if (!(await granted())) return
  await channels()
  await ln.schedule({ notifications: [{ id: 2000 + (medalSeq++ % 50), title, body, channelId: 'medals', smallIcon: 'ic_stat_flex' }] }).catch(() => {})
}

/* ── promemoria ricorrenti ── */

const hm = (s: string) => {
  const [h, m] = s.split(':').map(Number)
  return { hour: Number.isFinite(h) ? h : 8, minute: Number.isFinite(m) ? m : 0 }
}

const MEAL_MSG: Record<string, string> = {
  colazione: 'Buongiorno: registra la colazione',
  pranzo: 'Ora di pranzo: registra cosa mangi',
  spuntino: 'Uno spuntino? Segnalo in un attimo',
  cena: 'Cena: registra il pasto e chiudi la giornata',
}

/** Ricrea tutti i promemoria in base alle impostazioni (chiamare ad ogni modifica e all'avvio). */
export async function syncReminders(n: NotifSettings): Promise<{ ok: boolean; count: number; error?: string }> {
  if (!native) return { ok: false, count: 0 }
  const ids = [
    ...[1, 2, 3, 4].map((i) => ({ id: ID_MEAL + i })),
    ...Array.from({ length: 13 }, (_, i) => ({ id: ID_WATER + i })),
    { id: ID_WEIGH },
    ...Array.from({ length: 7 }, (_, i) => ({ id: ID_TRAIN + i })),
    { id: ID_SUMMARY },
  ]
  await ln.cancel({ notifications: ids }).catch(() => {})
  await channels()
  if (!(await granted())) return { ok: false, count: 0, error: 'permesso mancante' }
  const list: Parameters<typeof ln.schedule>[0]['notifications'] = []
  const base = { smallIcon: 'ic_stat_flex' }

  if (n.meals) {
    ;(['colazione', 'pranzo', 'spuntino', 'cena'] as const).forEach((m, i) => {
      list.push({ ...base, channelId: 'meals', id: ID_MEAL + i + 1, title: 'Flex', body: MEAL_MSG[m], schedule: { on: hm(n.mealTimes[m]), allowWhileIdle: true } })
    })
  }
  if (n.water) {
    const step = Math.max(1, n.waterEvery)
    let i = 0
    for (let h = 9; h <= 21 && i < 13; h += step, i++) {
      list.push({ ...base, channelId: 'water', id: ID_WATER + i, title: 'Acqua', body: 'Un bicchiere d’acqua?', schedule: { on: { hour: h, minute: 0 }, allowWhileIdle: true } })
    }
  }
  if (n.weigh) {
    list.push({ ...base, channelId: 'weigh', id: ID_WEIGH, title: 'Peso', body: 'Pesati e registra il peso di oggi', schedule: { on: { weekday: (n.weighDay + 1) as 1, ...hm(n.weighTime) }, allowWhileIdle: true } })
  }
  if (n.train) {
    for (const d of n.trainDays) {
      list.push({ ...base, channelId: 'train', id: ID_TRAIN + d, title: 'Allenamento', body: 'Oggi si allena: apri Flex e inizia', schedule: { on: { weekday: (d + 1) as 1, ...hm(n.trainTime) }, allowWhileIdle: true } })
    }
  }
  if (n.summary) {
    list.push({ ...base, channelId: 'summary', id: ID_SUMMARY, title: 'La tua settimana', body: 'Apri Flex per il riepilogo di allenamenti e calorie', schedule: { on: { weekday: 1, ...hm(n.summaryTime) }, allowWhileIdle: true } })
  }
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
