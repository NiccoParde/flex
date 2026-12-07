import { Check, ChefHat, Clock, Flame, Loader2, Plus, Search, ShoppingBasket, Users, WifiOff, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNav } from '../nav'
import { useStore } from '../store'
import { dayKey, dayTotals, fmtN } from '../lib/calc'
import { gradeMeal } from '../lib/grade'
import { guessMeal } from '../lib/nlp'
import { success, tap } from '../lib/native'
import { COMMON, findPantry, ingredient, matchRecipe, perServing, recipeFood, searchRecipes, type Match, type SearchResult } from '../lib/recipes'
import { GradeBadge, GradeSheet } from '../ui/Grade'
import { Btn, Card, cx, Empty, Header, Segmented, SectionTitle, Stepper, Tile, Toggle } from '../ui/kit'
import FoodSheet from './FoodSheet'

const credit = 'Ricette e foto: TheMealDB (testi in inglese). Tempo, porzioni e valori nutrizionali sono stime di Flex.'

/** voto di una porzione, con gli ingredienti della ricetta */
function useGrade(match: Match, servings: number) {
  const goal = useStore((s) => s.profile.goal)
  const targets = useStore((s) => s.targets)
  const r = match.recipe
  const type = r.category === 'Breakfast' ? 'colazione' : r.category === 'Dessert' ? 'spuntino' : 'pranzo'
  const items = r.ingredients.flatMap((x) => (x.ing ? [{ food: { name: x.en, cat: x.ing.cat, per100: x.ing.n }, grams: x.grams / servings }] : []))
  return { goal, result: gradeMeal(items, type, goal, targets) }
}

function Result({ match, onOpen }: { match: Match; onOpen: () => void }) {
  const r = match.recipe
  const per = perServing(r)
  const { result } = useGrade(match, r.servings)
  return (
    <Card className="!p-3" onClick={onOpen}>
      <div className="flex gap-3">
        <img src={`${r.image}/small`} alt="" loading="lazy" className="h-24 w-24 shrink-0 rounded-2xl bg-s3 object-cover" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <div className="line-clamp-2 min-w-0 flex-1 text-[14.5px] leading-tight font-semibold">{r.name}</div>
            {result && <GradeBadge grade={result.grade} size={26} />}
          </div>
          <div className="num mt-1 text-[12px] text-mute">
            ~{r.minutes} min · {fmtN(per.kcal)} kcal a porzione
          </div>
          <div className="num text-[12px] text-mute">
            P {fmtN(per.p)} · C {fmtN(per.c)} · G {fmtN(per.f)}
          </div>
          <div className={cx('mt-1 line-clamp-1 text-[12px]', match.missing.length ? 'text-warn' : 'text-up')}>
            {match.missing.length ? `Mancano: ${match.missing.join(', ')}` : 'Hai tutto'}
          </div>
        </div>
      </div>
    </Card>
  )
}

function RecipeScreen({ match }: { match: Match }) {
  const r = match.recipe
  const { addFood, kitchen } = useStore()
  const [servings, setServings] = useState(r.servings)
  const [gradeOpen, setGradeOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)
  const per = perServing(r, servings)
  const food = useMemo(() => recipeFood(r, servings), [r, servings])
  const { result, goal } = useGrade(match, servings)
  const missing = new Set(matchRecipe(r, kitchen.pantry, kitchen.basics).missing)
  return (
    <div className="min-h-full pb-12">
      <Header title="Ricetta" />
      <div className="px-5">
        <img src={r.image} alt="" className="mt-1 aspect-[4/3] w-full rounded-3xl bg-s2 object-cover" />
        <h1 className="mt-4 text-[24px] leading-tight font-bold tracking-tight">{r.name}</h1>
        <div className="mt-1 text-[13px] text-mute">{[r.area, r.category].filter(Boolean).join(' · ')}</div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { i: Clock, c: '#4f8cff', v: `~${r.minutes}′`, l: 'tempo' },
            { i: Flame, c: '#ff6b5a', v: fmtN(per.kcal), l: 'kcal a porzione' },
            { i: Users, c: '#8f5cf7', v: String(servings), l: servings === 1 ? 'porzione' : 'porzioni' },
          ].map((x) => (
            <Card key={x.l} className="!p-3.5">
              <Tile icon={x.i} color={x.c} size={24} />
              <div className="num mt-2 text-[18px] font-semibold">{x.v}</div>
              <div className="text-[11.5px] text-mute">{x.l}</div>
            </Card>
          ))}
        </div>

        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          {[
            { l: 'Proteine', v: per.p, c: 'var(--color-pro)' },
            { l: 'Carboidrati', v: per.c, c: 'var(--color-carb)' },
            { l: 'Grassi', v: per.f, c: 'var(--color-fat)' },
          ].map((x) => (
            <div key={x.l} className="rounded-2xl bg-s2 py-2.5">
              <div className="num text-[17px] font-semibold">{fmtN(x.v)} g</div>
              <div className="flex items-center justify-center gap-1.5 text-[11.5px] text-mute">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: x.c }} />
                {x.l}
              </div>
            </div>
          ))}
        </div>

        {result && (
          <Card className="mt-2 !p-3" onClick={() => setGradeOpen(true)}>
            <div className="flex items-center gap-3">
              <GradeBadge grade={result.grade} />
              <span className="text-[14px] font-semibold">Voto della porzione</span>
            </div>
          </Card>
        )}

        <SectionTitle>Porzioni</SectionTitle>
        <Card>
          <Stepper value={servings} step={1} min={1} max={12} int unit={servings === 1 ? 'porzione' : 'porzioni'} onChange={setServings} />
          <div className="mt-2 text-center text-[11.5px] text-dim">Stima di Flex: cambiala se ne fai di più o di meno.</div>
        </Card>

        <SectionTitle>Ingredienti</SectionTitle>
        <Card className="!py-1">
          {r.ingredients.map((x, i) => {
            const name = x.ing?.name || x.en
            const no = missing.has(name)
            return (
              <div key={i} className={cx('flex items-center gap-3 py-2.5', i > 0 && 'border-t border-line')}>
                <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full', no ? 'bg-s3 text-warn' : 'bg-up/15 text-up')}>
                  {no ? <Plus size={13} /> : <Check size={13} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-medium">{name}</div>
                  {x.ing?.name && x.ing.name.toLowerCase() !== x.en.toLowerCase() && <div className="truncate text-[11.5px] text-dim">{x.en}</div>}
                </div>
                <span className="shrink-0 text-right text-[12.5px] text-mute">{x.measure}</span>
              </div>
            )
          })}
        </Card>

        <SectionTitle>Preparazione</SectionTitle>
        <Card>
          <div className="flex flex-col gap-2.5 text-[14px] leading-relaxed" lang="en">
            {r.instructions
              .split(/\r?\n+/)
              .filter((p) => p.trim().length > 2)
              .map((p, i) => (
                <p key={i}>{p.trim()}</p>
              ))}
          </div>
        </Card>

        <Btn className="mt-4 w-full" icon={added ? Check : Plus} onClick={() => setAdding(true)}>
          {added ? 'Aggiunta al diario' : 'Aggiungi al diario'}
        </Btn>
        <div className="mt-3 px-1 text-[11.5px] leading-relaxed text-dim">{credit}</div>
      </div>

      <GradeSheet open={gradeOpen} onClose={() => setGradeOpen(false)} result={result} title="Voto della porzione" goal={goal} />
      <FoodSheet
        food={adding ? food : null}
        open={adding}
        onClose={() => setAdding(false)}
        meal={guessMeal()}
        cta="Aggiungi"
        onAdd={(grams, meal) => {
          addFood(food, grams, meal)
          setAdding(false)
          setAdded(true)
          success()
        }}
      />
    </div>
  )
}

export default function Recipes() {
  const nav = useNav()
  const { kitchen, setKitchen, log, targets } = useStore()
  const [q, setQ] = useState('')
  const [res, setRes] = useState<SearchResult | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const { pantry } = kitchen
  const left = Math.round((targets.kcal - dayTotals(log, dayKey()).kcal) / 10) * 10
  const canSearch = pantry.some((k) => !ingredient(k)?.base)

  // cambiando dispensa o limiti i risultati vecchi non valgono più
  const change = (p: Parameters<typeof setKitchen>[0]) => {
    setKitchen(p)
    setRes(null)
    setError(false)
  }
  const toggle = (k: string) => {
    tap()
    change({ pantry: pantry.includes(k) ? pantry.filter((x) => x !== k) : [...pantry, k] })
    setQ('')
  }

  const search = async () => {
    tap()
    setError(false)
    setRes(null)
    setBusy('Cerco le ricette…')
    try {
      setRes(await searchRecipes(kitchen, (done, total) => setBusy(`Leggo le ricette: ${done} di ${total}`)))
    } catch {
      setError(true)
    }
    setBusy(null)
  }

  const why = res
    ? [res.overKcal && `${res.overKcal} superano le calorie`, res.overTime && `${res.overTime} richiedono più tempo`, res.overMissing && `${res.overMissing} chiedono troppi ingredienti in più`]
        .filter(Boolean)
        .join(', ')
    : ''
  const suggestions = findPantry(q, pantry)

  return (
    <div className="min-h-full pb-12">
      <Header title="Ricette" />
      <div className="px-5">
        <SectionTitle>Cosa hai in casa</SectionTitle>
        <div className="flex items-center gap-2.5 rounded-full bg-s2 px-4 py-3">
          <Search size={17} className="text-mute" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca un alimento…" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
          {q && (
            <button onClick={() => setQ('')} aria-label="Cancella">
              <X size={16} className="text-mute" />
            </button>
          )}
        </div>
        {q && (
          <div className="mt-2 flex flex-wrap gap-2">
            {suggestions.map((i) => (
              <button key={i.key} onClick={() => toggle(i.key)} className="press flex items-center gap-1 rounded-full bg-s3 px-3.5 py-2 text-[13px] font-semibold">
                <Plus size={14} /> {i.name}
              </button>
            ))}
            {!suggestions.length && <span className="px-1 text-[13px] text-mute">Nessun alimento con questo nome.</span>}
          </div>
        )}

        {pantry.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {pantry.map((k) => (
              <button key={k} onClick={() => toggle(k)} aria-label={`Togli ${ingredient(k)?.name}`} className="press flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-2 text-[13px] font-semibold text-on-accent">
                {ingredient(k)?.name} <X size={13} />
              </button>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {COMMON.filter((k) => !pantry.includes(k)).map((k) => (
            <button key={k} onClick={() => toggle(k)} className="press rounded-full bg-s2 px-3.5 py-2 text-[13px] font-semibold text-mute">
              {ingredient(k)?.name}
            </button>
          ))}
        </div>

        <Card className="mt-3">
          <div className="flex items-center gap-3">
            <Tile icon={ShoppingBasket} color="#2fd27a" size={32} />
            <div className="min-w-0 flex-1">
              <div className="text-[14.5px] font-semibold">Ho le basi</div>
              <div className="text-[12px] text-mute">Sale, olio, spezie, aceto, zucchero, farina, brodo</div>
            </div>
            <Toggle on={kitchen.basics} onChange={(basics) => change({ basics })} label="Ho le basi" />
          </div>
        </Card>

        <SectionTitle action={left >= 150 ? `Mi restano ${left}` : undefined} onAction={() => change({ maxKcal: left })}>
          Calorie massime
        </SectionTitle>
        <Card>
          <Stepper value={kitchen.maxKcal} step={50} min={100} max={2500} int unit="kcal a porzione" onChange={(maxKcal) => change({ maxKcal })} />
        </Card>

        <SectionTitle>Tempo che hai</SectionTitle>
        <Segmented
          value={String(kitchen.maxMin)}
          onChange={(v) => change({ maxMin: Number(v) })}
          options={[
            { v: '20', label: '20′' },
            { v: '30', label: '30′' },
            { v: '45', label: '45′' },
            { v: '60', label: '1 ora' },
            { v: '0', label: 'Tanto' },
          ]}
        />

        <SectionTitle>Ingredienti da comprare</SectionTitle>
        <Segmented
          value={String(kitchen.maxMissing)}
          onChange={(v) => change({ maxMissing: Number(v) })}
          options={[
            { v: '0', label: 'Nessuno' },
            { v: '3', label: 'Fino a 3' },
            { v: '-1', label: 'Quanti serve' },
          ]}
        />

        <Btn className="mt-5 w-full" icon={busy ? undefined : ChefHat} disabled={!!busy || !canSearch} onClick={search}>
          {busy ? (
            <>
              <Loader2 size={17} className="animate-spin" /> {busy}
            </>
          ) : (
            'Cerca ricette'
          )}
        </Btn>
        {!canSearch && <div className="mt-2 text-center text-[12.5px] text-mute">Aggiungi almeno un alimento.</div>}

        {error && <Empty icon={WifiOff} title="Nessuna connessione" sub="Per le ricette serve internet. Riprova tra poco." />}
        {res && !res.found.length && (
          <Empty
            icon={ChefHat}
            title="Ricette non trovate"
            sub={res.seen ? `Ne ho guardate ${res.seen}: ${why}. Prova ad allargare i limiti.` : 'Nessuna ricetta usa questi alimenti.'}
          />
        )}
        {res && res.found.length > 0 && (
          <>
            <SectionTitle>{res.found.length === 1 ? '1 ricetta' : `${res.found.length} ricette`}</SectionTitle>
            <div className="stagger flex flex-col gap-2">
              {res.found.map((m) => (
                <Result key={m.recipe.id} match={m} onOpen={() => nav.push(<RecipeScreen match={m} />)} />
              ))}
            </div>
          </>
        )}
        <div className="mt-4 px-1 text-[11.5px] leading-relaxed text-dim">{credit}</div>
      </div>
    </div>
  )
}
