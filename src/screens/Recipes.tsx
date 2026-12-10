import { CalendarClock, Check, ChefHat, ChevronRight, Clock, ExternalLink, Flame, Heart, Loader2, Plus, Scale, Search, Share2, ShoppingBasket, ShoppingCart, SlidersHorizontal, Trash2, TriangleAlert, Utensils, WifiOff, X } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNav } from '../nav'
import { currentWeight, useStore } from '../store'
import { burnedOn } from '../lib/sports'
import { findBaseFoods } from '../lib/baseFoods'
import { dayKey, dayTotals, fmtN } from '../lib/calc'
import { gradeMeal } from '../lib/grade'
import { guessMeal } from '../lib/nlp'
import { shareText } from '../lib/files'
import { success, tap } from '../lib/native'
import {
  COMMON,
  daysLeft,
  expiringSoon,
  failText,
  loadRecipe,
  matchIt,
  matchRecipe,
  MAX_SERVINGS,
  pantryTest,
  recipeFood,
  RecipeError,
  scaleQty,
  searchByName,
  searchWithPantry,
  shoppingList,
  SITE_LIST,
  SITE_NAMES,
  siteOf,
  checkHits,
  hasLimits,
  indexReady,
  suggestions,
  toPlanned,
  warmIndex,
  type Hit,
  type Match,
  type Recipe,
  type RecipeFail,
  type SearchResult,
} from '../lib/recipes'
import { GradeBadge, GradeSheet } from '../ui/Grade'
import { TastesSheet } from '../ui/Tastes'
import { confirmDelete } from '../ui/confirm'
import { Btn, Card, cx, Empty, Header, Segmented, SectionTitle, Sheet, Stepper, Tile, Toggle } from '../ui/kit'
import FoodSheet from './FoodSheet'
import Shopping from './Shopping'

/** quante proposte si mostrano alla volta */
const IDEAS = 20

const credit = `Ricette di ${SITE_NAMES}, consultate online: nell’app ingredienti, porzioni, spesa e valori; il procedimento si legge sul sito.`

/** etichetta colorata con il sito della ricetta */
function SiteTag({ url, className }: { url: string; className?: string }) {
  const site = siteOf(url)
  if (!site) return null
  return (
    <span className={cx('inline-block max-w-full truncate rounded-full px-2 py-[3px] align-middle text-[10.5px] leading-none font-bold text-[#fff]', className)} style={{ background: site.color }}>
      {site.short}
    </span>
  )
}

/** la stessa ricerca da aprire sui siti */
function SearchLinks({ q }: { q: string }) {
  return (
    <div className="flex flex-col gap-2">
      {SITE_LIST.map((s) => (
        <SiteLink key={s.id} href={s.search(q)} label={`Cerca su ${s.short}`} />
      ))}
    </div>
  )
}

const failOf = (e: unknown): RecipeFail => (e instanceof RecipeError ? e.kind : 'sito')

/** foto della ricetta; se manca o non si carica resta un riquadro con il cappello */
function Photo({ src, className }: { src: string; className: string }) {
  const [bad, setBad] = useState(false)
  if (!src || bad)
    return (
      <div className={cx('flex items-center justify-center bg-s3 text-dim', className)}>
        <ChefHat size={30} strokeWidth={1.6} />
      </div>
    )
  return <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)} className={cx('bg-s3 object-cover', className)} />
}

/** collegamento che si apre nel browser del telefono */
function SiteLink({ href, label, strong }: { href: string; label: string; strong?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cx('press flex w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-semibold', strong ? 'h-12 bg-accent text-on-accent' : 'h-11 bg-s2')}
    >
      <ExternalLink size={16} /> {label}
    </a>
  )
}

function Fail({ kind, url, q, onRetry }: { kind: RecipeFail; url?: string; q?: string; onRetry: () => void }) {
  return (
    <Card className="mt-3 text-center">
      <WifiOff size={22} className="mx-auto text-mute" />
      <div className="mt-2 text-[13.5px] leading-snug text-mute">{failText[kind]}</div>
      <div className="mt-3 flex flex-col gap-2">
        <Btn variant="dark" onClick={onRetry}>
          Riprova
        </Btn>
        {kind !== 'offline' && url && <SiteLink href={url} label="Apri sul sito" />}
        {kind !== 'offline' && q && <SearchLinks q={q} />}
      </div>
    </Card>
  )
}

const Spinner = ({ text }: { text: string }) => (
  <div className="mt-4 flex items-center justify-center gap-2 text-[13px] text-mute">
    <Loader2 size={16} className="animate-spin" /> {text}
  </div>
)

/** voto di una porzione, con gli ingredienti riconosciuti della ricetta */
function useGrade(r: Recipe) {
  const goal = useStore((s) => s.profile.goal)
  const targets = useStore((s) => s.targets)
  const items = r.ingredients.flatMap((x) => (x.ing ? [{ food: { name: x.ing.name || x.name, cat: x.ing.cat, per100: x.ing.n }, grams: x.grams / r.servings }] : []))
  return { goal, result: gradeMeal(items, 'pranzo', goal, targets) }
}

function Result({ match, onOpen }: { match: Match; onOpen: () => void }) {
  const r = match.recipe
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
            <SiteTag url={r.url} className="mr-1.5" />
            {r.minutes ? `${r.minutes} min · ` : ''}
            {fmtN(r.per.kcal)} kcal
          </div>
          <div className="num text-[12px] text-mute">
            P {fmtN(r.per.p)} · C {fmtN(r.per.c)} · G {fmtN(r.per.f)}
          </div>
          <div className={cx('mt-1 line-clamp-1 text-[12px]', match.missing.length ? 'text-warn' : 'text-up')}>
            {match.missing.length ? `Da acquistare: ${match.missing.join(', ')}` : 'Ingredienti completi'}
          </div>
          {!!match.soon && <div className="text-[12px] font-semibold text-down">Usa alimenti in scadenza</div>}
        </div>
      </div>
    </Card>
  )
}

function HitRow({ hit, onOpen }: { hit: Hit; onOpen: () => void }) {
  return (
    <Card className="!p-3" onClick={onOpen}>
      <div className="flex items-center gap-3">
        <Photo src={hit.image} className="h-16 w-16 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 text-[14.5px] leading-tight font-semibold">{hit.name}</div>
          <SiteTag url={hit.url} className="mt-1.5" />
        </div>
        <ChevronRight size={18} className="shrink-0 text-dim" />
      </div>
    </Card>
  )
}

/** apre la pagina scelta e ne legge i dati */
export function RecipeScreen({ hit }: { hit: Hit }) {
  const [recipe, setRecipe] = useState<Recipe | null>(null)
  const [fail, setFail] = useState<RecipeFail | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    setFail(null)
    loadRecipe(hit.url)
      .then((r) => live && setRecipe({ ...r, image: r.image || hit.image }))
      .catch((e) => live && setFail(failOf(e)))
    return () => {
      live = false
    }
  }, [hit, attempt])

  if (recipe) return <RecipeView recipe={recipe} />
  return (
    <div className="min-h-full pb-12">
      <Header title="Ricetta" />
      <div className="px-5">
        <h1 className="mt-2 text-[22px] leading-tight font-bold tracking-tight">{hit.name}</h1>
        <SiteTag url={hit.url} className="mt-2" />
        {fail ? <Fail kind={fail} url={hit.url} onRetry={() => setAttempt(attempt + 1)} /> : <Spinner text="Lettura della ricetta…" />}
      </div>
    </div>
  )
}

function RecipeView({ recipe: r }: { recipe: Recipe }) {
  const nav = useNav()
  const addFood = useStore((s) => s.addFood)
  const kitchen = useStore((s) => s.kitchen)
  const setKitchen = useStore((s) => s.setKitchen)
  const bump = useStore((s) => s.bump)
  // sempre una porzione all'apertura: ingredienti e lista della spesa seguono la scelta
  const [servings, setServings] = useState(() => kitchen.planned.find((p) => p.id === r.url)?.servings ?? 1)
  const [gradeOpen, setGradeOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)
  const [msg, setMsg] = useState('')
  const food = useMemo(() => recipeFood(r), [r])
  const siteName = siteOf(r.url)?.name ?? 'sito'
  const { result, goal } = useGrade(r)
  const missing = new Set(matchRecipe(r, kitchen.pantry, kitchen.basics).missing)
  const have = pantryTest(kitchen.pantry)
  const planned = kitchen.planned.some((p) => p.id === r.url)
  const k = servings / r.servings

  const change = (n: number) => {
    setServings(n)
    if (planned) setKitchen({ planned: kitchen.planned.map((p) => (p.id === r.url ? { ...p, servings: n } : p)) })
  }
  const plan = () => {
    tap()
    if (!planned) return setKitchen({ planned: [...kitchen.planned, toPlanned(r, servings)] })
    confirmDelete({
      title: 'Togliere la ricetta dalla spesa?',
      sub: 'I suoi ingredienti escono dalla lista.',
      action: 'Togli',
      onOk: () => setKitchen({ planned: useStore.getState().kitchen.planned.filter((p) => p.id !== r.url) }),
    })
  }
  const share = async () => {
    const list = r.ingredients.map((x) => `• ${x.name}${x.qty ? ` — ${scaleQty(x.qty, k)}` : ''}`)
    const text = `${r.name}\n${servings === 1 ? '1 porzione' : `${servings} porzioni`} · ${fmtN(r.per.kcal)} kcal a porzione\n\nIngredienti\n${list.join('\n')}\n\nProcedimento su ${siteName}: ${r.url}`
    if ((await shareText(r.name, text)) === 'copied') setMsg('Ricetta copiata negli appunti')
  }

  return (
    <div className="min-h-full pb-12">
      <Header title="Ricetta" />
      <div className="px-5">
        {r.image && <Photo src={r.image} className="mt-1 aspect-[4/3] w-full rounded-3xl" />}
        <h1 className="mt-4 text-[24px] leading-tight font-bold tracking-tight">{r.name}</h1>
        <SiteTag url={r.url} className="mt-2" />

        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { i: Clock, c: '#4f8cff', v: r.minutes ? `${r.minutes}′` : '–', l: 'Tempo' },
            { i: Flame, c: '#ff6b5a', v: fmtN(r.per.kcal), l: 'Kcal a porzione' },
            { i: Scale, c: '#8f5cf7', v: `${r.grams} g`, l: 'Peso porzione' },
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
            { l: 'Proteine', v: r.per.p, c: 'var(--color-pro)' },
            { l: 'Carboidrati', v: r.per.c, c: 'var(--color-carb)' },
            { l: 'Grassi', v: r.per.f, c: 'var(--color-fat)' },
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
        <div className="mt-1.5 px-1 text-[11.5px] text-dim">{r.fromSite ? `Valori nutrizionali di ${siteName}; peso stimato.` : 'Valori e peso stimati dagli ingredienti.'}</div>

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
            Totale: {fmtN(r.per.kcal * servings)} kcal · {fmtN(r.grams * servings)} g di piatto pronto (stima)
          </div>
        </Card>

        <SectionTitle>Ingredienti</SectionTitle>
        <Card className="!py-1">
          {r.ingredients.map((x, i) => {
            const no = missing.has(x.name) && !have(x.name, x.ing)
            return (
              <div key={i} className={cx('flex items-center gap-3 py-2.5', i > 0 && 'border-t border-line')}>
                <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full', no ? 'bg-s3 text-warn' : 'bg-up/15 text-up')}>
                  {no ? <Plus size={13} /> : <Check size={13} />}
                </span>
                <div className="min-w-0 flex-1 text-[14px] leading-snug font-medium">{x.name}</div>
                <span className="num shrink-0 text-right text-[12.5px] text-mute">{scaleQty(x.qty, k)}</span>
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
        <SiteLink strong href={r.url} label={`Procedimento su ${siteOf(r.url)?.short ?? 'sito'}`} />

        <div className="mt-4 flex gap-2">
          <Btn className="flex-1" variant="dark" icon={added ? Check : Utensils} onClick={() => setAdding(true)}>
            {added ? 'Nel diario' : 'Aggiungi al diario'}
          </Btn>
          <Btn variant="dark" icon={Share2} className="!px-4" onClick={share} />
        </div>
        {msg && <div className="mt-2 text-center text-[12.5px] text-mute">{msg}</div>}
        <div className="mt-4 px-1 text-[11.5px] leading-relaxed text-dim">{credit}</div>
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
  const kitchen = useStore((s) => s.kitchen)
  const setKitchen = useStore((s) => s.setKitchen)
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
    <Sheet open onClose={onClose} title={item}>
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
        onClick={() =>
          confirmDelete({
            title: `Rimuovere «${item}» dalla dispensa?`,
            action: 'Rimuovi',
            onOk: () => {
              const expiry = { ...kitchen.expiry }
              delete expiry[item]
              setKitchen({ pantry: kitchen.pantry.filter((x) => x !== item), low: kitchen.low.filter((x) => x !== item), expiry })
              onChange()
              onClose()
            },
          })
        }
      >
        Rimuovi dalla dispensa
      </Btn>
    </Sheet>
  )
}

const when = (d: number) => (d < 0 ? 'scaduto' : d === 0 ? 'scade oggi' : d === 1 ? 'scade domani' : `scade tra ${d} giorni`)

export default function Recipes() {
  const nav = useNav()
  const kitchen = useStore((s) => s.kitchen)
  const setKitchen = useStore((s) => s.setKitchen)
  const log = useStore((s) => s.log)
  const targets = useStore((s) => s.targets)
  const profile = useStore((s) => s.profile)
  const tastes = useStore((s) => s.tastes)
  const [name, setName] = useState('')
  /** testo dell'ultima ricerca per nome */
  const [asked, setAsked] = useState('')
  const [named, setNamed] = useState<Hit[] | null>(null)
  const [nameFail, setNameFail] = useState<RecipeFail | null>(null)
  const [nameBusy, setNameBusy] = useState(false)
  const [ideas, setIdeas] = useState<Hit[] | null>(null)
  const [ideasFail, setIdeasFail] = useState<RecipeFail | null>(null)
  const [ideasTry, setIdeasTry] = useState(0)
  const [count, setCount] = useState(IDEAS)
  const [verdict, setVerdict] = useState<Record<string, boolean>>({})
  const [q, setQ] = useState('')
  const [res, setRes] = useState<SearchResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [fail, setFail] = useState<RecipeFail | null>(null)
  const [editTastes, setEditTastes] = useState(false)
  const [item, setItem] = useState<string | null>(null)
  const { pantry } = kitchen
  const burned = useStore((s) => burnedOn(s.workouts, dayKey(), currentWeight(s.body, s.profile)))
  const left = Math.round((targets.kcal + burned - dayTotals(log, dayKey()).kcal) / 10) * 10
  const canSearch = pantry.some((p) => !matchIt(p)?.base)
  const soon = expiringSoon(kitchen)
  const toBuy = shoppingList(kitchen).filter((i) => !kitchen.checked.includes(i.id)).length
  const missingMode = kitchen.maxMissing === 0 ? '0' : kitchen.maxMissing < 0 ? '-1' : 'n'
  const open = (hit: Hit) => nav.push(<RecipeScreen hit={hit} />)

  // gli elenchi delle ricette dei siti senza ricerca si preparano subito, per ricerche più rapide
  useEffect(warmIndex, [])

  useEffect(() => {
    let live = true
    setIdeas(null)
    setIdeasFail(null)
    setCount(IDEAS)
    setVerdict({})
    const load = () => suggestions(tastes, profile, dayKey())
    load()
      .then((r) => live && setIdeas(r))
      .catch((e) => live && setIdeasFail(failOf(e)))
      // gli elenchi dei siti più lenti arrivano dopo: quando sono pronti si aggiungono anche le loro ricette
      .then(indexReady)
      .then(load)
      .then((r) => {
        if (!live) return
        setIdeasFail(null)
        setIdeas((old) => (old ? [...old, ...r.filter((h) => !old.some((o) => o.url === h.url))] : r))
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [tastes, profile, ideasTry])

  // con cibi esclusi, dieta o intolleranze si mostrano solo le ricette di cui si sono controllati gli ingredienti
  const strict = hasLimits(profile, tastes)
  useEffect(() => {
    if (!strict || !ideas) return
    let live = true
    let passed = ideas.filter((h) => verdict[h.url]).length
    checkHits(
      ideas.filter((h) => !(h.url in verdict)),
      profile,
      tastes,
      (url, ok) => {
        if (!live) return
        if (ok) passed++
        setVerdict((v) => ({ ...v, [url]: ok }))
      },
      () => !live || passed >= count,
    ).catch((e) => live && setIdeasFail(failOf(e)))
    return () => {
      live = false
    }
    // `verdict` non è tra le dipendenze: cambia a ogni esito e il controllo ripartirebbe ogni volta
  }, [strict, ideas, count, profile, tastes])
  const proposals = strict ? (ideas ?? []).filter((h) => verdict[h.url]) : (ideas ?? [])
  const unchecked = strict && !!ideas?.some((h) => !(h.url in verdict))
  const checking = unchecked && proposals.length < count && !ideasFail
  const more = !checking && !ideasFail && (unchecked || proposals.length > count)

  const find = async (e?: FormEvent) => {
    e?.preventDefault()
    const text = name.trim()
    if (!text) return
    tap()
    ;(document.activeElement as HTMLElement | null)?.blur()
    setAsked(text)
    setNamed(null)
    setNameFail(null)
    setNameBusy(true)
    try {
      setNamed(await searchByName(text, tastes))
    } catch (err) {
      setNameFail(failOf(err))
    }
    setNameBusy(false)
  }
  const clearFind = () => {
    setName('')
    setAsked('')
    setNamed(null)
    setNameFail(null)
  }

  // cambiando dispensa o limiti i risultati vecchi non valgono più
  const change = (p: Parameters<typeof setKitchen>[0]) => {
    setKitchen(p)
    setRes(null)
    setFail(null)
  }
  const add = (food: string) => {
    tap()
    if (!pantry.includes(food)) change({ pantry: [...pantry, food] })
    setQ('')
  }

  const search = async () => {
    tap()
    setFail(null)
    setRes(null)
    setBusy(true)
    try {
      setRes(await searchWithPantry(useStore.getState().kitchen, profile, tastes, setRes))
    } catch (e) {
      setFail(failOf(e))
    }
    setBusy(false)
  }

  const why = res
    ? [res.overKcal && `${res.overKcal} superano le calorie`, res.overTime && `${res.overTime} richiedono più tempo`, res.overMissing && `${res.overMissing} richiedono troppi acquisti`]
        .filter(Boolean)
        .join(', ')
    : ''
  const found = findBaseFoods(q, pantry, 8)
  const typed = q.trim() ? q.trim()[0].toUpperCase() + q.trim().slice(1) : ''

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
        <form onSubmit={find} className="flex gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-full bg-s2 px-4">
            <Search size={17} className="text-mute" />
            <input value={name} onChange={(e) => setName(e.target.value)} enterKeyHint="search" placeholder="Cerca una ricetta…" className="h-11 min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
            {name && (
              <button type="button" onClick={clearFind} aria-label="Cancella">
                <X size={16} className="text-mute" />
              </button>
            )}
          </div>
          <button type="submit" disabled={!name.trim() || nameBusy} className="press h-11 shrink-0 rounded-full bg-accent px-4 text-[14px] font-semibold text-on-accent disabled:opacity-40">
            Cerca
          </button>
        </form>

        {asked && (
          <div className="mt-3 flex flex-col gap-2">
            {nameBusy && <Spinner text="Ricerca sui siti…" />}
            {nameFail && <Fail kind={nameFail} q={asked} onRetry={() => find()} />}
            {named?.map((h) => (
              <HitRow key={h.url} hit={h} onOpen={() => open(h)} />
            ))}
            {named && !named.length && (
              <>
                <div className="px-1 text-[13px] text-mute">Nessuna ricetta trovata per “{asked}”.</div>
                <SearchLinks q={asked} />
              </>
            )}
          </div>
        )}

        {!asked && (
          <>
            <SectionTitle action="Gusti" onAction={() => setEditTastes(true)}>
              Consigliate per te
            </SectionTitle>
            {!ideas && !ideasFail && <Spinner text="Ricerca sui siti…" />}
            {ideasFail && <Fail kind={ideasFail} q="pasta" onRetry={() => setIdeasTry(ideasTry + 1)} />}
            {ideas && !checking && !ideasFail && !proposals.length && <div className="px-1 text-[13px] text-mute">Nessuna proposta: prova a cambiare i gusti.</div>}
            {proposals.length > 0 && (
              <div className="no-scrollbar -mx-5 grid grid-flow-col grid-rows-2 justify-start gap-2.5 overflow-x-auto px-5">
                {proposals.slice(0, count).map((h) => (
                  <button key={h.url} onClick={() => open(h)} className="press w-[150px] overflow-hidden rounded-3xl bg-s2 text-left">
                    <div className="relative">
                      <Photo src={h.image} className="h-[104px] w-full" />
                      <SiteTag url={h.url} className="absolute bottom-1.5 left-1.5 max-w-[138px]" />
                    </div>
                    <div className="p-2.5">
                      <div className="line-clamp-2 h-9 text-[13px] leading-tight font-semibold">{h.name}</div>
                    </div>
                  </button>
                ))}
                {more && (
                  <button onClick={() => setCount(count + IDEAS)} className="press row-span-2 flex w-[110px] flex-col items-center justify-center gap-2 rounded-3xl bg-s2 text-[13px] font-semibold">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-s3">
                      <Plus size={18} />
                    </span>
                    Altre ricette
                  </button>
                )}
              </div>
            )}
            {checking && <Spinner text="Controllo degli ingredienti…" />}
          </>
        )}

        <SectionTitle>Dispensa</SectionTitle>
        {soon.length > 0 && (
          <Card className="mb-2 !p-3">
            <div className="flex items-start gap-3">
              <Tile icon={CalendarClock} color="#ff5a5f" size={30} />
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold">Da consumare per primi</div>
                <div className="text-[12.5px] leading-snug text-mute">{soon.map((p) => `${p} (${when(daysLeft(kitchen.expiry[p]))})`).join(', ')}</div>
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
        {typed && (
          <div className="mt-2 flex flex-wrap gap-2">
            {found.map((f) => (
              <button key={f} onClick={() => add(f)} className="press flex items-center gap-1 rounded-full bg-s3 px-3.5 py-2 text-[13px] font-semibold">
                <Plus size={14} /> {f}
              </button>
            ))}
            {!found.some((f) => f.toLowerCase() === typed.toLowerCase()) && (
              <button onClick={() => add(typed)} className="press flex items-center gap-1 rounded-full border border-line px-3.5 py-2 text-[13px] font-semibold">
                <Plus size={14} /> “{typed}”
              </button>
            )}
          </div>
        )}

        {pantry.length > 0 && (
          <>
            <div className="mt-3 flex flex-wrap gap-2">
              {pantry.map((p) => {
                const d = kitchen.expiry[p] ? daysLeft(kitchen.expiry[p]) : null
                return (
                  <button key={p} onClick={() => setItem(p)} className="press flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-2 text-[13px] font-semibold text-on-accent">
                    {p}
                    {d != null && d <= 3 && <CalendarClock size={13} className="text-down" />}
                    {kitchen.low.includes(p) && <TriangleAlert size={13} className="text-warn" />}
                  </button>
                )
              })}
            </div>
            <div className="mt-1.5 px-1 text-[11.5px] text-dim">Tocca un alimento per scadenza, scorta o rimozione.</div>
          </>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {COMMON.filter((c) => !pantry.includes(c)).map((c) => (
            <button key={c} onClick={() => add(c)} className="press rounded-full bg-s2 px-3.5 py-2 text-[13px] font-semibold text-mute">
              {c}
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
            'Cerca ricette con la dispensa'
          )}
        </Btn>
        {!canSearch && <div className="mt-2 text-center text-[12.5px] text-mute">Aggiungi almeno un alimento alla dispensa.</div>}

        {fail && <Fail kind={fail} q={pantry[0] ?? 'pasta'} onRetry={search} />}
        {res && !busy && !res.found.length && (
          <Empty icon={ChefHat} title="Ricette non trovate" sub={res.seen ? `Esaminate ${res.seen}: ${why}. Prova ad ampliare i limiti.` : 'Nessuna ricetta compatibile con questi alimenti.'} />
        )}
        {res && res.found.length > 0 && (
          <>
            <SectionTitle>{res.found.length === 1 ? '1 ricetta' : `${res.found.length} ricette`}</SectionTitle>
            <div className="flex flex-col gap-2">
              {res.found.map((m) => (
                <Result key={m.recipe.url} match={m} onOpen={() => open(m.recipe)} />
              ))}
            </div>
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
