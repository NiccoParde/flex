/** Gusti: cucine preferite, cosa piace e cosa no. Decidono quali ricette compaiono per prime. */
import { Plus, Search, X } from 'lucide-react'
import { useState } from 'react'
import { useStore, type Tastes } from '../store'
import { findBaseFoods } from '../lib/baseFoods'
import { CUISINE_GROUPS, FOOD_TASTE_GROUPS, FOOD_TASTES } from '../lib/tastes'
import { tap } from '../lib/native'
import { Btn, cx, Sheet } from './kit'
import { confirmDelete } from './confirm'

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

/** ricerca tra gli alimenti di base, con quelli già scelti sotto */
function FoodSearch({ chosen, taken, onChange, placeholder, tone }: { chosen: string[]; taken: string[]; onChange: (v: string[]) => void; placeholder: string; tone: 'like' | 'avoid' }) {
  const [q, setQ] = useState('')
  const found = findBaseFoods(q, taken, 12)
  return (
    <>
      <div className="flex items-center gap-2.5 rounded-full bg-s2 px-4 py-2.5">
        <Search size={16} className="text-mute" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-dim" />
        {q && (
          <button onClick={() => setQ('')} aria-label="Cancella">
            <X size={15} className="text-mute" />
          </button>
        )}
      </div>
      {(q || chosen.length > 0) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {q &&
            found.map((name) => (
              <button
                key={name}
                onClick={() => {
                  tap()
                  onChange([...chosen, name])
                  setQ('')
                }}
                className="press flex items-center gap-1 rounded-full bg-s3 px-3.5 py-2 text-[13px] font-semibold"
              >
                <Plus size={13} /> {name}
              </button>
            ))}
          {q && !found.length && <span className="px-1 py-1 text-[13px] text-mute">Nessun alimento con questo nome.</span>}
          {!q &&
            chosen.map((name) => (
              <button
                key={name}
                aria-label={`Rimuovi ${name}`}
                onClick={() => confirmDelete({ title: `Rimuovere «${name}»?`, action: 'Rimuovi', onOk: () => onChange(chosen.filter((x) => x !== name)) })}
                className={cx('press flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold', tone === 'like' ? 'bg-accent text-on-accent' : 'bg-down/15 text-down')}
              >
                {name} <X size={13} />
              </button>
            ))}
        </div>
      )}
    </>
  )
}

const CHIPS = FOOD_TASTES.map((f) => f.v)

const Group = ({ children }: { children: string }) => <div className="mt-3 mb-1.5 px-1 text-[11px] font-semibold tracking-wide text-dim uppercase">{children}</div>

export function TastesForm({ value, onChange }: { value: Tastes; onChange: (t: Tastes) => void }) {
  const custom = value.foods.filter((f) => !CHIPS.includes(f))
  return (
    <div>
      <div className="px-1 text-[14px] font-semibold">Cucine preferite</div>
      {CUISINE_GROUPS.map((g) => (
        <div key={g.title}>
          <Group>{g.title}</Group>
          <Picks options={g.items} value={value.cuisines} onChange={(cuisines) => onChange({ ...value, cuisines })} />
        </div>
      ))}
      <div className="mt-6 px-1 text-[14px] font-semibold">Alimenti e piatti graditi</div>
      {FOOD_TASTE_GROUPS.map((g) => (
        <div key={g.title}>
          <Group>{g.title}</Group>
          <Picks options={g.items.map((f) => ({ v: f.v, label: f.v }))} value={value.foods} onChange={(foods) => onChange({ ...value, foods })} />
        </div>
      ))}
      <div className="mt-3">
        <FoodSearch
          tone="like"
          placeholder="Altri alimenti: salmone, zucchine…"
          chosen={custom}
          taken={[...value.foods, ...value.dislikes]}
          onChange={(next) => onChange({ ...value, foods: [...value.foods.filter((f) => CHIPS.includes(f)), ...next] })}
        />
      </div>
      <div className="mt-5 mb-2 px-1 text-[12px] text-mute">Ingredienti da escludere</div>
      <FoodSearch tone="avoid" placeholder="Es. funghi, cipolla…" chosen={value.dislikes} taken={[...value.foods, ...value.dislikes]} onChange={(dislikes) => onChange({ ...value, dislikes })} />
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
