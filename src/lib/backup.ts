import { useStore, type State } from '../store'
import { APP_VERSION } from './version'
import { saveTextFile } from './files'
import { exportMedia, importMedia } from './media'
import { upgradeKitchen, upgradeTastes } from './upgrade'

/** Backup completo (JSON). Accetta anche i backup della versione 1.0 (app: "forma"). */
export async function exportBackup() {
  const { log, recents, favorites, water, mealSlots, sleep, sleepAuto, sleepEst, sleepSkip, steps, workouts, routines, body, profile, targets, autoTargets, restSec, settings, kitchen, tastes, clips, counters, dismissed, tourSeen, manualTargets, medalsSeen, presets } = useStore.getState()
  // il blocco privacy non entra nel backup: il PIN resta solo sul telefono
  const data = { app: 'flex', v: 3, version: APP_VERSION, log, recents, favorites, water, mealSlots, sleep, sleepAuto, sleepEst, sleepSkip, steps, workouts, routines, body, profile, targets, autoTargets, restSec, settings, kitchen, tastes, clips, counters, dismissed, tourSeen, manualTargets, medalsSeen, presets, media: await exportMedia() }
  return saveTextFile(`flex-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data), 'application/json')
}

export async function importBackup(text: string) {
  const d = JSON.parse(text)
  if (d.app !== 'forma' && d.app !== 'flex') throw new Error('Backup non valido')
  const { app: _a, v: _v, version: _ver, media, lock: _lock, ...rest } = d
  void _a
  void _v
  void _ver
  void _lock
  if (media && typeof media === 'object') await importMedia(media as Record<string, string>)
  const cur = useStore.getState().settings
  const settings = rest.settings ? { ...cur, ...rest.settings, notif: { ...cur.notif, ...rest.settings.notif }, macro: { ...cur.macro, ...rest.settings.macro }, vol: { ...cur.vol, ...rest.settings.vol } } : cur
  const data = rest as Partial<State>
  // i backup fino alla 1.5 usano il vecchio formato di dispensa e gusti
  if (data.kitchen) data.kitchen = upgradeKitchen(data.kitchen)
  if (data.tastes) data.tastes = upgradeTastes(data.tastes)
  // un backup senza questo dato non deve ereditare le notti "automatiche" di questo telefono
  data.sleepAuto ??= {}
  data.sleepEst ??= {}
  data.sleepSkip ??= {}
  useStore.getState().importData({ ...data, settings, onboarded: true })
}
