/** Campo di una durata: mostra "1:30" e accetta dalla tastiera numerica "1.30", "1:30" o un numero. */
import { useState } from 'react'
import { fmtSec, parseSec } from '../lib/measure'

export default function TimeInput({
  value,
  onChange,
  unit,
  placeholder = '0:00',
  className,
  label,
}: {
  value: number | null | undefined
  onChange: (sec: number | null) => void
  /** cosa vale un numero scritto senza separatore: secondi (tenute) o minuti (corsa) */
  unit: 'sec' | 'min'
  placeholder?: string
  className?: string
  label?: string
}) {
  // il testo che si sta scrivendo; fuori dalla digitazione si mostra il valore
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      type="text"
      inputMode="decimal"
      enterKeyHint="done"
      aria-label={label ?? 'Tempo'}
      value={draft ?? (value ? fmtSec(value) : '')}
      placeholder={placeholder}
      onFocus={(e) => {
        setDraft(value ? fmtSec(value) : '')
        const el = e.currentTarget
        setTimeout(() => el.select(), 0)
      }}
      onChange={(e) => {
        const raw = e.target.value
        if (!/^\d*([:.,]\d{0,2}){0,2}$/.test(raw)) return
        setDraft(raw)
        onChange(parseSec(raw, unit))
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      className={className}
    />
  )
}
