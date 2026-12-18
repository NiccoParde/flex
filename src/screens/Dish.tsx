/** Piatto composto: ingredienti a crudo e peso finale cotto → valori per 100 g del piatto pronto. */
import { Plus, Save, Utensils, X } from 'lucide-react'
import { useState } from 'react'
import { useStore } from '../store'
import { saveFood } from '../db/repo'
import { fmtN, scaleN, sumN, uid, nutrientCount } from '../lib/calc'
import { guessMeal } from '../lib/nlp'
import { success } from '../lib/native'
import type { Food, Nutr } from '../lib/types'
import { CatDot } from '../ui/cat-icons'
import { Btn, Card, cx, Header, NumField, SectionTitle, Stepper } from '../ui/kit'
import { FoodPicker } from './AddFood'
import { defaultGrams } from '../lib/portion'
import FoodSheet from './FoodSheet'
import { confirmDelete } from '../ui/confirm'

type Row = { food: Food; grams: number | null }

export default function Dish() {
  const addFood = useStore((s) => s.addFood)
  const bump = useStore((s) => s.bump)
  const [name, setName] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [cooked, setCooked] = useState<number | null>(null)
  const [portions, setPortions] = useState(1)
  const [picking, setPicking] = useState(false)
  const [saved, setSaved] = useState<Food | null>(null)
  const [adding, setAdding] = useState(false)

  const raw = rows.reduce((a, r) => a + (r.grams ?? 0), 0)
  const final = cooked || raw
  const total = sumN(rows.map((r) => scaleN(r.food.per100, r.grams ?? 0)))
  const per = (g: number) => {
    const out = { ...total }
    for (const k of Object.keys(out) as (keyof Nutr)[]) out[k] = final > 0 ? (total[k]! * g) / final : 0
    return out
  }
  const per100: Nutr = per(100)
  const ingredients = rows.filter(r => (r.grams ?? 0) > 0)
  for (const key of ['fib', 'sug', 'sat', 'salt'] as const) {
    if (nutrientCount(ingredients, key) < ingredients.length) delete per100[key]
  }
  const portion = final / portions
  const dirty = () => setSaved(null)

  const save = () => {
    const food: Food = {
      id: 'user:' + uid(),
      name: name.trim(),
      brand: 'Piatto composto',
      cat: 'piatti',
      per100,
      portions: [{ label: 'Porzione', g: Math.max(1, Math.round(portion)) }],
      source: 'custom',
    }
    void saveFood(food)
    setSaved(food)
    bump('dish')
    success()
  }

  const values: [string, number | undefined, string][] = [
    ['Calorie', per100.kcal, 'kcal'],
    ['Proteine', per100.p, 'g'],
    ['Carboidrati', per100.c, 'g'],
    ['Grassi', per100.f, 'g'],
    ['Fibre', per100.fib, 'g'],
    ['Zuccheri', per100.sug, 'g'],
    ['Saturi', per100.sat, 'g'],
    ['Sale', per100.salt, 'g'],
  ]

  return (
    <div className="min-h-full pb-16">
      <Header title="Piatto composto" />
      <div className="px-5">
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            dirty()
          }}
          placeholder="Nome del piatto"
          className="mt-1 h-12 w-full rounded-2xl bg-s2 px-4 text-[16px] font-medium outline-none placeholder:text-dim"
        />

        <SectionTitle>Ingredienti a crudo</SectionTitle>
        {rows.length > 0 && (
          <Card className="!py-1">
            {rows.map((r, i) => (
              <div key={r.food.id + i} className={cx('flex items-center gap-3 py-2', i > 0 && 'border-t border-line')}>
                <CatDot food={r.food} size={34} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium">{r.food.name}</span>
                  <span className="num block text-[12px] text-mute">{fmtN(scaleN(r.food.per100, r.grams ?? 0).kcal)} kcal</span>
                </span>
                <NumField
                  className="w-24 !bg-s3"
                  value={r.grams}
                  suffix="g"
                  onChange={(grams) => {
                    dirty()
                    setRows((x) => x.map((y, j) => (j === i ? { ...y, grams } : y)))
                  }}
                />
                <button
                  aria-label={`Rimuovi ${r.food.name}`}
                  onClick={() =>
                    confirmDelete({
                      title: `Rimuovere «${r.food.name}»?`,
                      action: 'Rimuovi',
                      onOk: () => {
                        dirty()
                        setRows((x) => x.filter((_, j) => j !== i))
                      },
                    })
                  }
                  className="press text-dim"
                >
                  <X size={16} />
                </button>
              </div>
            ))}
          </Card>
        )}
        <Btn variant="dark" icon={Plus} className="mt-2 w-full" onClick={() => setPicking(true)}>
          Ingrediente
        </Btn>

        {rows.length > 0 && raw > 0 && (
          <>
            <SectionTitle>Peso finale cotto</SectionTitle>
            <NumField
              optional
              value={cooked}
              onChange={(v) => {
                dirty()
                setCooked(v)
              }}
              suffix="g"
              placeholder={String(Math.round(raw))}
            />
            <div className="mt-1.5 px-1 text-[12px] text-dim">Pesa il piatto pronto senza il contenitore. Se lasciato vuoto vale il peso a crudo ({fmtN(raw)} g).</div>

            <SectionTitle>Porzioni ottenute</SectionTitle>
            <Card>
              <Stepper
                value={portions}
                step={1}
                min={1}
                max={12}
                int
                unit={portions === 1 ? 'porzione' : 'porzioni'}
                onChange={(n) => {
                  dirty()
                  setPortions(n)
                }}
              />
              <div className="num mt-2 text-center text-[12px] text-mute">
                {fmtN(portion)} g e {fmtN(per(portion).kcal)} kcal a porzione
              </div>
            </Card>

            <SectionTitle>Per 100 g di piatto pronto</SectionTitle>
            <Card>
              <div className="grid grid-cols-4 gap-y-4">
                {values.map(([l, v, u]) => (
                  <div key={l} className="text-center">
                    <div className="num text-[17px] font-semibold">{v == null ? 'N/D' : fmtN(v, l === 'Sale' ? 2 : u === 'g' ? 1 : 0)}</div>
                    <div className="text-[11px] text-mute">
                      {l}
                      {u === 'g' ? ' g' : ''}
                    </div>
                  </div>
                ))}
              </div>
              {values.some(([, v]) => v == null) && <p className="mt-3 text-xs text-mute">N/D indica un dato mancante per almeno un ingrediente.</p>}
            </Card>

            <Btn className="mt-4 w-full" icon={Save} disabled={!name.trim() || !!saved} onClick={save}>
              {saved ? 'Salvato tra i tuoi alimenti' : 'Salva alimento'}
            </Btn>
            {saved && (
              <Btn variant="dark" icon={Utensils} className="mt-2 w-full" onClick={() => setAdding(true)}>
                Aggiungi al diario
              </Btn>
            )}
          </>
        )}
      </div>

      <FoodPicker
        open={picking}
        onClose={() => setPicking(false)}
        title="Ingrediente"
        onPick={(food) => {
          dirty()
          setRows((x) => [...x, { food, grams: defaultGrams(food) }])
          setPicking(false)
        }}
      />
      <FoodSheet
        food={adding ? saved : null}
        open={adding}
        onClose={() => setAdding(false)}
        meal={guessMeal()}
        onAdd={(g, meal) => {
          if (saved) addFood(saved, g, meal)
          setAdding(false)
          success()
        }}
      />
    </div>
  )
}
