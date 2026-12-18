import { Camera, Check, ChevronDown, CircleHelp, Globe, Loader2, PenLine, Plus, ScanBarcode, Search, Smartphone, WifiOff, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNav } from '../nav'
import { useStore } from '../store'
import { foodsByIds } from '../db/repo'
import { isValidGtin, normalizeGtin, startScanner } from '../lib/barcode'
import { fmtN, scaleN, sumN, uid } from '../lib/calc'
import { dedupeFoods, localFoods, onlineFoods, type OnlineResult } from '../lib/foodSearch'
import { gramsFor, norm, parseFoodText, queryTerms, searchLocal, stem, type ParsedItem } from '../lib/nlp'
import { lookupBarcode } from '../lib/off'
import { defaultGrams, unitPortion } from '../lib/portion'
import { success } from '../lib/native'
import type { Food, Meal } from '../lib/types'
import { CATS, catOf, classify } from '../lib/cats'
import { Btn, cap, cx, Header, IconDot, NumField, Segmented, Sheet } from '../ui/kit'
import { MEAL_LABEL } from '../lib/meals'
import Presets from './Presets'
import { CatDot, CatPicker } from '../ui/cat-icons'
import FoodSheet, { MEALS } from './FoodSheet'
import { confirmDelete } from '../ui/confirm'

type Mode = 'cerca' | 'codice' | 'fuori'

const EXAMPLES = [
  'cappuccino e cornetto',
  '80g di pasta al pomodoro con parmigiano',
  '2 uova, 2 fette di pane integrale e un caffè',
  'mezza pizza margherita e una birra media',
  'yogurt greco con 30g di avena e mirtilli',
]

export function FoodRow({ f, onClick, right, badge }: { f: Food; onClick: () => void; right?: React.ReactNode; badge?: React.ReactNode }) {
  const p = unitPortion(f)
  const g = p?.g ?? 100
  return (
    <button onClick={onClick} className="press flex w-full items-center gap-3 py-2.5 text-left">
      {f.image ? (
        <img src={f.image} alt="" loading="lazy" decoding="async" className="h-10 w-10 shrink-0 rounded-full bg-[#fff] object-contain" />
      ) : (
        <CatDot food={f} />
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-medium">{f.name}</div>
        <div className="flex items-center gap-1.5 truncate text-[12.5px] text-mute">
          {badge}
          {f.brand ? `${f.brand} · ` : ''}
          {p ? `${cap(p.label)} ${g} g` : `${g} g`} · {fmtN(scaleN(f.per100, g).kcal)} kcal
        </div>
      </div>
      {right ?? <Plus size={20} className="text-mute" />}
    </button>
  )
}

/** `slot`: id del pasto (uno dei predefiniti o uno aggiunto) a cui assegnare le voci */
export default function AddFood({ meal: meal0, date, slot: slot0, start = 'cerca' }: { meal: Meal; date: string; slot?: string; start?: Mode }) {
  const nav = useNav()
  const addFood = useStore((s) => s.addFood)
  const recents = useStore((s) => s.recents)
  const favorites = useStore((s) => s.favorites)
  const [mode, setMode] = useState<Mode>(start)
  const [meal, setMeal] = useState<Meal>(meal0)
  // il pasto aggiunto a mano vale solo finché il tipo scelto è quello da cui si è partiti
  const slot = meal === meal0 ? slot0 : undefined
  const [sel, setSel] = useState<{ food: Food; grams?: number; meal?: Meal } | null>(null)
  const [added, setAdded] = useState(0)
  const [customOpen, setCustomOpen] = useState(false)

  const add = (f: Food, g: number, m: Meal) => {
    addFood(f, g, m, date, m === meal ? slot : undefined)
    setSel(null)
    setAdded((n) => n + 1)
    success()
  }

  return (
    <div className="min-h-full pb-40">
      <Header
        title="Aggiungi"
        right={
          added > 0 ? (
            <button onClick={nav.pop} className="press rounded-full bg-accent px-3.5 py-1.5 text-[13px] font-semibold text-on-accent">
              Fatto · {added}
            </button>
          ) : null
        }
      />
      <div className="px-5">
        <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
          {MEALS.map((x) => (
            <button
              key={x.v}
              onClick={() => setMeal(x.v)}
              className={cx(
                'flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold',
                meal === x.v ? 'bg-accent text-on-accent' : 'bg-s2',
              )}
            >
              <x.icon size={14} strokeWidth={2.2} />
              {x.label}
            </button>
          ))}
        </div>
        <Segmented
          className="mt-3"
          value={mode}
          onChange={setMode}
          options={[
            { v: 'cerca', label: 'Cerca' },
            { v: 'codice', label: 'Codice' },
            { v: 'fuori', label: 'Fuori casa' },
          ]}
        />

        {mode === 'cerca' && (
          <SearchMode
            recents={recents}
            favorites={favorites}
            multi={{ meal, slot, date, onDone: () => nav.pop() }}
            onPick={(food, grams, m) => setSel({ food, grams, meal: m })}
            onCustom={() => setCustomOpen(true)}
          />
        )}
        {mode === 'codice' && <BarcodeMode onFound={(food) => setSel({ food })} />}
        {mode === 'fuori' && <Presets meal={meal} slot={slot} date={date} onDone={() => nav.pop()} />}
      </div>

      <FoodSheet
        food={sel?.food ?? null}
        open={!!sel}
        onClose={() => setSel(null)}
        meal={sel?.meal ?? meal}
        initialGrams={sel?.grams}
        onAdd={(g, m) => sel && add(sel.food, g, m)}
        cta="Aggiungi"
      />
      <CustomFood
        open={customOpen}
        onClose={() => setCustomOpen(false)}
        onSave={(food) => {
          setCustomOpen(false)
          setSel({ food })
        }}
      />
    </div>
  )
}

/* ------------------------------ CERCA ------------------------------ */

const SRC_BADGE: Partial<Record<Food['source'], { label: string; color: string }>> = {
  crea: { label: 'IT', color: '#2fd27a' },
  usda: { label: 'USDA', color: '#8c8c8c' },
  custom: { label: 'Mio', color: '#4f8cff' },
}

/** i prodotti confezionati non hanno etichetta: hanno già marca e foto */
function Badge({ s }: { s: Food['source'] }) {
  const b = SRC_BADGE[s]
  if (!b) return null
  return (
    <span className="rounded px-1 text-[9.5px] font-bold tracking-wide" style={{ color: b.color, background: b.color + '1f' }}>
      {b.label}
    </span>
  )
}

const useOnline = () => {
  const [on, setOn] = useState(() => navigator.onLine)
  useEffect(() => {
    const a = () => setOn(true)
    const b = () => setOn(false)
    window.addEventListener('online', a)
    window.addEventListener('offline', b)
    return () => {
      window.removeEventListener('online', a)
      window.removeEventListener('offline', b)
    }
  }, [])
  return on
}

const Label = ({ children }: { children: React.ReactNode }) => (
  <div className="mt-5 mb-1 flex items-center gap-2 text-[12px] font-semibold text-dim uppercase">{children}</div>
)

interface Found {
  q: string
  /** il testo contiene più alimenti: si mostrano le voci riconosciute, non un elenco di risultati */
  many: boolean
  local: Food[]
  online: Food[]
  loading: boolean
  expanded?: boolean
  barcode?: boolean
  problem?: OnlineResult['problem']
}

/** parole da cercare per un alimento, senza quantità e articoli */
const termOf = (text: string) => queryTerms(text)[0] ?? text.trim()

/**
 * Ricerca unica, avviata con il pulsante "Cerca": alimenti sul telefono e prodotti in rete.
 * Con `multi` si possono scrivere più alimenti insieme e aggiungerli in un colpo solo.
 */
export function SearchMode({
  recents,
  favorites,
  onPick,
  onCustom,
  initial = '',
  multi,
}: {
  recents: Food[]
  favorites: string[]
  onPick: (f: Food, grams?: number, meal?: Meal) => void
  onCustom?: () => void
  initial?: string
  multi?: { meal: Meal; slot?: string; date: string; onDone: () => void }
}) {
  const online = useOnline()
  const addFood = useStore((s) => s.addFood)
  const log = useStore((s) => s.log)
  const [text, setText] = useState(initial)
  const [found, setFound] = useState<Found | null>(null)
  const [items, setItems] = useState<ParsedItem[]>([])
  const [edit, setEdit] = useState<number | null>(null)
  const [missing, setMissing] = useState<number | null>(null)
  const [favFoods, setFavFoods] = useState<Food[]>([])
  const [ph] = useState(() => (multi ? `Es. ${EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)]}` : 'Pasta, mozzarella, biscotti…'))
  const run = useRef<AbortController | null>(null)
  /** l'utente ha corretto una voce: i risultati in arrivo dalla rete non la sovrascrivono */
  const touched = useRef(false)
  const mine = () => recents.filter((r) => r.source !== 'crea')

  useEffect(() => {
    let live = true
    void foodsByIds(favorites).then((f) => live && setFavFoods(f))
    return () => {
      live = false
    }
  }, [favorites])

  const search = async (raw: string, asOne = !multi) => {
    const q = raw.trim()
    run.current?.abort()
    if (!q) return setFound(null)
    const ac = (run.current = new AbortController())
    touched.current = false
    setEdit(null)

    const digits = q.replace(/[\s-]/g, '')
    if (isValidGtin(digits)) {
      setItems([])
      const empty = { q, many: false, barcode: true, local: [], online: [] }
      setFound({ ...empty, loading: true })
      const result = await lookupBarcode(normalizeGtin(digits), ac.signal).catch(() => null)
      if (ac.signal.aborted) return
      setFound({ ...empty, loading: false, local: result?.food ? [result.food] : [],
        problem: !result || (!result.food && result.reason === 'offline') ? 'errore' : undefined })
      return
    }

    const draft = asOne ? [] : parseFoodText(q, mine())
    const terms = [...new Set((draft.length > 1 ? draft.map((i) => i.raw) : [q]).map(termOf))].slice(0, 5)
    setItems([])
    setFound({ q, many: false, local: [], online: [], loading: true })

    // 1) il telefono risponde subito
    const local = (await Promise.all(terms.map((t) => localFoods(t)))).flat()
    if (ac.signal.aborted) return
    const parse = (extra: Food[]) => (asOne ? [] : parseFoodText(q, [...mine(), ...extra]))
    const first = parse(local)
    setItems(first)
    setFound({ q, many: first.length > 1, local, online: [], loading: true })

    // 2) poi si aggiungono i prodotti trovati in rete
    const res = await Promise.all(terms.map((t) => onlineFoods(t, local, ac.signal))).catch(() => null)
    if (!res || ac.signal.aborted) return
    const net = res.flatMap((r) => r.foods)
    const next = parse([...local, ...net])
    if (!touched.current) setItems(next)
    setFound({
      q,
      many: touched.current ? first.length > 1 : next.length > 1,
      local,
      online: net,
      loading: false,
      problem: res.find((r) => r.problem)?.problem,
    })
  }

  useEffect(() => {
    if (initial) void search(initial)
    return () => run.current?.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const submit = () => {
    ;(document.activeElement as HTMLElement | null)?.blur()
    void search(text)
  }

  const expand = async () => {
    if (!found || found.loading || found.many || found.barcode) return
    run.current?.abort()
    const ac = (run.current = new AbortController())
    const term = termOf(found.q)
    setFound({ ...found, loading: true, problem: undefined })
    const wider = await localFoods(term, 100)
    if (ac.signal.aborted) return
    const local = dedupeFoods([...found.local, ...wider])
    const result = await onlineFoods(term, [...local, ...found.online], ac.signal, true).catch(() => null)
    if (ac.signal.aborted || !result) return
    setFound({ ...found, expanded: true, loading: false, local, online: [...found.online, ...result.foods], problem: result.problem })
  }

  // elenco per un solo alimento: prima le corrispondenze migliori, divise tra alimenti e prodotti
  const [base, products, productsFirst] = useMemo(() => {
    if (!found || found.many) return [[], [], false] as [Food[], Food[], boolean]
    const all = [...found.local, ...found.online]
    if (found.barcode) return [[], all, true] as [Food[], Food[], boolean]
    const best = searchLocal(termOf(found.q), 12, [...recents.filter((r) => r.source !== 'crea'), ...all]).map((r) => r.food)
    const ranked = dedupeFoods([...best, ...all])
    const foods = ranked.filter((f) => f.source !== 'off')
    // prima gli alimenti dello stesso genere del più simile ("uova": le uova prima del caviale)
    const kind = foods[0] && catOf(foods[0])
    foods.sort((a, b) => Number(catOf(b) === kind) - Number(catOf(a) === kind))
    const packaged = ranked.filter((f) => f.source === 'off').slice(0, found.expanded ? undefined : 30)
    // se nessun alimento generico ha tutte le parole cercate (es. una marca), prima i prodotti
    const words = norm(termOf(found.q)).split(' ').map(stem)
    const covers = (f: Food) => {
      const text = norm(`${f.name} ${f.aliases ?? ''}`)
      return words.every((w) => text.includes(w))
    }
    return [foods.slice(0, found.expanded ? undefined : 20), packaged, packaged.length > 0 && !foods.some(covers)]
  }, [found, recents])

  // aggiunti di recente, con l'ultima quantità usata
  const recentRows = useMemo(
    () =>
      recents.slice(0, multi ? 8 : 15).map((f) => ({
        food: f,
        grams: [...log].reverse().find((e) => e.food.id === f.id)?.grams ?? defaultGrams(f),
      })),
    [recents, log, multi],
  )

  const shown = text.trim() ? found : null
  const many = !!shown?.many
  const valid = many ? items.filter((i) => i.food) : []
  const tot = sumN(valid.map((i) => scaleN(i.food!.per100, i.grams)))
  const editing = edit != null ? items[edit] : null

  const patch = (i: number, p: Partial<ParsedItem>) => {
    touched.current = true
    setItems((x) => x.map((it, j) => (j === i ? { ...it, ...p } : it)))
  }

  const save = () => {
    if (!multi) return
    valid.forEach((i) => addFood(i.food!, i.grams, i.meal ?? multi.meal, multi.date, !i.meal || i.meal === multi.meal ? multi.slot : undefined))
    success()
    multi.onDone()
  }

  const pick = (f: Food) => found?.barcode ? onPick(f) : onPick(f, gramsFor(found?.q ?? '', f), parseFoodText(found?.q ?? '')[0]?.meal)

  const field = {
    value: text,
    placeholder: ph,
    enterKeyHint: 'search' as const,
    autoFocus: !initial,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setText(e.target.value),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key !== 'Enter' || e.shiftKey) return
      e.preventDefault()
      submit()
    },
  }

  return (
    <div className="mt-4">
      <div className={cx('flex gap-2 bg-s2 px-4', multi ? 'items-start rounded-3xl py-4' : 'items-center rounded-2xl')}>
        {multi ? (
          <textarea {...field} rows={3} className="min-w-0 flex-1 resize-none bg-transparent text-[18px] leading-snug font-medium outline-none placeholder:text-dim" />
        ) : (
          <input {...field} className="h-12 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-dim" />
        )}
        {text && (
          <button
            aria-label="Cancella"
            onClick={() => {
              run.current?.abort()
              setText('')
              setFound(null)
              setItems([])
            }}
            className="press text-mute"
          >
            <X size={16} />
          </button>
        )}
      </div>
      <Btn className="mt-2 w-full" icon={Search} onClick={submit} disabled={!text.trim()}>
        Cerca
      </Btn>
      {!online && (
        <div className="mt-2 flex items-center gap-1.5 text-[12px] text-mute">
          <WifiOff size={13} /> Senza rete: risultati solo dal dispositivo
        </div>
      )}
      {shown && online && shown.problem === 'errore' && (
        <button onClick={() => void search(shown.q, !shown.many)} className="mt-2 text-[12.5px] text-mute">
          La ricerca in rete non ha risposto · <span className="font-semibold text-white">Riprova</span>
        </button>
      )}

      {!shown && (
        <>
          {favFoods.length > 0 && (
            <>
              <Label>Preferiti</Label>
              {favFoods.map((f) => (
                <FoodRow key={f.id} f={f} onClick={() => onPick(f)} />
              ))}
            </>
          )}
          {recentRows.length > 0 && (
            <>
              <Label>Aggiunti di recente</Label>
              {recentRows.map(({ food, grams }) => (
                <button key={food.id} onClick={() => onPick(food, grams)} className="press flex w-full items-center gap-3 py-2.5 text-left">
                  <CatDot food={food} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium">{food.name}</div>
                    <div className="num truncate text-[12.5px] text-mute">
                      {fmtN(grams)} g · {fmtN(scaleN(food.per100, grams).kcal)} kcal
                    </div>
                  </div>
                  <Plus size={20} className="text-mute" />
                </button>
              ))}
            </>
          )}
        </>
      )}

      {shown && !many && (
        <div className="flex flex-col">
          {!shown.barcode && !shown.loading && shown.q === text.trim() && (
            <div className="mt-3 text-center text-[13px]">
              {!shown.expanded || shown.problem === 'errore' ?
                <button className="press min-h-11 w-full rounded-full bg-s2 font-semibold" onClick={expand}>
                  {online ? 'Estendi la ricerca nel mondo' : 'Mostra più risultati locali'}
                </button> :
                <span className="text-mute">{base.length} alimenti · {products.length} prodotti{!shown.problem && ' · Ricerca mondiale'}</span>}
            </div>
          )}
          {base.length > 0 && (
            <div className={productsFirst ? 'order-2' : undefined}>
              <Label>
                <Smartphone size={13} /> Alimenti
              </Label>
              {base.map((f) => (
                <FoodRow key={f.id} f={f} onClick={() => pick(f)} badge={<Badge s={f.source} />} />
              ))}
            </div>
          )}
          {(products.length > 0 || shown.loading) && (
            <div className="order-1">
              <Label>
                <Globe size={13} /> {shown.barcode ? 'Codice a barre' : 'Prodotti · Open Food Facts'}
                {shown.loading && <Loader2 size={13} className="animate-spin" />}
              </Label>
              {products.map((f) => (
                <FoodRow key={f.id} f={f} onClick={() => pick(f)} />
              ))}
            </div>
          )}
          {!shown.loading && !base.length && !products.length && <div className="mt-5 text-[13px] text-mute">Nessun risultato</div>}
        </div>
      )}

      {shown && many && (
        <div className="mt-4">
          {shown.loading && (
            <div className="flex items-center gap-2 text-[12px] text-mute">
              <Loader2 size={13} className="animate-spin" /> Ricerca in rete…
            </div>
          )}
          {items.map((it, i) => (
            <div key={i} className="anim-fade flex items-center gap-3 py-2.5">
              {it.food ? <CatDot food={it.food} /> : <IconDot icon={CircleHelp} />}
              <button onClick={() => (it.food ? setEdit(i) : setMissing(i))} className="min-w-0 flex-1 text-left">
                <div className={cx('truncate text-[15px] font-medium', !it.food && 'text-mute')}>{it.food ? it.food.name : `“${it.raw}” non trovato`}</div>
                <div className="flex items-center gap-1.5 truncate text-[12.5px] text-mute">
                  {it.food ? (
                    <>
                      <Badge s={it.food.source} />
                      {it.food.brand ? `${it.food.brand} · ` : ''}
                      {it.qtyLabel.endsWith(' g') ? it.qtyLabel : `${it.qtyLabel} · ${it.grams} g`}
                      {multi && it.meal && it.meal !== multi.meal ? ` · ${MEAL_LABEL[it.meal]}` : ''}
                    </>
                  ) : (
                    'Tocca per cercarlo'
                  )}
                </div>
              </button>
              {it.food && <span className="num text-[14px] font-semibold">{fmtN(scaleN(it.food.per100, it.grams).kcal)}</span>}
              <button
                aria-label="Rimuovi"
                onClick={() =>
                  confirmDelete({
                    title: `Rimuovere «${it.food?.name ?? it.raw}»?`,
                    action: 'Rimuovi',
                    onOk: () => {
                      touched.current = true
                      setItems((x) => x.filter((_, j) => j !== i))
                    },
                  })
                }
                className="press text-dim"
              >
                <X size={16} />
              </button>
            </div>
          ))}
          <button onClick={() => void search(shown.q, true)} className="mt-2 text-[12.5px] text-mute">
            Era un solo alimento? <span className="font-semibold text-white">Mostra i risultati</span>
          </button>
        </div>
      )}

      {onCustom && (
        <button onClick={onCustom} className="press mt-6 flex w-full items-center justify-center gap-2 rounded-full border border-line py-3 text-[14px] font-semibold">
          <PenLine size={16} /> Crea alimento
        </button>
      )}

      {valid.length > 0 && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-10 mx-auto max-w-[480px] bg-gradient-to-t from-black via-black to-transparent px-5 pt-8 pb-4">
          <div className="num mb-3 flex justify-center gap-4 text-[12.5px] text-mute">
            <span>
              <b className="text-white">{fmtN(tot.p)}</b> P
            </span>
            <span>
              <b className="text-white">{fmtN(tot.c)}</b> C
            </span>
            <span>
              <b className="text-white">{fmtN(tot.f)}</b> G
            </span>
          </div>
          <Btn className="w-full" icon={Check} onClick={save}>
            Aggiungi {valid.length} · {fmtN(tot.kcal)} kcal
          </Btn>
        </div>
      )}

      {/* modifica voce */}
      <Sheet open={!!editing} onClose={() => setEdit(null)} title={editing?.food?.name}>
        {editing?.food && edit != null && (
          <>
            <div className="text-[13px] text-mute">Quantità</div>
            <div className="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5">
              {editing.food.portions.map((p) => (
                <button
                  key={p.label}
                  onClick={() => patch(edit, { grams: p.g, qtyLabel: `1 ${p.label}` })}
                  className={cx('shrink-0 rounded-full px-3.5 py-2 text-[13px] font-medium', editing.grams === p.g ? 'bg-accent text-on-accent' : 'bg-s2')}
                >
                  {cap(p.label)} <span className="opacity-60">{p.g} g</span>
                </button>
              ))}
            </div>
            <NumField className="mt-3" value={editing.grams} suffix="g" onChange={(g) => patch(edit, { grams: g ?? 0, qtyLabel: `${g ?? 0} g` })} />
            {editing.alts.length > 0 && (
              <>
                <div className="mt-5 text-[13px] text-mute">Alternative</div>
                {editing.alts.map((f) => (
                  <FoodRow
                    key={f.id}
                    f={f}
                    badge={<Badge s={f.source} />}
                    right={<span className="text-[12px] text-mute">Sostituisci</span>}
                    onClick={() => {
                      const g = gramsFor(editing.raw, f) ?? defaultGrams(f)
                      patch(edit, { food: f, alts: [editing.food!, ...editing.alts.filter((a) => a.id !== f.id)], grams: g, qtyLabel: `${g} g` })
                    }}
                  />
                ))}
              </>
            )}
            <Btn className="mt-5 w-full" onClick={() => setEdit(null)}>
              Conferma
            </Btn>
          </>
        )}
      </Sheet>

      {multi && (
        <FoodPicker
          open={missing != null}
          onClose={() => setMissing(null)}
          initial={missing != null && items[missing] ? termOf(items[missing].raw) : undefined}
          onPick={(f) => {
            if (missing != null) {
              const g = gramsFor(items[missing]?.raw ?? '', f) ?? defaultGrams(f)
              patch(missing, { food: f, grams: g, qtyLabel: `${g} g`, alts: [], score: 100 })
            }
            setMissing(null)
          }}
        />
      )}
    </div>
  )
}

/* ------------------------------ CODICE ------------------------------ */

export function BarcodeMode({ onFound }: { onFound: (f: Food) => void }) {
  const [code, setCode] = useState('')
  const [status, setStatus] = useState<'idle' | 'scan' | 'loading' | 'none' | 'offline' | 'invalid' | 'nocam'>('idle')
  const [from, setFrom] = useState<'cache' | 'online' | null>(null)
  const video = useRef<HTMLVideoElement>(null)
  const stopRef = useRef<(() => void) | null>(null)

  const stop = () => {
    stopRef.current?.()
    stopRef.current = null
  }
  useEffect(() => stop, [])

  const lookup = async (raw: string) => {
    stop()
    const c = raw.replace(/\D/g, '')
    if (!isValidGtin(c)) {
      setStatus('invalid')
      return
    }
    setStatus('loading')
    const r = await lookupBarcode(normalizeGtin(c))
    if (r.food) {
      setStatus('idle')
      setFrom(r.from)
      success()
      onFound(r.food)
    } else setStatus(r.reason === 'offline' ? 'offline' : 'none')
  }

  const scan = async () => {
    if (!video.current) return
    setStatus('scan')
    try {
      stopRef.current = await startScanner(video.current, (c) => {
        setCode(c)
        void lookup(c)
      })
    } catch {
      setStatus('nocam')
    }
  }

  const msg: Partial<Record<typeof status, string>> = {
    none: 'Prodotto non trovato su Open Food Facts',
    offline: 'Senza rete e non presente tra i prodotti sul dispositivo',
    invalid: 'Codice non valido (cifra di controllo errata)',
    nocam: 'Fotocamera non disponibile: inserisci il codice a mano',
  }

  return (
    <div className="mt-4">
      <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-3xl bg-s2">
        <video ref={video} playsInline muted className={cx('absolute inset-0 h-full w-full object-cover', status !== 'scan' && 'hidden')} />
        {status === 'scan' && (
          <>
            <div className="absolute inset-x-8 top-1/2 h-[30%] -translate-y-1/2 rounded-2xl border-2 border-[#fff]/70" />
            <div className="absolute inset-x-12 top-1/2 h-0.5 animate-pulse bg-down" />
            <button onClick={() => (stop(), setStatus('idle'))} className="press absolute top-3 right-3 rounded-full bg-[#000]/60 p-2 text-[#fff]">
              <X size={16} />
            </button>
          </>
        )}
        {status !== 'scan' && (
          <div className="flex flex-col items-center gap-3 text-center">
            <ScanBarcode size={44} className="text-mute" />
            <Btn icon={Camera} onClick={scan}>
              Scansiona
            </Btn>
          </div>
        )}
      </div>
      <div className="mt-3 flex gap-2">
        <input
          inputMode="numeric"
          value={code}
          onChange={(e) => {
            setCode(e.target.value.replace(/\D/g, '').slice(0, 14))
            if (status !== 'loading') setStatus('idle')
          }}
          placeholder="8001234567890"
          className="num h-12 min-w-0 flex-1 rounded-2xl bg-s2 px-4 text-[17px] font-semibold outline-none placeholder:text-dim"
        />
        <Btn onClick={() => code && lookup(code)} disabled={code.length < 8}>
          {status === 'loading' ? <Loader2 size={18} className="animate-spin" /> : 'Cerca'}
        </Btn>
      </div>
      {msg[status] && <div className="mt-3 text-center text-[13px] text-mute">{msg[status]}</div>}
      {from && status === 'idle' && (
        <div className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-dim">
          {from === 'cache' ? <Smartphone size={12} /> : <Globe size={12} />}
          {from === 'cache' ? 'Trovato sul dispositivo' : 'Da Open Food Facts · salvato offline'}
        </div>
      )}
    </div>
  )
}

/* ------------------------------ CUSTOM ------------------------------ */

function CustomFood({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (f: Food) => void }) {
  const [name, setName] = useState('')
  const [cat, setCat] = useState<string | null>(null)
  const [catOpen, setCatOpen] = useState(false)
  const [more, setMore] = useState(false)
  type V = { kcal: number | null; p: number | null; c: number | null; f: number | null; fib: number | null; sug: number | null; sat: number | null; salt: number | null; por: number | null }
  const [v, setV] = useState<V>({ kcal: null, p: null, c: null, f: null, fib: null, sug: null, sat: null, salt: null, por: 100 })
  // categoria: scelta a mano oppure dedotta dal nome
  const auto = classify(name)
  const curCat = cat ?? auto
  const num = (key: keyof V, label: string, suffix: string, color?: string) => (
    <div>
      <div className="mb-1 px-1 text-[12px] font-medium" style={{ color: color ?? 'var(--color-mute)' }}>
        {label}
      </div>
      <NumField optional value={v[key]} onChange={(x) => setV((o) => ({ ...o, [key]: x }))} suffix={suffix} placeholder="0" />
    </div>
  )
  return (
    <Sheet open={open} onClose={onClose} title="Nuovo alimento">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nome"
        className="h-12 w-full rounded-2xl bg-s2 px-4 text-[16px] outline-none placeholder:text-dim"
      />

      <button onClick={() => setCatOpen((o) => !o)} className="press mt-3 flex w-full items-center gap-3 rounded-2xl bg-s2 px-4 py-2.5 text-left">
        <CatDot cat={curCat} size={34} />
        <div className="min-w-0 flex-1">
          <div className="text-[12px] text-mute">Categoria{cat ? '' : ' (automatica)'}</div>
          <div className="truncate text-[15px] font-medium">{CATS.find((c) => c.id === curCat)?.label}</div>
        </div>
        <ChevronDown size={18} className={cx('text-mute transition-transform', catOpen && 'rotate-180')} />
      </button>
      {catOpen && (
        <div className="anim-fade mt-2">
          <CatPicker
            value={curCat}
            onChange={(id) => {
              setCat(id)
              setCatOpen(false)
            }}
          />
        </div>
      )}

      <div className="mt-4 mb-2 text-[13px] text-mute">Valori per 100 g</div>
      <div className="grid grid-cols-2 gap-2">
        {num('kcal', 'Calorie', 'kcal')}
        {num('p', 'Proteine', 'g', 'var(--color-pro)')}
        {num('c', 'Carboidrati', 'g', 'var(--color-carb)')}
        {num('f', 'Grassi', 'g', 'var(--color-fat)')}
      </div>
      <button onClick={() => setMore((m) => !m)} className="mt-3 text-[12.5px] font-medium text-mute">
        {more ? 'Meno valori' : 'Altri valori'}
      </button>
      {more && (
        <div className="anim-fade mt-2 grid grid-cols-2 gap-2">
          {num('fib', 'Fibre', 'g')}
          {num('sug', 'Zuccheri', 'g')}
          {num('sat', 'Saturi', 'g')}
          {num('salt', 'Sale', 'g')}
        </div>
      )}
      <div className="mt-4 mb-2 text-[13px] text-mute">Porzione tipica</div>
      <NumField value={v.por} onChange={(por) => setV((o) => ({ ...o, por }))} suffix="g" min={1} />
      <Btn
        className="mt-5 w-full"
        disabled={!name.trim() || v.kcal == null}
        onClick={() => {
          onSave({
            id: 'user:' + uid(),
            name: name.trim(),
            cat: curCat,
            per100: {
              kcal: v.kcal ?? 0,
              p: v.p ?? 0,
              c: v.c ?? 0,
              f: v.f ?? 0,
              fib: v.fib ?? undefined,
              sug: v.sug ?? undefined,
              sat: v.sat ?? undefined,
              salt: v.salt ?? undefined,
            },
            portions: [{ label: 'Porzione', g: v.por ?? 100 }],
            source: 'custom',
          })
          setName('')
          setCat(null)
          setV({ kcal: null, p: null, c: null, f: null, fib: null, sug: null, sat: null, salt: null, por: 100 })
        }}
      >
        Salva
      </Btn>
    </Sheet>
  )
}

/* ------------------------------ SELETTORE ------------------------------ */

/** Foglio per scegliere un alimento dai database o dal codice a barre (confronto, piatto composto) */
export function FoodPicker({ open, onClose, onPick, title = 'Scegli un alimento', initial }: { open: boolean; onClose: () => void; onPick: (f: Food) => void; title?: string; initial?: string }) {
  const recents = useStore((s) => s.recents)
  const favorites = useStore((s) => s.favorites)
  const [mode, setMode] = useState<'cerca' | 'codice'>('cerca')
  return (
    <Sheet open={open} onClose={onClose} title={title} full>
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { v: 'cerca', label: 'Cerca' },
          { v: 'codice', label: 'Codice a barre' },
        ]}
      />
      {mode === 'cerca' ? <SearchMode recents={recents} favorites={favorites} onPick={onPick} initial={initial} /> : <BarcodeMode onFound={onPick} />}
    </Sheet>
  )
}
