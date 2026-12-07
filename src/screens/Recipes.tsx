import { CalendarClock, Check, ChefHat, Clock, ExternalLink, Flame, Heart, Loader2, Plus, Scale, Search, Share2, ShoppingBasket, ShoppingCart, SlidersHorizontal, Trash2, TriangleAlert, Utensils, WifiOff, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNav } from '../nav'
import { useStore } from '../store'
import { dayKey, dayTotals, fmtN } from '../lib/calc'
import { gradeMeal } from '../lib/grade'
import { guessMeal } from '../lib/nlp'
import { shareText } from '../lib/files'
import { success, tap } from '../lib/native'
import {
  COMMON,
  COURSE_LABEL,
  CUISINES,
  daysLeft,
  expiringSoon,
  findPantry,
  fmtAmount,
  ingredient,
  matchRecipe,
  MAX_SERVINGS,
  perServing,
  portionGrams,
  recipeFood,
  searchByName,
  searchRecipes,
  shoppingList,
  sourceLabel,
  sourceUrl,
  suggestions,
  toPlanned,
  type Match,
  type Recipe,
  type SearchResult,
} from '../lib/recipes'
import { GradeBadge, GradeSheet } from '../ui/Grade'
import { TastesSheet } from '../ui/Tastes'
import { Btn, Card, cx, Empty, Header, Segmented, SectionTitle, Sheet, Stepper, Tile, Toggle } from '../ui/kit'
import FoodSheet from './FoodSheet'
import Shopping from './Shopping'

const credit = 'Ricette: Wikibooks (CC BY-SA 4.0) e TheMealDB. Tempo, porzioni, peso e valori nutrizionali sono stime di Flex.'

const cuisineLabel = (v: string) => CUISINES.find((c) => c.v === v)?.label ?? ''

/** voto di una porzione, con gli ingredienti della ricetta */
function useGrade(r: Recipe) {
  const goal = useStore((s) => s.profile.goal)
  const targets = useStore((s) => s.targets)
  const type = r.course === 'colazione' ? 'colazione' : r.course === 'dolce' ? 'spuntino' : 'pranzo'
  const items = r.ingredients.flatMap((x) => (x.ing ? [{ food: { name: x.ing.name || x.text, cat: x.ing.cat, per100: x.ing.n }, grams: x.grams / r.servings }] : []))
  return { goal, result: gradeMeal(items, type, goal, targets) }
}

/** foto della ricetta; se manca o non si carica resta un riquadro con il cappello */
function Photo({ src, className }: { src: string; className: string }) {
  const [bad, setBad] = useState(false)
  if (!src || bad)
    return (
      <div className={cx('flex items-center justify-center bg-s3 text-dim', className)}>
        <ChefHat size={30} strokeWidth={1.6} />
      </div>
    )
  return <img src={src} alt="" loading="lazy" onError={() => setBad(true)} className={cx('bg-s3 object-cover', className)} />
}

function Result({ recipe: r, match, onOpen }: { recipe: Recipe; match?: Match; onOpen: () => void }) {
  const per = perServing(r)
  const { result } = useGrade(r)
  return (
    <Card className="!p-3" onClick={onOpen}>
      <div className="flex gap-3">
        <Photo src={r.image} className="h-24 w-24 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <div className="line-clamp-2 min-w-0 flex-1 text-[14.5px] leading-tight font-semibold">{r.name}</div>
            {result && <GradeBadge grade={result.grade} size={26} />}
          </div>
          <div className="num mt-1 text-[12px] text-mute">
            ~{r.minutes} min · {fmtN(per.kcal)} kcal · porzione {portionGrams(r)} g
          </div>
          <div className="num text-[12px] text-mute">
            P {fmtN(per.p)} · C {fmtN(per.c)} · G {fmtN(per.f)}
          </div>
          {match && (
            <div className={cx('mt-1 line-clamp-1 text-[12px]', match.missing.length ? 'text-warn' : 'text-up')}>
              {match.missing.length ? `Da acquistare: ${match.missing.join(', ')}` : 'Ingredienti completi'}
            </div>
          )}
          {!!match?.soon && <div className="text-[12px] font-semibold text-down">Usa alimenti in scadenza</div>}
        </div>
      </div>
    </Card>
  )
}

function RecipeScreen({ recipe: r }: { recipe: Recipe }) {
  const nav = useNav()
  const { addFood, kitchen, setKitchen, bump } = useStore()
  // sempre una porzione all'apertura: ingredienti e lista della spesa seguono la scelta
  const [servings, setServings] = useState(() => kitchen.planned.find((p) => p.id === r.id)?.servings ?? 1)
  const [gradeOpen, setGradeOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)
  const [msg, setMsg] = useState('')
  const per = perServing(r)
  const grams = portionGrams(r)
  const food = useMemo(() => recipeFood(r), [r])
  const { result, goal } = useGrade(r)
  const missing = new Set(matchRecipe(r, kitchen.pantry, kitchen.basics).missing)
  const planned = kitchen.planned.some((p) => p.id === r.id)
  const k = servings / r.servings

  const change = (n: number) => {
    setServings(n)
    if (planned) setKitchen({ planned: kitchen.planned.map((p) => (p.id === r.id ? { ...p, servings: n } : p)) })
  }
  const plan = () => {
    tap()
    setKitchen({ planned: planned ? kitchen.planned.filter((p) => p.id !== r.id) : [...kitchen.planned, toPlanned(r, servings)] })
  }
  const share = async () => {
    const list = r.ingredients.map((x) => `• ${x.ing?.name || x.text}${x.ing && x.grams > 0 ? ` — ${fmtAmount(x.grams * k, x.ing)}` : ''}`)
    const text = `${r.name}\n${servings === 1 ? '1 porzione' : `${servings} porzioni`} · ~${r.minutes} min · ${fmtN(per.kcal)} kcal a porzione\n\nIngredienti\n${list.join('\n')}\n\nPreparazione\n${r.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\nFonte: ${sourceLabel(r)} — ${sourceUrl(r)}`
    if ((await shareText(r.name, text)) === 'copied') setMsg('Ricetta copiata negli appunti')
  }

  return (
    <div className="min-h-full pb-12">
      <Header title="Ricetta" />
      <div className="px-5">
        {r.image && <Photo src={r.image} className="mt-1 aspect-[4/3] w-full rounded-3xl" />}
        <h1 className="mt-4 text-[24px] leading-tight font-bold tracking-tight">{r.name}</h1>
        <div className="mt-1 text-[13px] text-mute">{[cuisineLabel(r.cuisine), COURSE_LABEL[r.course]].filter(Boolean).join(' · ')}</div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { i: Clock, c: '#4f8cff', v: `~${r.minutes}′`, l: 'Tempo' },
            { i: Flame, c: '#ff6b5a', v: fmtN(per.kcal), l: 'Kcal a porzione' },
            { i: Scale, c: '#8f5cf7', v: `${grams} g`, l: 'Peso porzione' },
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
          <Stepper value={servings} step={1} min={1} max={MAX_SERVINGS} int unit={servings === 1 ? 'porzione' : 'porzioni'} onChange={change} />
          <div className="num mt-2 text-center text-[12px] text-mute">
            Totale: {fmtN(per.kcal * servings)} kcal · {fmtN(grams * servings)} g di piatto pronto (stima)
          </div>
        </Card>

        <SectionTitle>Ingredienti</SectionTitle>
        <Card className="!py-1">
          {r.ingredients.map((x, i) => {
            const name = x.ing?.name || x.text
            const no = missing.has(name)
            return (
              <div key={i} className={cx('flex items-center gap-3 py-2.5', i > 0 && 'border-t border-line')}>
                <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full', no ? 'bg-s3 text-warn' : 'bg-up/15 text-up')}>
                  {no ? <Plus size={13} /> : <Check size={13} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-medium">{name}</div>
                  {x.ing?.name && x.text.toLowerCase() !== x.ing.name.toLowerCase() && <div className="truncate text-[11.5px] text-dim">{x.text}</div>}
                </div>
                <span className="num shrink-0 text-right text-[12.5px] text-mute">{x.ing ? fmtAmount(x.grams * k, x.ing) : ''}</span>
              </div>
            )
          })}
        </Card>
        <Btn variant={planned ? 'dark' : 'primary'} icon={planned ? Check : ShoppingCart} className="mt-2 w-full" onClick={plan}>
          {planned ? 'Nella lista della spesa' : 'Aggiungi alla spesa'}
        </Btn>
        {planned && (
          <button onClick={() => nav.push(<Shopping />)} className="press mt-1 w-full py-2 text-[13px] font-semibold text-mute">
            Apri la lista della spesa
          </button>
        )}

        <SectionTitle>Preparazione</SectionTitle>
        <Card>
          <div className="flex flex-col gap-3 text-[14px] leading-relaxed" lang={r.src === 'wbi' ? 'it' : 'en'}>
            {r.steps.map((p, i) => (
              <div key={i} className="flex gap-3">
                <span className="num mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-s3 text-[11px] font-semibold">{i + 1}</span>
                <p className="min-w-0 flex-1">{p}</p>
              </div>
            ))}
          </div>
          {r.servings > 1 && <div className="mt-3 border-t border-line pt-3 text-[12px] text-dim">Le quantità citate nel testo si riferiscono alla ricetta originale ({r.servings} porzioni).</div>}
        </Card>

        <div className="mt-4 flex gap-2">
          <Btn className="flex-1" icon={added ? Check : Utensils} onClick={() => setAdding(true)}>
            {added ? 'Nel diario' : 'Aggiungi al diario'}
          </Btn>
          <Btn variant="dark" icon={Share2} className="!px-4" onClick={share} />
        </div>
        {msg && <div className="mt-2 text-center text-[12.5px] text-mute">{msg}</div>}
        <a href={sourceUrl(r)} target="_blank" rel="noreferrer" className="press mt-3 flex items-center justify-center gap-1.5 py-1 text-[13px] font-semibold text-mute">
          <ExternalLink size={14} /> {sourceLabel(r)}
        </a>
        <div className="mt-2 px-1 text-[11.5px] leading-relaxed text-dim">{credit}</div>
      </div>

      <GradeSheet open={gradeOpen} onClose={() => setGradeOpen(false)} result={result} title="Voto della porzione" goal={goal} />
      <FoodSheet
        food={adding ? food : null}
        open={adding}
        onClose={() => setAdding(false)}
        meal={guessMeal()}
        cta="Aggiungi"
        onAdd={(g, meal) => {
          addFood(food, g, meal)
          bump('recipe')
          setAdding(false)
          setAdded(true)
          success()
        }}
      />
    </div>
  )
}

/** scheda di un alimento della dispensa: scadenza, quasi esaurito, rimozione */
function PantrySheet({ item, onClose, onChange }: { item: string | null; onClose: () => void; onChange: () => void }) {
  const { kitchen, setKitchen } = useStore()
  if (!item) return null
  const date = kitchen.expiry[item] ?? ''
  const low = kitchen.low.includes(item)
  const setExpiry = (v: string) => {
    const expiry = { ...kitchen.expiry }
    if (v) expiry[item] = v
    else delete expiry[item]
    setKitchen({ expiry })
  }
  return (
    <Sheet open onClose={onClose} title={ingredient(item)?.name}>
      <div className="mb-1 px-1 text-[12px] text-mute">Scadenza (facoltativa)</div>
      <div className="flex gap-2">
        <input type="date" value={date} onChange={(e) => setExpiry(e.target.value)} className="h-12 min-w-0 flex-1 rounded-2xl bg-s2 px-4 text-[15px] outline-none [color-scheme:inherit]" />
        {date && <Btn variant="dark" icon={X} className="!px-4" onClick={() => setExpiry('')} />}
      </div>
      <Card className="mt-3">
        <div className="flex items-center gap-3">
          <Tile icon={TriangleAlert} color="#ffa53d" size={30} />
          <div className="min-w-0 flex-1">
            <div className="text-[14.5px] font-semibold">Quasi esaurito</div>
            <div className="text-[12px] text-mute">Compare nella lista della spesa</div>
          </div>
          <Toggle on={low} onChange={(v) => setKitchen({ low: v ? [...kitchen.low, item] : kitchen.low.filter((x) => x !== item) })} label="Quasi esaurito" />
        </div>
      </Card>
      <Btn
        variant="danger"
        icon={Trash2}
        className="mt-4 w-full"
        onClick={() => {
          const expiry = { ...kitchen.expiry }
          delete expiry[item]
          setKitchen({ pantry: kitchen.pantry.filter((x) => x !== item), low: kitchen.low.filter((x) => x !== item), expiry })
          onChange()
          onClose()
        }}
      >
        Rimuovi dalla dispensa
      </Btn>
    </Sheet>
  )
}

const when = (d: number) => (d < 0 ? 'scaduto' : d === 0 ? 'scade oggi' : d === 1 ? 'scade domani' : `scade tra ${d} giorni`)

export default function Recipes() {
  const nav = useNav()
  const { kitchen, setKitchen, log, targets, profile, tastes } = useStore()
  const [name, setName] = useState('')
  const [named, setNamed] = useState<Recipe[] | null>(null)
  const [q, setQ] = useState('')
  const [res, setRes] = useState<SearchResult | null>(null)
  const [shown, setShown] = useState(20)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [ideas, setIdeas] = useState<Recipe[]>([])
  const [editTastes, setEditTastes] = useState(false)
  const [item, setItem] = useState<string | null>(null)
  const { pantry } = kitchen
  const left = Math.round((targets.kcal - dayTotals(log, dayKey()).kcal) / 10) * 10
  const canSearch = pantry.some((k) => !ingredient(k)?.base)
  const soon = expiringSoon(kitchen)
  const toBuy = shoppingList(kitchen).filter((i) => !kitchen.checked.includes(i.id)).length
  const missingMode = kitchen.maxMissing === 0 ? '0' : kitchen.maxMissing < 0 ? '-1' : 'n'
  const open = (r: Recipe) => nav.push(<RecipeScreen recipe={r} />)

  useEffect(() => {
    let live = true
    suggestions(profile, tastes, dayKey())
      .then((r) => live && setIdeas(r))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [profile, tastes])

  useEffect(() => {
    let live = true
    if (name.trim().length < 3) setNamed(null)
    else
      searchByName(name, profile, tastes)
        .then((r) => live && setNamed(r))
        .catch(() => live && setNamed([]))
    return () => {
      live = false
    }
  }, [name, profile, tastes])

  // cambiando dispensa o limiti i risultati vecchi non valgono più
  const change = (p: Parameters<typeof setKitchen>[0]) => {
    setKitchen(p)
    setRes(null)
    setError(false)
  }
  const add = (k: string) => {
    tap()
    change({ pantry: [...pantry, k] })
    setQ('')
  }

  const search = async () => {
    tap()
    setError(false)
    setRes(null)
    setShown(20)
    setBusy(true)
    try {
      setRes(await searchRecipes(useStore.getState().kitchen, profile, tastes))
    } catch {
      setError(true)
    }
    setBusy(false)
  }

  const why = res
    ? [res.overKcal && `${res.overKcal} superano le calorie`, res.overTime && `${res.overTime} richiedono più tempo`, res.overMissing && `${res.overMissing} richiedono troppi acquisti`]
        .filter(Boolean)
        .join(', ')
    : ''
  const found = findPantry(q, pantry)

  return (
    <div className="min-h-full pb-12">
      <Header
        title="Ricette"
        right={
          <button aria-label="Lista della spesa" onClick={() => nav.push(<Shopping />)} className="press relative flex h-10 w-10 items-center justify-center rounded-full bg-s2">
            <ShoppingCart size={19} />
            {toBuy > 0 && <span className="num absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10.5px] font-bold text-on-accent">{toBuy}</span>}
          </button>
        }
      />
      <div className="px-5">
        <div className="flex items-center gap-2.5 rounded-full bg-s2 px-4 py-3">
          <Search size={17} className="text-mute" />
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Cerca una ricetta per nome…" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
          {name && (
            <button onClick={() => setName('')} aria-label="Cancella">
              <X size={16} className="text-mute" />
            </button>
          )}
        </div>
        {named && (
          <div className="mt-3 flex flex-col gap-2">
            {named.slice(0, 20).map((r) => (
              <Result key={r.id} recipe={r} onOpen={() => open(r)} />
            ))}
            {!named.length && <div className="px-1 text-[13px] text-mute">Nessuna ricetta con questo nome.</div>}
          </div>
        )}

        {!named && ideas.length > 0 && (
          <>
            <SectionTitle action="Gusti" onAction={() => setEditTastes(true)}>
              Consigliate per te
            </SectionTitle>
            <div className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5">
              {ideas.map((r) => (
                <button key={r.id} onClick={() => open(r)} className="press w-[150px] shrink-0 overflow-hidden rounded-3xl bg-s2 text-left">
                  <Photo src={r.image} className="h-[104px] w-full" />
                  <div className="p-2.5">
                    <div className="line-clamp-2 h-9 text-[13px] leading-tight font-semibold">{r.name}</div>
                    <div className="num mt-1 text-[11.5px] text-mute">
                      {fmtN(perServing(r).kcal)} kcal · {r.minutes}′
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        <SectionTitle>Dispensa</SectionTitle>
        {soon.length > 0 && (
          <Card className="mb-2 !p-3">
            <div className="flex items-start gap-3">
              <Tile icon={CalendarClock} color="#ff5a5f" size={30} />
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold">Da consumare per primi</div>
                <div className="text-[12.5px] leading-snug text-mute">{soon.map((k) => `${ingredient(k)?.name} (${when(daysLeft(kitchen.expiry[k]))})`).join(', ')}</div>
              </div>
            </div>
          </Card>
        )}
        <div className="flex items-center gap-2.5 rounded-full bg-s2 px-4 py-3">
          <Plus size={17} className="text-mute" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Aggiungi un alimento…" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
          {q && (
            <button onClick={() => setQ('')} aria-label="Cancella">
              <X size={16} className="text-mute" />
            </button>
          )}
        </div>
        {q && (
          <div className="mt-2 flex flex-wrap gap-2">
            {found.map((i) => (
              <button key={i.key} onClick={() => add(i.key)} className="press flex items-center gap-1 rounded-full bg-s3 px-3.5 py-2 text-[13px] font-semibold">
                <Plus size={14} /> {i.name}
              </button>
            ))}
            {!found.length && <span className="px-1 text-[13px] text-mute">Nessun alimento con questo nome.</span>}
          </div>
        )}

        {pantry.length > 0 && (
          <>
            <div className="mt-3 flex flex-wrap gap-2">
              {pantry.map((k) => {
                const d = kitchen.expiry[k] ? daysLeft(kitchen.expiry[k]) : null
                return (
                  <button key={k} onClick={() => setItem(k)} className="press flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-2 text-[13px] font-semibold text-on-accent">
                    {ingredient(k)?.name}
                    {d != null && d <= 3 && <CalendarClock size={13} className="text-down" />}
                    {kitchen.low.includes(k) && <TriangleAlert size={13} className="text-warn" />}
                  </button>
                )
              })}
            </div>
            <div className="mt-1.5 px-1 text-[11.5px] text-dim">Tocca un alimento per scadenza, scorta o rimozione.</div>
          </>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {COMMON.filter((k) => !pantry.includes(k)).map((k) => (
            <button key={k} onClick={() => add(k)} className="press rounded-full bg-s2 px-3.5 py-2 text-[13px] font-semibold text-mute">
              {ingredient(k)?.name}
            </button>
          ))}
        </div>

        <Card className="mt-3">
          <div className="flex items-center gap-3">
            <Tile icon={ShoppingBasket} color="#2fd27a" size={32} />
            <div className="min-w-0 flex-1">
              <div className="text-[14.5px] font-semibold">Ingredienti di base disponibili</div>
              <div className="text-[12px] text-mute">Sale, olio, spezie, aceto, zucchero, farina, brodo</div>
            </div>
            <Toggle on={kitchen.basics} onChange={(basics) => change({ basics })} label="Ingredienti di base disponibili" />
          </div>
        </Card>

        <SectionTitle action={left >= 150 ? `Rimanenti: ${left}` : undefined} onAction={() => change({ maxKcal: left })}>
          Calorie massime
        </SectionTitle>
        <Card>
          <Stepper value={kitchen.maxKcal} step={50} min={100} max={2500} int unit="kcal a porzione" onChange={(maxKcal) => change({ maxKcal })} />
        </Card>

        <SectionTitle>Tempo disponibile</SectionTitle>
        <Segmented
          value={String(kitchen.maxMin)}
          onChange={(v) => change({ maxMin: Number(v) })}
          options={[
            { v: '20', label: '20′' },
            { v: '30', label: '30′' },
            { v: '45', label: '45′' },
            { v: '60', label: '1 ora' },
            { v: '0', label: 'Libero' },
          ]}
        />

        <SectionTitle>Ingredienti da acquistare</SectionTitle>
        <Segmented
          value={missingMode}
          onChange={(v) => change({ maxMissing: v === 'n' ? kitchen.missingN : Number(v) })}
          options={[
            { v: '0', label: 'Nessuno' },
            { v: 'n', label: `Fino a ${kitchen.missingN}` },
            { v: '-1', label: 'Necessari' },
          ]}
        />
        {missingMode === 'n' && (
          <Card className="anim-fade mt-2">
            <Stepper
              value={kitchen.missingN}
              step={1}
              min={1}
              max={12}
              int
              unit={kitchen.missingN === 1 ? 'ingrediente' : 'ingredienti'}
              onChange={(n) => change({ missingN: n, maxMissing: n })}
            />
          </Card>
        )}

        <Btn className="mt-5 w-full" icon={busy ? undefined : ChefHat} disabled={busy || !canSearch} onClick={search}>
          {busy ? (
            <>
              <Loader2 size={17} className="animate-spin" /> Ricerca in corso…
            </>
          ) : (
            'Cerca ricette'
          )}
        </Btn>
        {!canSearch && <div className="mt-2 text-center text-[12.5px] text-mute">Aggiungi almeno un alimento alla dispensa.</div>}

        {error && <Empty icon={ChefHat} title="Ricettario non disponibile" sub="Riavvia l’app e riprova." />}
        {res?.offline && (
          <div className="mt-3 flex items-center justify-center gap-2 text-[12.5px] text-mute">
            <WifiOff size={14} /> Senza rete: solo il ricettario incluso.
          </div>
        )}
        {res && !res.found.length && (
          <Empty icon={ChefHat} title="Ricette non trovate" sub={res.seen ? `Esaminate ${res.seen}: ${why}. Prova ad ampliare i limiti.` : 'Nessuna ricetta usa questi alimenti.'} />
        )}
        {res && res.found.length > 0 && (
          <>
            <SectionTitle>{res.found.length === 1 ? '1 ricetta' : `${res.found.length} ricette`}</SectionTitle>
            <div className="stagger flex flex-col gap-2">
              {res.found.slice(0, shown).map((m) => (
                <Result key={m.recipe.id} recipe={m.recipe} match={m} onOpen={() => open(m.recipe)} />
              ))}
            </div>
            {res.found.length > shown && (
              <Btn variant="dark" className="mt-3 w-full" onClick={() => setShown(shown + 20)}>
                Mostra altre
              </Btn>
            )}
          </>
        )}

        <Card className="mt-5 !p-3" onClick={() => setEditTastes(true)}>
          <div className="flex items-center gap-3">
            <Tile icon={Heart} color="#e24d8b" size={30} />
            <span className="flex-1 text-[14.5px] font-semibold">I tuoi gusti</span>
            <SlidersHorizontal size={17} className="text-dim" />
          </div>
        </Card>
        <div className="mt-4 px-1 text-[11.5px] leading-relaxed text-dim">{credit}</div>
      </div>
      <TastesSheet open={editTastes} onClose={() => setEditTastes(false)} />
      <PantrySheet item={item} onClose={() => setItem(null)} onChange={() => setRes(null)} />
    </div>
  )
}
