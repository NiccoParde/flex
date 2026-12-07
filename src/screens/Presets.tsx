/** Pasti fuori casa: scelte rapide per bar, pizzeria, sushi, fast food e ristorante, con porzione e condimenti. */
import { Check, Coffee, Croissant, Fish, Hamburger, Minus, Pizza, Plus, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { foodsByIds } from '../db/repo'
import { fmtN, scaleN, sumN } from '../lib/calc'
import { success, tap } from '../lib/native'
import type { Food, Meal } from '../lib/types'
import { CatDot } from '../ui/cat-icons'
import { Btn, cap, Card, cx, Segmented } from '../ui/kit'

const PLACES: { v: string; label: string; icon: LucideIcon; ids: string[] }[] = [
  {
    v: 'bar',
    label: 'Bar',
    icon: Coffee,
    ids: ['cornetto', 'cornetto-alla-crema', 'pain-au-chocolat', 'cappuccino', 'caffe', 'caffe-macchiato', 'caffellatte', 'spremuta-d-arancia', 'toast', 'tramezzino', 'panino-al-prosciutto', 'spritz'],
  },
  {
    v: 'pizzeria',
    label: 'Pizzeria',
    icon: Pizza,
    ids: ['pizza-margherita', 'pizza-al-taglio', 'focaccia', 'suppli', 'arancino', 'bruschetta', 'birra-alla-spina-media', 'birra-alla-spina-piccola', 'coca-cola', 'tiramisu'],
  },
  { v: 'sushi', label: 'Sushi', icon: Fish, ids: ['sushi', 'sashimi', 'gyoza', 'edamame', 'gamberi', 'vino-bianco', 'birra'] },
  { v: 'fastfood', label: 'Fast food', icon: Hamburger, ids: ['hamburger', 'cheeseburger', 'patatine-fritte', 'nuggets-di-pollo', 'hot-dog', 'kebab', 'piadina', 'coca-cola', 'coca-cola-zero'] },
  {
    v: 'ristorante',
    label: 'Ristorante',
    icon: UtensilsCrossed,
    ids: ['spaghetti-alla-carbonara', 'pasta-all-amatriciana', 'lasagne', 'risotto', 'tagliata-di-manzo', 'insalata-mista', 'pane', 'panna-cotta', 'tiramisu', 'vino-rosso'],
  },
]

/** condimenti con la dose abituale */
const EXTRAS: { id: string; label: string; g: number }[] = [
  { id: 'olio-extravergine-d-oliva', label: 'Olio', g: 10 },
  { id: 'parmigiano-reggiano', label: 'Parmigiano', g: 10 },
  { id: 'maionese', label: 'Maionese', g: 15 },
  { id: 'ketchup', label: 'Ketchup', g: 15 },
  { id: 'zucchero', label: 'Zucchero', g: 5 },
  { id: 'nutella', label: 'Nutella', g: 15 },
  { id: 'marmellata', label: 'Marmellata', g: 20 },
]

const SIZES = { piccola: 0.75, normale: 1, grande: 1.35 }
type Size = keyof typeof SIZES
type Pick = { n: number; size: Size }

const ALL = [...new Set([...PLACES.flatMap((p) => p.ids), ...EXTRAS.map((e) => e.id)])].map((id) => 'crea:' + id)

export default function Presets({ meal, slot, date, onDone }: { meal: Meal; slot?: string; date: string; onDone: () => void }) {
  const addFood = useStore((s) => s.addFood)
  const [foods, setFoods] = useState<Record<string, Food>>({})
  const [place, setPlace] = useState('bar')
  const [picks, setPicks] = useState<Record<string, Pick>>({})
  const [extras, setExtras] = useState<Record<string, number>>({})

  useEffect(() => {
    let live = true
    void foodsByIds(ALL).then((list) => live && setFoods(Object.fromEntries(list.map((f) => [f.id.slice(5), f]))))
    return () => {
      live = false
    }
  }, [])

  const grams = (id: string, p: Pick) => Math.round((foods[id].portions[0]?.g ?? 100) * SIZES[p.size] * p.n)
  const chosen = [
    ...Object.entries(picks)
      .filter(([id]) => foods[id])
      .map(([id, p]) => ({ food: foods[id], g: grams(id, p) })),
    ...EXTRAS.filter((e) => extras[e.id] && foods[e.id]).map((e) => ({ food: foods[e.id], g: e.g * extras[e.id] })),
  ]
  const tot = sumN(chosen.map((c) => scaleN(c.food.per100, c.g)))

  const set = (id: string, p: Pick | null) => {
    tap()
    setPicks((x) => {
      const next = { ...x }
      if (p && p.n > 0) next[id] = p
      else delete next[id]
      return next
    })
  }
  const save = () => {
    chosen.forEach((c) => addFood(c.food, c.g, meal, date, slot))
    success()
    onDone()
  }

  return (
    <div className="mt-4">
      <div className="grid grid-cols-5 gap-1.5">
        {PLACES.map((p) => (
          <button
            key={p.v}
            aria-pressed={place === p.v}
            onClick={() => {
              tap()
              setPlace(p.v)
            }}
            className={cx('press flex flex-col items-center gap-1.5 rounded-2xl py-3', place === p.v ? 'bg-accent text-on-accent' : 'bg-s2')}
          >
            {p.v === 'bar' ? <Croissant size={19} /> : <p.icon size={19} />}
            <span className="text-[11px] font-semibold">{p.label}</span>
          </button>
        ))}
      </div>

      <Card className="mt-3 !py-1">
        {PLACES.find((p) => p.v === place)!.ids.map((id, i) => {
          const f = foods[id]
          if (!f) return null
          const pick = picks[id]
          const base = f.portions[0]
          const g = grams(id, pick ?? { n: 1, size: 'normale' })
          return (
            <div key={id} className={cx('py-2.5', i > 0 && 'border-t border-line')}>
              <div className="flex items-center gap-3">
                <button onClick={() => set(id, pick ? null : { n: 1, size: 'normale' })} className="press flex min-w-0 flex-1 items-center gap-3 text-left">
                  <CatDot food={f} size={34} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-medium">{f.name}</span>
                    <span className="num block truncate text-[12px] text-mute">
                      {cap(base?.label ?? 'porzione')} · {g} g · {fmtN(scaleN(f.per100, g).kcal)} kcal
                    </span>
                  </span>
                </button>
                {pick ? (
                  <span className="flex shrink-0 items-center gap-2">
                    <button aria-label="Uno in meno" onClick={() => set(id, { ...pick, n: pick.n - 1 })} className="press flex h-8 w-8 items-center justify-center rounded-full bg-s3">
                      <Minus size={14} />
                    </button>
                    <span className="num w-4 text-center text-[14px] font-semibold">{pick.n}</span>
                    <button aria-label="Uno in più" onClick={() => set(id, { ...pick, n: Math.min(9, pick.n + 1) })} className="press flex h-8 w-8 items-center justify-center rounded-full bg-s3">
                      <Plus size={14} />
                    </button>
                  </span>
                ) : (
                  <button aria-label={`Aggiungi ${f.name}`} onClick={() => set(id, { n: 1, size: 'normale' })} className="press flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-s3">
                    <Plus size={16} />
                  </button>
                )}
              </div>
              {pick && (
                <Segmented
                  className="anim-fade mt-2"
                  value={pick.size}
                  onChange={(size) => set(id, { ...pick, size })}
                  options={[
                    { v: 'piccola', label: 'Piccola' },
                    { v: 'normale', label: 'Normale' },
                    { v: 'grande', label: 'Abbondante' },
                  ]}
                />
              )}
            </div>
          )
        })}
      </Card>

      <div className="mt-4 mb-2 px-1 text-[12px] text-mute">Condimenti (tocca per aggiungere una dose)</div>
      <div className="flex flex-wrap gap-1.5">
        {EXTRAS.map((e) => {
          const n = extras[e.id] ?? 0
          return (
            <button
              key={e.id}
              onClick={() => {
                tap()
                // dopo quattro dosi il tocco successivo azzera
                setExtras((x) => ({ ...x, [e.id]: n >= 4 ? 0 : n + 1 }))
              }}
              className={cx('press num rounded-full px-3.5 py-2 text-[13px] font-semibold', n ? 'bg-accent text-on-accent' : 'bg-s2 text-mute')}
            >
              {e.label}
              {n > 0 && ` · ${e.g * n} g`}
            </button>
          )
        })}
      </div>

      {chosen.length > 0 && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-10 mx-auto max-w-[480px] bg-gradient-to-t from-black via-black to-transparent px-5 pt-8 pb-4">
          <Btn className="w-full" icon={Check} onClick={save}>
            Aggiungi {chosen.length} · {fmtN(tot.kcal)} kcal
          </Btn>
        </div>
      )}
    </div>
  )
}
