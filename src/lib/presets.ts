/**
 * Preset delle impostazioni: una fotografia di aspetto, allenamento, suoni e notifiche.
 * Restano fuori profilo e obiettivi, icona dell'app (cambiarla tocca la Home del telefono),
 * Health Connect e blocco privacy: un preset non deve concedere o togliere permessi e protezioni.
 */
import { DEFAULT_SETTINGS, type Settings } from './theme'

const KEYS = ['accent', 'bg', 'autoTone', 'text', 'macro', 'haptics', 'weekStart', 'notif', 'charts', 'gradient', 'sounds', 'vol', 'autoPause', 'bodySpin', 'bigMode', 'introSound'] as const satisfies readonly (keyof Settings)[]

export interface Preset {
  id: string
  name: string
  settings: Pick<Settings, (typeof KEYS)[number]>
  restSec: number
}

export const DEFAULT_REST = 120

const pick = (s: Settings) => structuredClone(Object.fromEntries(KEYS.map((k) => [k, s[k]]))) as Preset['settings']

export const snapshot = (id: string, name: string, settings: Settings, restSec: number): Preset => ({ id, name, settings: pick(settings), restSec })

export const DEFAULT_PRESET = snapshot('default', 'Default', DEFAULT_SETTINGS, DEFAULT_REST)

/** valori da applicare: ciò che un preset salvato prima non aveva torna al predefinito */
export const presetSettings = (p: Preset): Preset['settings'] => ({
  ...pick(DEFAULT_SETTINGS),
  ...structuredClone(p.settings),
  macro: { ...DEFAULT_SETTINGS.macro, ...p.settings.macro },
  notif: { ...DEFAULT_SETTINGS.notif, ...p.settings.notif },
  vol: { ...DEFAULT_SETTINGS.vol, ...p.settings.vol },
})

/** stesso contenuto, a prescindere dall'ordine delle chiavi */
const stable = (v: unknown): string =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? `{${Object.keys(v)
        .sort()
        .map((k) => k + ':' + stable((v as Record<string, unknown>)[k]))
        .join(',')}}`
    : JSON.stringify(v)

export const isActive = (p: Preset, settings: Settings, restSec: number) => p.restSec === restSec && stable(presetSettings(p)) === stable(pick(settings))
