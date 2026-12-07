import { useStore, type State } from '../store'
import { APP_VERSION } from './version'
import { saveTextFile } from './files'

/** Backup completo (JSON). Accetta anche i backup della versione 1.0 (app: "forma"). */
export async function exportBackup() {
  const { log, recents, favorites, water, mealSlots, sleep, steps, workouts, routines, body, profile, targets, autoTargets, restSec, settings } = useStore.getState()
  const data = { app: 'flex', v: 2, version: APP_VERSION, log, recents, favorites, water, mealSlots, sleep, steps, workouts, routines, body, profile, targets, autoTargets, restSec, settings }
  return saveTextFile(`flex-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data), 'application/json')
}

export async function importBackup(text: string) {
  const d = JSON.parse(text)
  if (d.app !== 'forma' && d.app !== 'flex') throw new Error('Backup non valido')
  const { app: _a, v: _v, version: _ver, ...rest } = d
  void _a
  void _v
  void _ver
  const cur = useStore.getState().settings
  const settings = rest.settings ? { ...cur, ...rest.settings, notif: { ...cur.notif, ...rest.settings.notif }, macro: { ...cur.macro, ...rest.settings.macro }, vol: { ...cur.vol, ...rest.settings.vol } } : cur
  useStore.getState().importData({ ...(rest as Partial<State>), settings, onboarded: true })
}
