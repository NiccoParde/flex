import { ChevronRight, Timer } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Btn, Sheet, WheelPicker } from './kit'

export const fmtRest = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

const MINUTES = Array.from({ length: 11 }, (_, i) => i)
const SECONDS = Array.from({ length: 12 }, (_, i) => i * 5)

/** Selettore a rotelle minuti : secondi */
export function RestSheet({
  open,
  onClose,
  value,
  onChange,
  title = 'Recupero predefinito',
  children,
}: {
  open: boolean
  onClose: () => void
  value: number
  onChange: (s: number) => void
  title?: string
  children?: ReactNode
}) {
  const [min, setMin] = useState(Math.floor(value / 60))
  const [sec, setSec] = useState(Math.round((value % 60) / 5) * 5 === 60 ? 55 : Math.round((value % 60) / 5) * 5)
  const total = min * 60 + sec
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <WheelPicker
        columns={[
          { values: MINUTES, value: min, onChange: setMin, unit: 'min' },
          { values: SECONDS, value: sec, onChange: setSec, format: (v) => String(v).padStart(2, '0'), unit: 'sec' },
        ]}
      />
      <Btn
        className="mt-4 w-full"
        disabled={total < 5}
        onClick={() => {
          onChange(total)
          onClose()
        }}
      >
        Imposta {fmtRest(total)}
      </Btn>
      {children}
    </Sheet>
  )
}

/** Riga cliccabile con il recupero attuale: apre il selettore */
export function RestRow({ value, onChange }: { value: number; onChange: (s: number) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)} className="press flex w-full items-center gap-3 rounded-2xl bg-s3 px-4 py-3 text-left">
        <Timer size={18} className="text-mute" />
        <span className="flex-1 text-[15px] font-medium">Recupero predefinito</span>
        <span className="num text-[16px] font-semibold">{fmtRest(value)}</span>
        <ChevronRight size={16} className="text-dim" />
      </button>
      {open && <RestSheet open onClose={() => setOpen(false)} value={value} onChange={onChange} />}
    </>
  )
}

/** Recupero di un singolo esercizio: senza scelta vale quello delle impostazioni, 0 lo disattiva */
export function ExerciseRest({ value, fallback, onChange }: { value?: number; fallback: number; onChange: (s?: number) => void }) {
  const [open, setOpen] = useState(false)
  const sec = value ?? fallback
  const close = () => setOpen(false)
  const pick = (s?: number) => {
    onChange(s)
    close()
  }
  return (
    <>
      <button onClick={() => setOpen(true)} className="press flex items-center gap-1.5 py-1 text-[12.5px] font-medium text-mute">
        <Timer size={14} />
        {sec > 0 ? (
          <>
            Recupero <span className="num font-semibold text-white">{fmtRest(sec)}</span>
          </>
        ) : (
          'Recupero disattivato'
        )}
        <ChevronRight size={14} className="text-dim" />
      </button>
      {open && (
        <RestSheet open onClose={close} value={sec || fallback} onChange={onChange} title="Recupero dell’esercizio">
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Btn variant="dark" onClick={() => pick(undefined)}>
              Predefinito {fmtRest(fallback)}
            </Btn>
            <Btn variant="dark" onClick={() => pick(0)}>
              Disattiva
            </Btn>
          </div>
        </RestSheet>
      )}
    </>
  )
}
