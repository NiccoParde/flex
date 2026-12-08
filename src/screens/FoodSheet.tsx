import { Apple, Coffee, Heart, Moon, Trash2, Utensils, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { fmtN, scaleN } from '../lib/calc'
import { defaultGrams, unitPortion } from '../lib/portion'
import type { Food, Meal } from '../lib/types'
import { Btn, cap, cx, NumField, Sheet } from '../ui/kit'
import { CatDot } from '../ui/cat-icons'
import { MacroSplit } from '../ui/charts'

export const MEALS: { v: Meal; label: string; icon: LucideIcon }[] = [
  { v: 'colazione', label: 'Colazione', icon: Coffee },
  { v: 'pranzo', label: 'Pranzo', icon: Utensils },
  { v: 'spuntino', label: 'Spuntino', icon: Apple },
  { v: 'cena', label: 'Cena', icon: Moon },
]

const NS_COLOR: Record<string, string> = { a: '#038141', b: '#85bb2f', c: '#fecb02', d: '#ee8100', e: '#e63e11' }

export function NutriRow({ label, v, unit = 'g', sub, dot }: { label: string; v?: number; unit?: string; sub?: boolean; dot?: string }) {
  return (
    <div className={cx('flex items-center justify-between py-2', sub ? 'pl-4 text-[13px] text-mute' : 'border-t border-line text-[14px]')}>
      <span className="flex items-center gap-2">
        {dot && <span className="h-2 w-2 rounded-full" style={{ background: dot }} />}
        {label}
      </span>
      <span className="num font-medium">{v == null ? '–' : `${fmtN(v, 1)} ${unit}`}</span>
    </div>
  )
}

export default function FoodSheet({
  food,
  open,
  onClose,
  onAdd,
  initialGrams,
  meal,
  onMeal,
  onDelete,
  cta = 'Aggiungi',
}: {
  food: Food | null
  open: boolean
  onClose: () => void
  onAdd: (grams: number, meal: Meal) => void
  initialGrams?: number
  meal: Meal
  onMeal?: (m: Meal) => void
  onDelete?: () => void
  cta?: string
}) {
  const favs = useStore((s) => s.favorites)
  const toggleFav = useStore((s) => s.toggleFav)
  const [grams, setGrams] = useState<number | null>(100)
  const [m, setM] = useState<Meal>(meal)
  useEffect(() => {
    if (food) setGrams(initialGrams ?? defaultGrams(food))
    setM(meal)
  }, [food, initialGrams, meal])
  if (!food) return null
  const n = scaleN(food.per100, grams ?? 0)
  const fav = favs.includes(food.id)
  const unit = unitPortion(food)
  const own = unit && !food.portions.includes(unit) ? [unit, ...food.portions] : food.portions
  const portions = [...own, ...(own.some((p) => p.g === 100) ? [] : [{ label: '100 g', g: 100 }])]

  return (
    <Sheet open={open} onClose={onClose}>
      <div className="flex items-start gap-3">
        {food.image ? (
          <img src={food.image} alt="" className="h-12 w-12 shrink-0 rounded-2xl bg-[#fff] object-contain" />
        ) : (
          <CatDot food={food} size={48} />
        )}
        <div className="min-w-0 flex-1">
          <div className="text-[19px] leading-tight font-semibold">{food.name}</div>
          <div className="mt-0.5 flex items-center gap-2 text-[13px] text-mute">
            {food.brand && <span className="truncate">{food.brand}</span>}
            <span>{food.source === 'crea' ? 'Tabelle CREA' : food.source === 'off' ? 'Open Food Facts' : /^(gz:|fb:|tg:|mealdb:|wb)/.test(food.id) ? 'Ricetta' : 'Personale'}</span>
            {food.nutriscore && (
              <span
                className="rounded px-1.5 text-[11px] font-bold text-[#000] uppercase"
                style={{ background: NS_COLOR[food.nutriscore] ?? '#888' }}
              >
                {food.nutriscore}
              </span>
            )}
          </div>
        </div>
        <button onClick={() => toggleFav(food.id)} className="press flex h-10 w-10 items-center justify-center rounded-full bg-s2">
          <Heart size={18} className={fav ? 'fill-[#ff4fa0] text-[#ff4fa0]' : 'text-mute'} />
        </button>
      </div>

      <div className="mt-5 text-center">
        <div className="num text-[48px] leading-none font-bold tracking-tighter">{fmtN(n.kcal)}</div>
        <div className="mt-1 text-[13px] text-mute">kcal</div>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        {[
          { l: 'Proteine', v: n.p, c: 'var(--color-pro)' },
          { l: 'Carboidrati', v: n.c, c: 'var(--color-carb)' },
          { l: 'Grassi', v: n.f, c: 'var(--color-fat)' },
        ].map((x) => (
          <div key={x.l} className="rounded-2xl bg-s2 py-2.5">
            <div className="num text-[17px] font-semibold">{fmtN(x.v, 1)} g</div>
            <div className="flex items-center justify-center gap-1.5 text-[11.5px] text-mute">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: x.c }} />
              {x.l}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3">
        <MacroSplit p={n.p} c={n.c} f={n.f} />
      </div>

      <div className="no-scrollbar -mx-5 mt-5 flex gap-2 overflow-x-auto px-5">
        {portions.map((p) => (
          <button
            key={p.label + p.g}
            onClick={() => setGrams(p.g)}
            className={cx(
              'shrink-0 rounded-full px-3.5 py-2 text-[13px] font-medium',
              grams === p.g ? 'bg-accent text-on-accent' : 'bg-s2',
            )}
          >
            {cap(p.label)} {p.label !== `${p.g} g` && <span className="opacity-60">{p.g} g</span>}
          </button>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <NumField value={grams} onChange={setGrams} suffix="g" className="flex-1" />
        {[0.5, 2].map((k) => (
          <button
            key={k}
            onClick={() => setGrams((g) => Math.round((g ?? 0) * k))}
            className="press rounded-2xl bg-s2 px-4 text-[14px] font-semibold"
          >
            {k === 0.5 ? '½' : '×2'}
          </button>
        ))}
      </div>

      <div className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5">
        {MEALS.map((x) => (
          <button
            key={x.v}
            onClick={() => {
              setM(x.v)
              onMeal?.(x.v)
            }}
            className={cx(
              'flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium',
              m === x.v ? 'bg-accent text-on-accent' : 'bg-s2',
            )}
          >
            <x.icon size={15} strokeWidth={2.2} />
            {x.label}
          </button>
        ))}
      </div>

      <details className="mt-4">
        <summary className="cursor-pointer text-[13px] font-medium text-mute">Valori completi</summary>
        <div className="mt-1">
          <NutriRow label="Energia" v={n.kcal} unit="kcal" />
          <NutriRow label="Grassi" v={n.f} dot="var(--color-fat)" />
          <NutriRow label="Di cui saturi" v={food.per100.sat != null ? n.sat : undefined} dot="var(--color-sat)" sub />
          <NutriRow label="Carboidrati" v={n.c} dot="var(--color-carb)" />
          <NutriRow label="Di cui zuccheri" v={food.per100.sug != null ? n.sug : undefined} dot="var(--color-sug)" sub />
          <NutriRow label="Fibre" v={food.per100.fib != null ? n.fib : undefined} dot="var(--color-fib)" />
          <NutriRow label="Proteine" v={n.p} dot="var(--color-pro)" />
          <NutriRow label="Sale" v={food.per100.salt != null ? n.salt : undefined} dot="var(--color-salt)" />
          <div className="pt-2 text-[11.5px] text-dim">Per 100 g: {fmtN(food.per100.kcal)} kcal</div>
        </div>
      </details>

      <div className="mt-5 flex gap-2">
        {onDelete && <Btn variant="danger" icon={Trash2} onClick={onDelete} />}
        <Btn className="flex-1" disabled={!grams} onClick={() => onAdd(grams ?? 0, m)}>
          {cta}
        </Btn>
      </div>
    </Sheet>
  )
}
