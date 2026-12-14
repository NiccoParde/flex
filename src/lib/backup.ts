import { useStore, type State } from '../store'
import { APP_VERSION } from './version'
import { saveTextFile } from './files'
import { exportMedia, importMedia } from './media'
import { upgradeKitchen, upgradeTastes } from './upgrade'
import { backupFoods, loadCustomExercises, saveFoods } from '../db/repo'
import { useExDB } from './exercises'
import type { Exercise, Food } from './types'

/** Backup completo (JSON). Accetta anche i file più vecchi, che portano il primo nome dell'app. */
export async function exportBackup() {
  const { log, recents, favorites, water, mealSlots, sleep, sleepAuto, sleepEst, sleepSkip, steps, workouts, routines, body, profile, targets, autoTargets, restSec, settings, kitchen, tastes, clips, counters, dismissed, tourSeen, manualTargets, medalsSeen, presets } = useStore.getState()
  // il blocco privacy non entra nel backup: il PIN resta solo sul telefono
  const exercises = await loadCustomExercises()
  const foods = await backupFoods(favorites)
  const data = { app: 'flex', v: 5, version: APP_VERSION, exercises, foods, log, recents, favorites, water, mealSlots, sleep, sleepAuto, sleepEst, sleepSkip, steps, workouts, routines, body, profile, targets, autoTargets, restSec, settings, kitchen, tastes, clips, counters, dismissed, tourSeen, manualTargets, medalsSeen, presets, media: await exportMedia() }
  return saveTextFile(`flex-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data), 'application/json')
}

export async function importBackup(text: string) {
  const d = JSON.parse(text)
  if (d.app !== 'forma' && d.app !== 'flex') throw new Error('Backup non valido')
  const { app: _a, v, version: _ver, media, lock: _lock, exercises, foods, ...rest } = d
  void _a
  void _ver
  void _lock
  // gli esercizi personali vanno ripristinati: senza, routine e storico non ne mostrerebbero il nome
  for (const e of (Array.isArray(exercises) ? exercises : []) as Exercise[]) {
    if (typeof e?.id !== 'string' || !e.id.startsWith('user:') || !e.name) continue
    useExDB.getState().addCustom({
      ...e,
      primaryMuscles: e.primaryMuscles ?? [],
      secondaryMuscles: e.secondaryMuscles ?? [],
      instructions: e.instructions ?? [],
      images: e.images ?? [],
      custom: true,
    })
  }
  // piatti e alimenti creati a mano, preferiti compresi
  await saveFoods((Array.isArray(foods) ? (foods as Food[]) : []).filter((f) => typeof f?.id === 'string' && !!f.name && !!f.per100 && Array.isArray(f.portions)))
  // il vecchio recupero predefinito (2:00) non va ripristinato: ora è 1:00
  if (!(v >= 4) && rest.restSec === 120) rest.restSec = 60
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
  await useStore.getState().importData({ ...data, settings, onboarded: true })
}
