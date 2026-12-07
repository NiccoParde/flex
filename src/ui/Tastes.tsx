/** Gusti: cucine preferite, cosa piace e cosa no. Decidono quali ricette compaiono per prime. */
import { Plus, Search, X } from 'lucide-react'
import { useState } from 'react'
import { useStore, type Tastes } from '../store'
import { CUISINES, findPantry, FOOD_TASTES, ingredient } from '../lib/recipes'
import { tap } from '../lib/native'
import { Btn, cx, Sheet } from './kit'

export const EMPTY_TASTES: Tastes = { cuisines: [], foods: [], dislikes: [] }

function Picks({ options, value, onChange }: { options: { v: string; label: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o.v)
        return (
          <button
            key={o.v}
            aria-pressed={on}
            onClick={() => {
              tap()
              onChange(on ? value.filter((x) => x !== o.v) : [...value, o.v])
            }}
            className={cx('press rounded-full px-3.5 py-2 text-[13px] font-semibold', on ? 'bg-accent text-on-accent' : 'bg-s2 text-mute')}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function TastesForm({ value, onChange }: { value: Tastes; onChange: (t: Tastes) => void }) {
  const [q, setQ] = useState('')
  const found = findPantry(q, value.dislikes)
  return (
    <div>
      <div className="mb-2 px-1 text-[12px] text-mute">Cucine preferite</div>
      <Picks options={CUISINES} value={value.cuisines} onChange={(cuisines) => onChange({ ...value, cuisines })} />
      <div className="mt-5 mb-2 px-1 text-[12px] text-mute">Alimenti e piatti graditi</div>
      <Picks options={FOOD_TASTES} value={value.foods} onChange={(foods) => onChange({ ...value, foods })} />
      <div className="mt-5 mb-2 px-1 text-[12px] text-mute">Ingredienti da escludere</div>
      <div className="flex items-center gap-2.5 rounded-full bg-s2 px-4 py-2.5">
        <Search size={16} className="text-mute" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Es. funghi, cipolla…" className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-dim" />
      </div>
      {(found.length > 0 || value.dislikes.length > 0) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {found.map((i) => (
            <button
              key={i.key}
              onClick={() => {
                tap()
                onChange({ ...value, dislikes: [...value.dislikes, i.key] })
                setQ('')
              }}
              className="press flex items-center gap-1 rounded-full bg-s3 px-3.5 py-2 text-[13px] font-semibold"
            >
              <Plus size={13} /> {i.name}
            </button>
          ))}
          {!q &&
            value.dislikes.map((k) => (
              <button
                key={k}
                aria-label={`Riammetti ${ingredient(k)?.name}`}
                onClick={() => onChange({ ...value, dislikes: value.dislikes.filter((x) => x !== k) })}
                className="press flex items-center gap-1.5 rounded-full bg-down/15 px-3.5 py-2 text-[13px] font-semibold text-down"
              >
                {ingredient(k)?.name} <X size={13} />
              </button>
            ))}
        </div>
      )}
    </div>
  )
}

export function TastesSheet({ open, onClose, first }: { open: boolean; onClose: () => void; first?: boolean }) {
  const tastes = useStore((s) => s.tastes)
  const setTastes = useStore((s) => s.setTastes)
  const [draft, setDraft] = useState<Tastes | null>(null)
  const value = draft ?? tastes ?? EMPTY_TASTES
  const close = (t: Tastes | null) => {
    // alla prima richiesta anche "Più tardi" conta come risposta: non si ripresenta a ogni avvio
    if (t) setTastes(t)
    else if (first) setTastes(EMPTY_TASTES)
    setDraft(null)
    onClose()
  }
  return (
    <Sheet open={open} onClose={() => close(null)} title="I tuoi gusti" full>
      {first && <div className="mb-4 text-[13px] leading-snug text-mute">Le ricette che corrispondono compaiono per prime. Si possono modificare in qualsiasi momento dalle impostazioni.</div>}
      <TastesForm value={value} onChange={setDraft} />
      <Btn className="mt-6 w-full" onClick={() => close(value)}>
        Salva
      </Btn>
      {first && (
        <button onClick={() => close(null)} className="press mt-2 w-full py-2 text-[13.5px] font-medium text-mute">
          Più tardi
        </button>
      )}
    </Sheet>
  )
}
