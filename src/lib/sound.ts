/**
 * Suoni dell'app, sintetizzati con Web Audio (nessun file audio, nessuna licenza).
 * Volume = generale × (animazioni | notifiche). I suoni si disattivano dalle impostazioni.
 */
import { useStore } from '../store'

type Kind = 'tap' | 'set' | 'rest' | 'pr' | 'medal' | 'enter'
let ctx: AudioContext | null = null

const audio = () => {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** Sblocca l'audio al primo tocco (le WebView lo richiedono). */
export function unlockAudio() {
  const un = () => {
    audio()
    window.removeEventListener('pointerdown', un)
  }
  window.addEventListener('pointerdown', un)
}

interface Note {
  f: number
  t: number
  d: number
  type?: OscillatorType
  g?: number
}

const SOUNDS: Record<Kind, { notes: Note[]; cat: 'fx' | 'notif' }> = {
  // apertura: accordo leggero che sale (Re–La–Mi) con un riflesso acuto
  enter: {
    cat: 'fx',
    notes: [
      { f: 587.3, t: 0, d: 0.5, type: 'sine', g: 0.22 },
      { f: 880, t: 0.09, d: 0.55, type: 'sine', g: 0.2 },
      { f: 1318.5, t: 0.18, d: 0.65, type: 'sine', g: 0.17 },
      { f: 2637, t: 0.26, d: 0.4, type: 'sine', g: 0.045 },
    ],
  },
  tap: { cat: 'fx', notes: [{ f: 1200, t: 0, d: 0.03, type: 'triangle', g: 0.25 }] },
  // fine serie: "pop" in due toni
  set: {
    cat: 'fx',
    notes: [
      { f: 660, t: 0, d: 0.09, type: 'sine', g: 0.5 },
      { f: 990, t: 0.07, d: 0.14, type: 'sine', g: 0.5 },
    ],
  },
  // fine recupero: tre bip
  rest: {
    cat: 'notif',
    notes: [
      { f: 880, t: 0, d: 0.14, type: 'square', g: 0.22 },
      { f: 880, t: 0.22, d: 0.14, type: 'square', g: 0.22 },
      { f: 1175, t: 0.44, d: 0.28, type: 'square', g: 0.22 },
    ],
  },
  // record personale: arpeggio ascendente + scintilla
  pr: {
    cat: 'fx',
    notes: [
      { f: 523, t: 0, d: 0.12, type: 'triangle', g: 0.45 },
      { f: 659, t: 0.1, d: 0.12, type: 'triangle', g: 0.45 },
      { f: 784, t: 0.2, d: 0.12, type: 'triangle', g: 0.45 },
      { f: 1047, t: 0.3, d: 0.4, type: 'triangle', g: 0.5 },
      { f: 2093, t: 0.34, d: 0.3, type: 'sine', g: 0.14 },
    ],
  },
  medal: {
    cat: 'notif',
    notes: [
      { f: 784, t: 0, d: 0.12, type: 'triangle', g: 0.4 },
      { f: 988, t: 0.12, d: 0.12, type: 'triangle', g: 0.4 },
      { f: 1319, t: 0.24, d: 0.45, type: 'triangle', g: 0.45 },
    ],
  },
}

export function playSound(kind: Kind) {
  const { settings } = useStore.getState()
  if (!settings.sounds) return
  const vol = settings.vol.master * (SOUNDS[kind].cat === 'fx' ? settings.vol.fx : settings.vol.notif)
  if (vol <= 0.001) return
  const a = audio()
  if (!a) return
  const now = a.currentTime
  for (const n of SOUNDS[kind].notes) {
    const o = a.createOscillator()
    const g = a.createGain()
    o.type = n.type ?? 'sine'
    o.frequency.value = n.f
    const peak = (n.g ?? 0.4) * vol
    g.gain.setValueAtTime(0.0001, now + n.t)
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), now + n.t + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d)
    o.connect(g).connect(a.destination)
    o.start(now + n.t)
    o.stop(now + n.t + n.d + 0.02)
  }
}
