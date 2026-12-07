/**
 * Schermata di blocco: copre tutta l'app all'avvio e dopo il tempo scelto in secondo piano.
 * L'app resta montata sotto, così si ritorna dove si era.
 */
import { App as CapApp } from '@capacitor/app'
import { Lock as LockIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { biometricAuth, isNative, setSecure } from '../lib/flex'
import { hashPin } from '../lib/lock'
import { success, thud } from '../lib/native'
import { PinDots, PinPad } from './PinPad'

const MAX_TRIES = 5
const WAIT_S = 30

export default function LockScreen() {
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

  useEffect(() => void setSecure(active), [active])

  // al ritorno dal secondo piano si richiede lo sblocco, se è passato abbastanza tempo
  useEffect(() => {
    if (!active) return
    const away = (hidden: boolean) => {
      if (hidden) {
        left.current ||= Date.now()
        return
      }
      if (left.current && Date.now() - left.current >= useStore.getState().lock.after * 1000) setLocked(true)
      left.current = 0
    }
    if (isNative) {
      const sub = CapApp.addListener('appStateChange', (s) => away(!s.isActive))
      return () => {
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
    tries.current = 0
    success()
  }, [])

  const bio = useCallback(async () => {
    if (await biometricAuth()) open()
  }, [open])

  // la richiesta biometrica compare da sola quando si blocca
  const showing = active && locked
  useEffect(() => {
    if (!showing || !isNative || !useStore.getState().lock.bio) return
    const t = setTimeout(() => void bio(), 350)
    return () => clearTimeout(t)
  }, [showing, bio])

  useEffect(() => {
    if (!wait) return
    const t = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  if (!showing) return null

  const check = async () => {
    if ((await hashPin(pin, lock.salt ?? '')) === lock.hash) return open()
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
    <div role="dialog" aria-label="Flex è bloccato" className="pt-safe pb-safe fixed inset-0 z-[100] mx-auto flex max-w-[480px] flex-col items-center justify-center bg-black px-6">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-s2">
        <LockIcon size={26} />
      </span>
      <div className="mt-4 text-[22px] font-bold tracking-tight">Flex è protetto</div>
      <div className="mt-1 mb-5 text-[13.5px] text-mute">{wait ? `Riprova tra ${wait} secondi` : 'Inserisci il PIN'}</div>
      <PinDots length={pin.length} error={!!error && !pin} />
      <div className="mt-2 mb-5 h-4 text-[12.5px] text-down">{error}</div>
      <PinPad
        value={pin}
        disabled={wait > 0}
        onChange={(v) => {
          setPin(v)
          setError('')
        }}
        onOk={() => void check()}
        onBio={isNative && lock.bio ? () => void bio() : undefined}
      />
    </div>
  )
}
