/** Tastierino per il PIN, usato sia per sbloccare sia per impostarlo. */
import { Check, Delete, Fingerprint } from 'lucide-react'
import { PIN_MAX, PIN_MIN } from '../lib/lock'
import { tap } from '../lib/native'
import { cx } from './kit'

export function PinDots({ length, error }: { length: number; error?: boolean }) {
  return (
    <div className="flex h-4 items-center justify-center gap-3" aria-label={`${length} cifre inserite`}>
      {Array.from({ length: Math.max(PIN_MIN, length) }, (_, i) => (
        <span key={i} className={cx('h-3 w-3 rounded-full', i < length ? (error ? 'bg-down' : 'bg-white') : 'bg-s3')} />
      ))}
    </div>
  )
}

export function PinPad({ value, onChange, onOk, onBio, disabled }: { value: string; onChange: (v: string) => void; onOk: () => void; onBio?: () => void; disabled?: boolean }) {
  const key = 'press flex h-16 items-center justify-center rounded-full bg-s2 text-[24px] font-semibold disabled:opacity-40'
  const press = (d: string) => {
    tap()
    if (value.length < PIN_MAX) onChange(value + d)
  }
  return (
    <div className="mx-auto grid w-full max-w-[288px] grid-cols-3 gap-3">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
        <button key={d} disabled={disabled} onClick={() => press(d)} className={key}>
          {d}
        </button>
      ))}
      {value.length ? (
        <button aria-label="Cancella" disabled={disabled} onClick={() => (tap(), onChange(value.slice(0, -1)))} className={cx(key, '!bg-transparent')}>
          <Delete size={24} />
        </button>
      ) : onBio ? (
        <button aria-label="Impronta o volto" disabled={disabled} onClick={onBio} className={cx(key, '!bg-transparent')}>
          <Fingerprint size={28} />
        </button>
      ) : (
        <span />
      )}
      <button disabled={disabled} onClick={() => press('0')} className={key}>
        0
      </button>
      <button aria-label="Conferma" disabled={disabled || value.length < PIN_MIN} onClick={onOk} className={cx(key, '!bg-accent text-on-accent')}>
        <Check size={24} strokeWidth={3} />
      </button>
    </div>
  )
}
