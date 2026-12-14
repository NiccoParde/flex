/** Blocco privacy: PIN, impronta o volto, tempo dopo il quale richiederlo di nuovo. */
import { Fingerprint, KeyRound, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { isIOS, biometricAuth, biometricAvailable } from '../lib/flex'
import { hashPin, newSalt, PIN_MAX, PIN_MIN } from '../lib/lock'
import { success, thud } from '../lib/native'
import { Card, Header, Segmented, Sheet, Tile, Toggle } from '../ui/kit'
import { PinDots, PinPad } from '../ui/PinPad'

type Ask = { for: 'on' | 'change' | 'off'; step: 'old' | 'new' | 'again' }

export default function Privacy() {
  const lock = useStore((s) => s.lock)
  const setLock = useStore((s) => s.setLock)
  const on = lock.on && !!lock.hash
  const [ask, setAsk] = useState<Ask | null>(null)
  const [pin, setPin] = useState('')
  const [first, setFirst] = useState('')
  const [error, setError] = useState('')
  const [canBio, setCanBio] = useState(false)
  const [bioError, setBioError] = useState('')
  useEffect(() => void biometricAvailable().then(setCanBio), [])

  const start = (a: Ask) => {
    setPin('')
    setFirst('')
    setError('')
    setAsk(a)
  }
  const fail = (msg: string) => {
    thud()
    setPin('')
    setError(msg)
  }

  const confirm = async () => {
    if (!ask) return
    if (ask.step === 'old') {
      if ((await hashPin(pin, lock.salt ?? '')) !== lock.hash) return fail('PIN errato')
      if (ask.for === 'off') {
        setLock({ on: false, hash: undefined, salt: undefined, bio: false })
        success()
        return setAsk(null)
      }
      return start({ for: ask.for, step: 'new' })
    }
    if (ask.step === 'new') {
      setFirst(pin)
      setPin('')
      setError('')
      return setAsk({ for: ask.for, step: 'again' })
    }
    if (pin !== first) {
      start({ for: ask.for, step: 'new' })
      return setError('I due PIN non coincidono')
    }
    const salt = newSalt()
    setLock({ on: true, salt, hash: await hashPin(pin, salt) })
    success()
    setAsk(null)
  }

  const title = ask?.step === 'old' ? 'PIN attuale' : ask?.step === 'again' ? 'Ripeti il PIN' : 'Nuovo PIN'

  return (
    <div className="min-h-full pb-12">
      <Header title="Privacy" />
      <div className="px-5">
        <Card className="!py-2">
          <div className="flex items-center gap-3 py-2">
            <Tile icon={ShieldCheck} color="#2fd27a" size={30} />
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-medium">Blocco dell’app</div>
              <div className="text-[12.5px] leading-snug text-mute">Richiede il PIN per vedere diario, misure e foto</div>
            </div>
            <Toggle on={on} onChange={(v) => start(v ? { for: 'on', step: 'new' } : { for: 'off', step: 'old' })} label="Blocco dell’app" />
          </div>
          {on && (
            <>
              <div className="flex items-center gap-3 border-t border-line py-2">
                <Tile icon={Fingerprint} color="#4f8cff" size={30} />
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-medium">{isIOS ? "Face ID o Touch ID" : "Impronta o volto"}</div>
                  <div className={`text-[12.5px] leading-snug ${bioError ? 'text-down' : 'text-mute'}`}>{bioError || (canBio ? 'Con il PIN come alternativa' : 'Non disponibile su questo dispositivo')}</div>
                </div>
                <Toggle
                  on={lock.bio && canBio}
                  label={isIOS ? "Face ID o Touch ID" : "Impronta o volto"}
                  onChange={async (v) => {
                    setBioError('')
                    if (!v) setLock({ bio: false })
                    else if (canBio) {
                      const result = await biometricAuth()
                      if (result.ok) setLock({ bio: true })
                      else setBioError('Verifica non riuscita. Il PIN resta disponibile; riprova ad attivare Face ID.')
                    }
                  }}
                />
              </div>
              <button onClick={() => start({ for: 'change', step: 'old' })} className="press flex w-full items-center gap-3 border-t border-line py-2 text-left">
                <Tile icon={KeyRound} color="#ffa53d" size={30} />
                <span className="text-[15px] font-medium">Cambia PIN</span>
              </button>
              <div className="border-t border-line py-3">
                <div className="mb-2 text-[13.5px] font-medium">Richiedi dopo l’uscita dall’app</div>
                <Segmented
                  value={String(lock.after)}
                  onChange={(v) => setLock({ after: Number(v) })}
                  options={[
                    { v: '0', label: 'Subito' },
                    { v: '30', label: '30 s' },
                    { v: '60', label: '1 min' },
                    { v: '300', label: '5 min' },
                  ]}
                />
              </div>
            </>
          )}
        </Card>
        <div className="mt-3 px-1 text-[12.5px] leading-relaxed text-mute">
          Il blocco sospende le attività in tempo reale salvo se abiliti “Mostra anche con PIN” in Impostazioni. I widget nascondono i dati al prossimo aggiornamento di iOS. Il PIN non cifra i dati e gli screenshot restano possibili. Conserva un backup.
        </div>
      </div>

      <Sheet open={!!ask} onClose={() => setAsk(null)} title={title}>
        <div className="mb-3 text-center text-[13px] text-mute">
          Da {PIN_MIN} a {PIN_MAX} cifre
        </div>
        <PinDots length={pin.length} />
        <div className="mt-2 mb-3 h-4 text-center text-[12.5px] text-down">{error}</div>
        <PinPad
          value={pin}
          onChange={(v) => {
            setPin(v)
            setError('')
          }}
          onOk={() => void confirm()}
        />
      </Sheet>
    </div>
  )
}
