/**
 * Schermata di blocco: copre tutta l'app all'avvio e dopo il tempo scelto in secondo piano.
 * L'app resta montata sotto, così si ritorna dove si era.
 */
import { App as CapApp } from '@capacitor/app'
import { Lock as LockIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { biometricAuth, isNative } from '../lib/flex'
import { hashPin } from '../lib/lock'
import { success, thud } from '../lib/native'
import { PinDots, PinPad } from './PinPad'

const MAX_TRIES = 5
const WAIT_S = 30

export default function LockScreen({ ready, onLockChange }: { ready: boolean; onLockChange: (locked: boolean) => void }) {
  const lock = useStore((s) => s.lock)
  const active = lock.on && !!lock.hash
  const [locked, setLocked] = useState(() => {
    const l = useStore.getState().lock
    return l.on && !!l.hash
  })
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [wait, setWait] = useState(0)
  const tries = useRef(0)
  const left = useRef(0)
  const [background, setBackground] = useState(false)
  const bioInFlight = useRef(false)
  const generation = useRef(0)
  const [bioBusy, setBioBusy] = useState(false)


  // al ritorno dal secondo piano si richiede lo sblocco, se è passato abbastanza tempo
  useEffect(() => {
    if (!active) return
    const away = (hidden: boolean) => {
      if (hidden) {
        generation.current++
        setPin('')
        setBackground(true)
        left.current ||= Date.now()
        if (useStore.getState().lock.after === 0) setLocked(true)
        return
      }
      if (left.current && Date.now() - left.current >= useStore.getState().lock.after * 1000) setLocked(true)
      setBackground(false)
      left.current = 0
    }
    if (isNative) {
      // Face ID rende iOS inattivo senza mandare Flex in background.
      const pause = CapApp.addListener('pause', () => away(true))
      const sub = CapApp.addListener('appStateChange', (s) => {
        if (s.isActive) away(false)
      })
      return () => {
        void pause.then((x) => x.remove())
        void sub.then((x) => x.remove())
      }
    }
    const web = () => away(document.hidden)
    document.addEventListener('visibilitychange', web)
    return () => document.removeEventListener('visibilitychange', web)
  }, [active])

  const open = useCallback(() => {
    setLocked(false)
    setPin('')
    setError('')
    generation.current++
    setWait(0)
    tries.current = 0
    success()
  }, [])

  const bio = useCallback(async () => {
    if (bioInFlight.current || left.current) return
    const attempt = generation.current
    bioInFlight.current = true
    setBioBusy(true)
    setError('')
    try {
      const result = await biometricAuth()
      if (attempt !== generation.current) return
      if (result.ok) open()
      else if (!result.cancelled) setError('Verifica non riuscita. Inserisci il PIN o riprova.')
    } finally {
      bioInFlight.current = false
      setBioBusy(false)
    }
  }, [open])

  const showing = active && locked
  useEffect(() => onLockChange(showing), [showing, onLockChange])
  useEffect(() => {
    if (!ready || !showing || background || !isNative || !lock.bio || tries.current) return
    const attempt = generation.current
    const t = setTimeout(() => {
      if (attempt === generation.current) void bio()
    }, 350)
    return () => clearTimeout(t)
  }, [ready, background, showing, lock.bio, bio])

  useEffect(() => {
    if (!wait) return
    const t = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  if (!showing) return null

  const check = async () => {
    const attempt = ++generation.current
    const hash = await hashPin(pin, lock.salt ?? '')
    if (attempt !== generation.current || bioInFlight.current) return
    if (hash === lock.hash) return open()
    thud()
    setPin('')
    tries.current++
    if (tries.current >= MAX_TRIES) {
      tries.current = 0
      setWait(WAIT_S)
      setError('Troppi tentativi')
    } else setError('PIN errato')
  }

  return (
    <div role="dialog" aria-label="Flex è bloccato" aria-modal="true" className="privacy-lock pt-safe pb-safe fixed inset-0 z-[100] flex items-center justify-center bg-black px-6">
      <div className="lock-info flex flex-col items-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-s2">
          <LockIcon size={26} />
        </span>
        <div className="mt-4 text-[22px] font-bold tracking-tight">Flex è protetto</div>
        <div className="mt-1 mb-5 text-center text-[13.5px] text-mute">{bioBusy ? 'Verifica Face ID…' : wait ? `Riprova tra ${wait} secondi` : 'Inserisci il PIN'}</div>
        <PinDots length={pin.length} error={!!error && !pin} />
        <div className="mt-2 mb-5 min-h-4 text-center text-[12.5px] text-down">{error}</div>
      </div>
      <PinPad
        value={pin}
        disabled={wait > 0 || bioBusy}
        onChange={(v) => {
          generation.current++
          setPin(v)
          setError('')
        }}
        onOk={() => void check()}
        onBio={isNative && lock.bio ? () => { generation.current++; void bio() } : undefined}
      />
    </div>
  )
}
