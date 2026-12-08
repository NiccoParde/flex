/** Confronto rapido tra due alimenti (da database o codice a barre): calorie, proteine, fibre, saturi e sale. */
import { Plus, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useStore } from '../store'
import { fmtN, scaleN } from '../lib/calc'
import type { Food, Nutr } from '../lib/types'
import { FoodPicker } from '../screens/AddFood'
import { unitPortion } from '../lib/portion'
import { CatDot } from './cat-icons'
import { Card, cx, Segmented } from './kit'

/** better: 1 = meglio se più alto, -1 = meglio se più basso, 0 = neutro */
const ROWS: { k: keyof Nutr; label: string; unit: string; better: -1 | 0 | 1; color: string }[] = [
  { k: 'kcal', label: 'Calorie', unit: 'kcal', better: 0, color: '#ff6b5a' },
  { k: 'p', label: 'Proteine', unit: 'g', better: 1, color: 'var(--color-pro)' },
  { k: 'fib', label: 'Fibre', unit: 'g', better: 1, color: 'var(--color-fib)' },
  { k: 'sat', label: 'Grassi saturi', unit: 'g', better: -1, color: 'var(--color-sat)' },
  { k: 'salt', label: 'Sale', unit: 'g', better: -1, color: 'var(--color-salt)' },
]

export default function Compare() {
  const bump = useStore((s) => s.bump)
  const [foods, setFoods] = useState<[Food | null, Food | null]>([null, null])
  const [slot, setSlot] = useState<0 | 1 | null>(null)
  const [basis, setBasis] = useState<'100' | 'porzione'>('100')
  const [a, b] = foods

  const grams = (f: Food) => (basis === '100' ? 100 : (unitPortion(f)?.g ?? f.portions[0]?.g ?? 100))
  const value = (f: Food, k: keyof Nutr) => (f.per100[k] == null ? null : scaleN(f.per100, grams(f))[k]!)

  const pick = (f: Food) => {
    if (slot == null) return
    const next: [Food | null, Food | null] = slot === 0 ? [f, b] : [a, f]
    setFoods(next)
    setSlot(null)
    if (next[0] && next[1]) bump('compare')
  }

  return (
    <Card>
      <div className="grid grid-cols-2 gap-2">
        {foods.map((f, i) => (
          <button key={i} onClick={() => setSlot(i as 0 | 1)} className="press flex min-h-[92px] flex-col items-center justify-center gap-1.5 rounded-2xl bg-s3 px-2 py-3 text-center">
            {f ? (
              <>
                {f.image ? <img src={f.image} alt="" className="h-9 w-9 rounded-full bg-[#fff] object-contain" /> : <CatDot food={f} size={36} />}
                <span className="line-clamp-2 text-[12.5px] leading-tight font-semibold">{f.name}</span>
                {basis === 'porzione' && <span className="num text-[11px] text-mute">{grams(f)} g</span>}
              </>
            ) : (
              <>
                <Plus size={20} className="text-mute" />
                <span className="text-[12.5px] font-semibold text-mute">{i === 0 ? 'Primo alimento' : 'Secondo alimento'}</span>
              </>
            )}
          </button>
        ))}
      </div>

      {a && b && (
        <div className="anim-fade mt-3">
          <Segmented
            value={basis}
            onChange={setBasis}
            options={[
              { v: '100', label: 'Per 100 g' },
              { v: 'porzione', label: 'Per porzione' },
            ]}
          />
          <div className="mt-2">
            {ROWS.map((r, i) => {
              const x = value(a, r.k)
              const y = value(b, r.k)
              const diff = x != null && y != null ? x - y : null
              const win = diff == null || !r.better || Math.abs(diff) < 0.05 ? null : diff * r.better > 0 ? 0 : 1
              const cell = (v: number | null, side: 0 | 1) => (
                <span className={cx('num text-[16px] font-semibold', win === side && 'text-up', side === 1 && 'text-right')}>{v == null ? '–' : fmtN(v, r.unit === 'g' ? 1 : 0)}</span>
              )
              return (
                <div key={r.k} className={cx('grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-2.5', i > 0 && 'border-t border-line')}>
                  {cell(x, 0)}
                  <span className="flex flex-col items-center">
                    <span className="flex items-center gap-1.5 text-[12.5px] font-medium">
                      <span className="h-2 w-2 rounded-full" style={{ background: r.color }} />
                      {r.label}
                    </span>
                    <span className="num text-[11px] text-dim">{diff == null ? 'Dato mancante' : `Differenza ${fmtN(Math.abs(diff), r.unit === 'g' ? 1 : 0)} ${r.unit}`}</span>
                  </span>
                  {cell(y, 1)}
                </div>
              )
            })}
          </div>
          <button onClick={() => setFoods([null, null])} className="press mt-1 flex w-full items-center justify-center gap-2 border-t border-line pt-3 text-[13px] font-medium text-mute">
            <RotateCcw size={14} /> Nuovo confronto
          </button>
        </div>
      )}
      <FoodPicker open={slot != null} onClose={() => setSlot(null)} onPick={pick} title={slot === 0 ? 'Primo alimento' : 'Secondo alimento'} />
    </Card>
  )
}
