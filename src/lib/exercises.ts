import { create } from 'zustand'
import { loadExercises, saveCustomExercise } from '../db/repo'
import { MUSCLE_COLOR as M_COLOR, MUSCLE_GROUPS, MUSCLE_IT as M_IT } from './muscles'
import { classify } from './measure'
import { EXTRA_EXERCISES, fixExercise } from './exercise-fixes'
import { EXTRA_IMAGES } from './exercise-images'
import { normText } from './rank'
import type { Exercise } from './types'

export { MUSCLE_GROUPS }
/** etichette/colori indicizzabili con qualsiasi stringa (esercizi personali con muscoli liberi) */
export const MUSCLE_IT: Record<string, string> = M_IT
export const MUSCLE_COLOR: Record<string, string> = M_COLOR

/**
 * Libreria esercizi: tabella `exercises` del database locale
 * (struttura hasaneyldrm/exercises-dataset, istruzioni in italiano).
 * Fotogrammi dimostrativi: yuhonas/free-exercise-db (pubblico dominio) dove il nome corrisponde.
 */
export const IMG_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/'

/** famiglie di attrezzo (colonna `category`) */
export const CATEGORIES = ['Bilanciere', 'Manubri', 'Macchina', 'Cavi', 'Corpo libero', 'Kettlebell', 'Elastici', 'Cardio', 'Altro']

/** categorie con cui si sfogliano gli esercizi: corpo libero e cardio fanno gruppo a sé, gli altri vanno per zona del corpo */
export const EX_CATS = ['Petto', 'Schiena', 'Spalle', 'Braccia', 'Gambe', 'Core', 'Corpo libero', 'Cardio', 'Altro'] as const
export type ExCat = (typeof EX_CATS)[number]
export const EX_CAT_COLOR: Record<ExCat, string> = {
  Petto: M_COLOR.chest,
  Schiena: M_COLOR.lats,
  Spalle: M_COLOR['front-delt'],
  Braccia: M_COLOR.biceps,
  Gambe: M_COLOR.quadriceps,
  Core: M_COLOR.abs,
  'Corpo libero': '#22c3a6',
  Cardio: M_COLOR.cardio,
  Altro: '#8a8a8a',
}
export const exCategory = (e?: Exercise): ExCat => {
  if (!e) return 'Altro'
  const m = e.primaryMuscles[0]
  if (m === 'cardio' || e.category === 'Cardio') return 'Cardio'
  if (e.category === 'Corpo libero') return 'Corpo libero'
  return (MUSCLE_GROUPS.find((g) => (g.muscles as string[]).includes(m))?.label as ExCat | undefined) ?? 'Altro'
}

interface ExState {
  list: Exercise[]
  byId: Record<string, Exercise>
  loaded: boolean
  /** id degli esercizi con una GIF nel pacchetto opzionale `public/anim/` */
  gifs: Set<string>
  load: () => Promise<void>
  addCustom: (e: Exercise) => void
}

export const useExDB = create<ExState>((set, get) => ({
  list: [],
  byId: {},
  loaded: false,
  gifs: new Set<string>(),
  load: async () => {
    if (get().loaded) return
    // personali in testa, poi libreria ed esercizi aggiunti da Flex, dai più usati
    const rank = (e: Exercise) => (e.custom ? Infinity : (e.popularity ?? 0))
    const list = [...(await loadExercises()), ...EXTRA_EXERCISES]
      .map(fixExercise)
      .map(withImages)
      .map(classify)
      .sort((a, b) => (a.custom && b.custom ? 0 : rank(b) - rank(a) || a.name.localeCompare(b.name, 'it')))
    set({ list, byId: Object.fromEntries(list.map((e) => [e.id, e])), loaded: true })
    void loadGifPack().then((gifs) => gifs.size && set({ gifs }))
  },
  addCustom: (e) => {
    // si salva quello che è stato scelto; la classificazione si rifà a ogni avvio
    void saveCustomExercise(e)
    const c = classify(e)
    const old = get().list
    const list = old.some((x) => x.id === c.id) ? old.map((x) => (x.id === c.id ? c : x)) : [c, ...old]
    set({ list, byId: { ...get().byId, [c.id]: c } })
  },
}))

/** fotogrammi per gli esercizi della libreria rimasti senza (vedi exercise-images.ts) */
const withImages = (e: Exercise): Exercise => {
  if (e.custom || e.images.length) return e
  // il nome inglese manca quando coincide con quello italiano
  const folder = EXTRA_IMAGES.get((e.nameEn ?? e.name).toLowerCase())
  return folder ? { ...e, images: [`${folder}/0.jpg`, `${folder}/1.jpg`] } : e
}

export const exName = (e?: Exercise) => (e ? e.name : '…')

/**
 * Pacchetto GIF opzionale: `public/anim/manifest.json` = elenco di id esercizio, `public/anim/<id>.gif` = animazione.
 * Non è incluso: le GIF di Hevy e di Gym visual sono proprietarie e non possono essere redistribuite
 * senza licenza. Se il pacchetto manca l'app mostra i due fotogrammi dimostrativi (pubblico dominio).
 */
async function loadGifPack(): Promise<Set<string>> {
  try {
    const r = await fetch('anim/manifest.json', { cache: 'no-cache' })
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return new Set()
    const ids = (await r.json()) as unknown
    return new Set(Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

/** URL della GIF dell'esercizio, se esiste (campo `animation` o pacchetto locale) */
export const exGif = (e: Exercise, gifs: Set<string>) => e.animation || (gifs.has(e.id) ? `anim/${e.id}.gif` : '')

export const exImg = (e: Exercise, i = 0) => (e.images[i] ? IMG_BASE + e.images[i] : '')

/** filtri per zona del corpo: a differenza delle categorie comprendono anche gli esercizi a corpo libero */
export const EX_ZONES = EX_CATS.filter((c) => c !== 'Corpo libero' && c !== 'Altro')
export const exZone = (e: Exercise): ExCat => {
  const m = e.primaryMuscles[0]
  if (m === 'cardio' || e.category === 'Cardio') return 'Cardio'
  return (MUSCLE_GROUPS.find((g) => (g.muscles as string[]).includes(m))?.label as ExCat | undefined) ?? 'Altro'
}

/**
 * Ricerca nella libreria già in memoria (1.300 voci): token su nome IT + EN + muscolo.
 * Zone e attrezzi si possono scegliere in più d'uno: dentro lo stesso gruppo si sommano, tra i due si incrociano.
 */
export const searchEx = (list: Exercise[], q: string, zones: string[] = [], tools: string[] = []) => {
  const toks = normText(q).split(' ').filter(Boolean)
  const out = list.filter((e) => {
    if (zones.length && !zones.includes(exZone(e))) return false
    if (tools.length && !tools.includes(e.category)) return false
    if (!toks.length) return true
    const hay = normText(`${e.name} ${e.nameEn ?? ''} ${e.alias ?? ''} ${e.primaryMuscles.map((m) => MUSCLE_IT[m] ?? '').join(' ')} ${e.equipment ?? ''}`)
    return toks.every((t) => hay.includes(t))
  })
  if (!toks.length) return out
  // nome che inizia con la query e più popolari in cima
  const q0 = normText(q)
  const rank = (e: Exercise) => (normText(e.name).startsWith(q0) ? 1000 : 0) + (e.popularity ?? 0) * 5 + (e.custom ? 500 : 0) - e.name.length
  return out.sort((a, b) => rank(b) - rank(a))
}
