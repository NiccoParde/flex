/** Impostazioni dell'app (persistite) e tema applicato come variabili CSS su :root. */

export type ChartKind = 'bar' | 'line' | 'area'
export type BgTone =
  | 'nero' | 'grafite' | 'notte' | 'bosco' | 'ardesia' | 'prugna' | 'bordeaux' | 'caffe'
  | 'bianco' | 'ghiaccio' | 'nebbia' | 'crema' | 'rosa' | 'menta' | 'cielo' | 'lavanda'

export interface NotifSettings {
  /** notifica fissa durante l'allenamento (cronometro + serie) */
  workout: boolean
  /** avviso a fine recupero */
  rest: boolean
  meals: boolean
  mealTimes: { colazione: string; pranzo: string; spuntino: string; cena: string }
  water: boolean
  /** ogni N ore tra 09:00 e 21:00 */
  waterEvery: number
  weigh: boolean
  weighDay: number // 0 = domenica
  weighTime: string
  train: boolean
  trainDays: number[]
  trainTime: string
  /** obiettivi e record raggiunti */
  medals: boolean
  /** riepilogo della settimana */
  summary: boolean
  summaryDay: number // 0 = domenica
  summaryTime: string
  /** riepilogo del mese (il giorno 1) e dell'anno (31 dicembre) */
  summaryMonth: boolean
  summaryYear: boolean
}

/** volumi dei suoni dell'app (0–1) */
export interface Volumes {
  master: number
  /** animazioni e feedback: fine serie, record */
  fx: number
  /** avvisi: fine recupero, obiettivi */
  notif: number
}

/** un colore per ogni nutriente */
export interface MacroColors {
  c: string
  p: string
  f: string
  fib: string
  sug: string
  sat: string
  salt: string
}

/** schede componibili */
export type ScreenId = 'oggi' | 'allena' | 'cibo' | 'corpo' | 'profilo'

export interface Settings {
  /** ordine delle sezioni e sezioni nascoste di ogni scheda */
  layout?: Partial<Record<ScreenId, { order: string[]; hidden: string[] }>>
  accent: string
  bg: BgTone
  /** sfondo chiaro o scuro come il telefono */
  autoTone: boolean
  /** colore dei testi: 'auto' segue lo sfondo (bianco sugli scuri, nero sui chiari) */
  text: string
  macro: MacroColors
  haptics: boolean
  /** 1 = lunedì, 0 = domenica */
  weekStart: 0 | 1
  notif: NotifSettings
  /** tipo di grafico scelto per ogni grafico (chiave = id del grafico) */
  charts: Record<string, ChartKind>
  /** Health Connect attivo */
  health: boolean
  /** scrive su Health Connect ciò che si registra in Flex */
  healthWrite: boolean
  /** sfumatura del colore principale dal basso */
  gradient: boolean
  /** suoni attivi */
  sounds: boolean
  vol: Volumes
  /** mette in pausa l'allenamento durante una chiamata */
  autoPause: boolean
  /** sonno stimato dall'inattività del telefono */
  sleepPhone: boolean
  /** capienza di un bicchiere d'acqua (ml) */
  /** obiettivo di passi al giorno */
  stepGoal: number
  /** icona dell'app sul telefono */
  icon: { glyph: string; color: string }
  /** modello 3D in rotazione automatica */
  bodySpin: boolean
  /** durante l'allenamento: pulsanti grandi e contrasto elevato */
  bigMode: boolean
  /** suono all'apertura */
  introSound: boolean
}

/** proteine rosse, carboidrati ambra, grassi grigi, fibre verdi, zuccheri bianchi, saturi corallo, sale viola */
export const MACRO_DEFAULT: MacroColors = { c: '#d28e05', p: '#e5484d', f: '#9a9aa4', fib: '#0aac23', sug: '#ffffff', sat: '#ff7a45', salt: '#a78bfa' }

export const DEFAULT_SETTINGS: Settings = {
  accent: '#ffffff',
  bg: 'nero',
  autoTone: false,
  text: 'auto',
  macro: MACRO_DEFAULT,
  haptics: true,
  weekStart: 1,
  notif: {
    workout: true,
    rest: true,
    meals: false,
    mealTimes: { colazione: '08:00', pranzo: '13:00', spuntino: '16:30', cena: '20:00' },
    water: false,
    waterEvery: 2,
    weigh: false,
    weighDay: 1,
    weighTime: '07:30',
    train: false,
    trainDays: [1, 3, 5],
    trainTime: '18:00',
    medals: true,
    summary: false,
    summaryDay: 0,
    summaryTime: '20:00',
    summaryMonth: false,
    summaryYear: false,
  },
  charts: {},
  health: false,
  healthWrite: false,
  gradient: true,
  sounds: true,
  vol: { master: 0.8, fx: 0.8, notif: 1 },
  autoPause: true,
  sleepPhone: false,
  stepGoal: 8000,
  icon: { glyph: 'braccio', color: 'nero' },
  bodySpin: true,
  bigMode: false,
  introSound: true,
}

export interface Tone {
  label: string
  light: boolean
  bg: string
  /** fogli e campi */
  s1: string
  /** schede */
  s2: string
  /** pulsanti e caselle */
  s3: string
  line: string
}

const dark = (label: string, bg: string, s1: string, s2: string, s3: string, line: string): Tone => ({ label, light: false, bg, s1, s2, s3, line })
const light = (label: string, bg: string, s1: string, s2: string, s3: string, line: string): Tone => ({ label, light: true, bg, s1, s2, s3, line })

export const BG_TONES: Record<BgTone, Tone> = {
  nero: dark('Nero', '#000000', '#0c0c0c', '#151515', '#1f1f1f', '#232323'),
  grafite: dark('Grafite', '#0b0b0e', '#131317', '#1a1a20', '#25252d', '#2a2a33'),
  notte: dark('Notte', '#050912', '#0b1019', '#121927', '#1b2538', '#202b3f'),
  bosco: dark('Bosco', '#030805', '#09100c', '#0f1812', '#18241c', '#1d2b22'),
  ardesia: dark('Ardesia', '#14181d', '#1a1f26', '#212832', '#2c343f', '#323b47'),
  prugna: dark('Prugna', '#0c0612', '#130c1b', '#1b1226', '#271b36', '#2e213f'),
  bordeaux: dark('Bordeaux', '#100508', '#180b0f', '#221115', '#301a20', '#381f26'),
  caffe: dark('Caffè', '#0d0906', '#15100c', '#1e1712', '#2a211a', '#31271f'),
  bianco: light('Bianco', '#ffffff', '#ffffff', '#f4f4f5', '#e9e9eb', '#e4e4e7'),
  ghiaccio: light('Ghiaccio', '#f2f4f7', '#f8f9fb', '#ffffff', '#e8ebf0', '#dfe3ea'),
  nebbia: light('Nebbia', '#e7e7ea', '#efeff1', '#f9f9fa', '#e0e0e4', '#d6d6db'),
  crema: light('Crema', '#f7f2e8', '#fbf8f1', '#fffdf8', '#efe8da', '#e7dfce'),
  rosa: light('Rosa', '#fbeff1', '#fdf6f7', '#ffffff', '#f5e3e7', '#edd8dd'),
  menta: light('Menta', '#ebf6f0', '#f4faf7', '#ffffff', '#deefe6', '#d3e7dc'),
  cielo: light('Cielo', '#e9f3fc', '#f3f9fe', '#ffffff', '#dcebf8', '#d1e2f1'),
  lavanda: light('Lavanda', '#f1effb', '#f8f7fd', '#ffffff', '#e7e3f6', '#ddd8f0'),
}

/** lo sfondo in uso: seguendo il telefono resta quello scelto se è del tipo giusto, altrimenti nero o bianco */
export const toneOf = (s: Pick<Settings, 'bg' | 'autoTone'>, systemDark: boolean): BgTone =>
  !s.autoTone || (BG_TONES[s.bg] ?? BG_TONES.nero).light !== systemDark ? s.bg : systemDark ? 'nero' : 'bianco'

export const ACCENTS = ['#ffffff', '#2fd27a', '#338ced', '#a78bfa', '#e24d8b', '#ff9f0a', '#ffd60a', '#ff5a5f']
export const MACRO_SWATCHES = ['#d28e05', '#e5484d', '#9a9aa4', '#0aac23', '#ffffff', '#ff7a45', '#a78bfa', '#338ced', '#e24d8b', '#22b8f0', '#ffd60a']
/** colori dei testi proposti, diversi per sfondi scuri e chiari */
export const TEXT_SWATCHES = {
  dark: ['#ffffff', '#e8e6e0', '#f5e9c8', '#cfe3ff', '#cdf5dc', '#ffd9e4', '#e4dbff', '#ffd9b8'],
  light: ['#111114', '#3a3a40', '#1d2c4f', '#123d2c', '#4a2c17', '#4b1330', '#33206b', '#6b1717'],
}

const rgb = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const
}

const luminance = (hex: string) => {
  const c = rgb(hex)
  if (!c) return 0
  const [r, g, b] = c.map((v) => {
    const x = v / 255
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** rapporto di contrasto WCAG tra due colori (1 = identici, 21 = bianco su nero) */
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

/** mescola due colori: t = quanto del primo */
const mix = (a: string, b: string, t: number) => {
  const x = rgb(a)
  const y = rgb(b)
  if (!x || !y) return a
  return '#' + x.map((v, i) => Math.round(v * t + y[i] * (1 - t)).toString(16).padStart(2, '0')).join('')
}

/** testo nero o bianco, a seconda della luminanza dello sfondo */
export const onColor = (hex: string) => (rgb(hex) && luminance(hex) <= 0.35 ? '#ffffff' : '#000000')

/** il colore dei testi scelto si usa solo se si legge sullo sfondo attuale */
export const textReadable = (text: string, bg: BgTone) => {
  const t = BG_TONES[bg] ?? BG_TONES.nero
  return !!rgb(text) && contrast(text, t.s2) >= 4 && contrast(text, t.bg) >= 4
}

export const inkFor = (text: string, bg: BgTone) => {
  const t = BG_TONES[bg] ?? BG_TONES.nero
  return textReadable(text, bg) ? text : t.light ? '#111114' : '#ffffff'
}

/** un colore principale quasi uguale allo sfondo (es. bianco sul chiaro) diventa il colore dei testi */
export const accentFor = (accent: string, ink: string, bg: BgTone) => (contrast(accent, (BG_TONES[bg] ?? BG_TONES.nero).bg) < 1.5 ? ink : accent)

export function applyTheme(s: Pick<Settings, 'accent' | 'bg' | 'macro' | 'text'>) {
  const el = document.documentElement
  const r = el.style
  const t = BG_TONES[s.bg] ?? BG_TONES.nero
  const ink = inkFor(s.text, s.bg)
  const accent = accentFor(s.accent, ink, s.bg)
  const custom = textReadable(s.text, s.bg)
  // "black" e "white" delle classi sono in realtà sfondo e testo: sui temi chiari si invertono
  r.setProperty('--color-black', t.bg)
  r.setProperty('--color-white', ink)
  r.setProperty('--color-mute', custom ? mix(ink, t.s2, 0.66) : t.light ? '#66666d' : '#8c8c8c')
  r.setProperty('--color-dim', custom ? mix(ink, t.s2, 0.42) : t.light ? '#9b9ba3' : '#5c5c5c')
  r.setProperty('--color-s1', t.s1)
  r.setProperty('--color-s2', t.s2)
  r.setProperty('--color-s3', t.s3)
  r.setProperty('--color-line', t.line)
  r.setProperty('--color-accent', accent)
  r.setProperty('--color-on-accent', onColor(accent))
  // un colore quasi uguale allo sfondo (es. bianco sui temi chiari) nelle barre diventa quello dei testi
  const vis = (c: string) => accentFor(c, ink, s.bg)
  // --on-x: colore dell'icona sopra il quadratino di quel nutriente (nera su colori chiari)
  for (const [name, c] of [
    ['carb', s.macro.c],
    ['pro', s.macro.p],
    ['fat', s.macro.f],
    ['fib', s.macro.fib],
    ['sug', s.macro.sug],
    ['sat', s.macro.sat],
    ['salt', s.macro.salt],
  ]) {
    r.setProperty(`--color-${name}`, vis(c))
    r.setProperty(`--on-${name}`, onColor(vis(c)))
  }
  r.setProperty('--color-up', t.light ? '#0f8a4a' : '#2fd27a')
  r.setProperty('--color-down', t.light ? '#d32f36' : '#ff5a5f')
  r.setProperty('--color-water', t.light ? '#0a95cc' : '#22b8f0')
  r.setProperty('--color-warn', t.light ? '#a85f00' : '#ffa53d')
  r.colorScheme = t.light ? 'light' : 'dark'
  el.dataset.theme = t.light ? 'light' : 'dark'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.bg)
}

/** Colori dei macro come riferimenti a variabili CSS: seguono il tema senza ricalcolare nulla. */
export const MC = {
  c: 'var(--color-carb)',
  p: 'var(--color-pro)',
  f: 'var(--color-fat)',
  fib: 'var(--color-fib)',
  sug: 'var(--color-sug)',
  sat: 'var(--color-sat)',
  salt: 'var(--color-salt)',
}
