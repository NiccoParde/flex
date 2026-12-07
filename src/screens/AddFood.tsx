import { Camera, Check, ChevronDown, CircleHelp, Globe, Loader2, PenLine, Plus, ScanBarcode, Search, Smartphone, Sparkles, WifiOff, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNav } from '../nav'
import { useStore } from '../store'
import { foodsByIds, searchFoodsLocal } from '../db/repo'
import { isValidGtin, normalizeGtin, startScanner } from '../lib/barcode'
import { fmtN, scaleN, sumN, uid } from '../lib/calc'
import { parseFoodText, queryTerms, type ParsedItem } from '../lib/nlp'
import { lookupBarcode, searchOFF } from '../lib/off'
import { success } from '../lib/native'
import type { Food, Meal } from '../lib/types'
import { CATS, classify } from '../lib/cats'
import { Btn, cap, cx, Header, IconDot, NumField, Segmented, Sheet } from '../ui/kit'
import { MEAL_LABEL } from '../lib/meals'
import Presets from './Presets'
import { CatDot, CatPicker } from '../ui/cat-icons'
import FoodSheet, { MEALS } from './FoodSheet'

type Mode = 'scrivi' | 'cerca' | 'codice' | 'fuori'

const EXAMPLES = [
  'cappuccino e cornetto',
  '80g di pasta al pomodoro con parmigiano',
  '2 uova, 2 fette di pane integrale e un caffè',
  'mezza pizza margherita e una birra media',
  'yogurt greco con 30g di avena e mirtilli',
]

export function FoodRow({ f, onClick, right, badge }: { f: Food; onClick: () => void; right?: React.ReactNode; badge?: React.ReactNode }) {
  const p = f.portions[0]
  return (
    <button onClick={onClick} className="press flex w-full items-center gap-3 py-2.5 text-left">
      {f.image ? (
        <img src={f.image} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-full bg-[#fff] object-contain" />
      ) : (
        <CatDot food={f} />
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-medium">{f.name}</div>
        <div className="flex items-center gap-1.5 truncate text-[12.5px] text-mute">
          {badge}
          {f.brand ? `${f.brand} · ` : ''}
          {p ? `${cap(p.label)} ${p.g} g · ${fmtN(scaleN(f.per100, p.g).kcal)} kcal` : `${fmtN(f.per100.kcal)} kcal/100 g`}
        </div>
      </div>
      {right ?? <Plus size={20} className="text-mute" />}
    </button>
  )
}

/** `slot`: id del pasto (uno dei predefiniti o uno aggiunto) a cui assegnare le voci */
export default function AddFood({ meal: meal0, date, slot: slot0, start = 'scrivi' }: { meal: Meal; date: string; slot?: string; start?: Mode }) {
  const nav = useNav()
  const { addFood, recents, favorites } = useStore()
  const [mode, setMode] = useState<Mode>(start)
  const [meal, setMeal] = useState<Meal>(meal0)
  // il pasto aggiunto a mano vale solo finché il tipo scelto è quello da cui si è partiti
  const slot = meal === meal0 ? slot0 : undefined
  const [sel, setSel] = useState<Food | null>(null)
  const [selGrams, setSelGrams] = useState<number | undefined>()
  const [added, setAdded] = useState(0)
  const [customOpen, setCustomOpen] = useState(false)
  const [query, setQuery] = useState('')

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
            { v: 'scrivi', label: 'Scrivi' },
            { v: 'cerca', label: 'Cerca' },
            { v: 'codice', label: 'Codice' },
            { v: 'fuori', label: 'Fuori casa' },
          ]}
        />

        {mode === 'scrivi' && (
          <TextMode
            meal={meal}
            slot={slot}
            date={date}
            onDone={() => nav.pop()}
            onSearch={(term) => {
              setQuery(term)
              setMode('cerca')
            }}
            onPick={(f, g) => {
              setSelGrams(g)
              setSel(f)
            }}
          />
        )}
        {mode === 'cerca' && (
          <SearchMode
            initial={query}
            recents={recents}
            favorites={favorites}
            onPick={(f) => {
              setSelGrams(undefined)
              setSel(f)
            }}
            onCustom={() => setCustomOpen(true)}
          />
        )}
        {mode === 'codice' && (
          <BarcodeMode
            onFound={(f) => {
              setSelGrams(undefined)
              setSel(f)
            }}
          />
        )}
        {mode === 'fuori' && <Presets meal={meal} slot={slot} date={date} onDone={() => nav.pop()} />}
      </div>

      <FoodSheet
        food={sel}
        open={!!sel}
        onClose={() => setSel(null)}
        meal={meal}
        initialGrams={selGrams}
        onAdd={(g, m) => sel && add(sel, g, m)}
        cta="Aggiungi"
      />
      <CustomFood
        open={customOpen}
        onClose={() => setCustomOpen(false)}
        onSave={(f) => {
          setCustomOpen(false)
          setSel(f)
        }}
      />
    </div>
  )
}

/* ------------------------------ SCRIVI ------------------------------ */

function TextMode({ meal, slot, date, onDone, onPick, onSearch }: { meal: Meal; slot?: string; date: string; onDone: () => void; onPick: (f: Food, grams: number) => void; onSearch: (term: string) => void }) {
  const { addFood, recents, log } = useStore()
  // aggiunti di recente, con l'ultima quantità usata
  const recentRows = useMemo(
    () =>
      recents.slice(0, 8).map((f) => ({
        food: f,
        grams: [...log].reverse().find((e) => e.food.id === f.id)?.grams ?? f.portions[0]?.g ?? 100,
      })),
    [recents, log],
  )
  const [text, setText] = useState('')
  const [items, setItems] = useState<ParsedItem[]>([])
  const [edit, setEdit] = useState<number | null>(null)
  const [ph] = useState(() => EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)])
  const ta = useRef<HTMLTextAreaElement>(null)

  const [searching, setSearching] = useState(false)
  const local = useRef(new Map<string, Food[]>())
  const remote = useRef(new Map<string, Food[]>())
  /** l'utente ha corretto una voce: i risultati in arrivo dalla rete non la sovrascrivono */
  const touched = useRef(false)

  // il testo si confronta con tutti i database: personali, generici, prodotti italiani offline e, se serve, Open Food Facts
  useEffect(() => {
    let live = true
    const ac = new AbortController()
    const t = setTimeout(async () => {
      touched.current = false
      setSearching(false)
      if (!text.trim()) return setItems([])
      const terms = queryTerms(text)
      await Promise.all(
        terms.map(async (term) => {
          if (local.current.has(term)) return
          const hits = await searchFoodsLocal(term, 15).catch(() => [])
          local.current.set(term, hits.map((h) => h.food))
        }),
      )
      if (!live) return
      const parse = () =>
        parseFoodText(text, [...recents.filter((r) => r.source !== 'crea'), ...terms.flatMap((x) => [...(local.current.get(x) ?? []), ...(remote.current.get(x) ?? [])])])
      const first = parse()
      setItems(first)
      const weak = [...new Set(first.filter((i) => !i.food || i.score < 70).flatMap((i) => queryTerms(i.raw).slice(0, 1)))].filter((x) => x.length >= 3 && !remote.current.has(x))
      if (!weak.length || !navigator.onLine) return
      setSearching(true)
      await Promise.all(
        weak.slice(0, 3).map(async (term) => {
          const r = await searchOFF(term, ac.signal).catch(() => null)
          if (r) remote.current.set(term, r)
        }),
      )
      if (!live) return
      setSearching(false)
      if (!touched.current) setItems(parse())
    }, 350)
    return () => {
      live = false
      ac.abort()
      clearTimeout(t)
    }
  }, [text, recents])

  const valid = items.filter((i) => i.food)
  const tot = sumN(valid.map((i) => scaleN(i.food!.per100, i.grams)))

  const save = () => {
    valid.forEach((i) => addFood(i.food!, i.grams, i.meal ?? meal, date, !i.meal || i.meal === meal ? slot : undefined))
    success()
    onDone()
  }

  const editing = edit != null ? items[edit] : null

  return (
    <div className="mt-4">
      <div className="rounded-3xl bg-s2 p-4">
        <div className="mb-2 flex items-center gap-2 text-[12px] font-semibold text-mute">
          <Sparkles size={14} className="text-[#ffd23d]" /> Inserimento testuale
          {searching && <Loader2 size={13} className="ml-auto animate-spin" />}
        </div>
        <textarea
          ref={ta}
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Es. ${ph}`}
          rows={3}
          className="w-full resize-none bg-transparent text-[18px] leading-snug font-medium outline-none placeholder:text-dim"
        />
      </div>
      {!text && recentRows.length > 0 && (
        <div className="mt-5">
          <div className="mb-1 text-[12px] font-semibold text-dim uppercase">Aggiunti di recente</div>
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
        </div>
      )}

      {items.length > 0 && (
        <div className="mt-4">
          {items.map((it, i) => (
            <div key={i} className="anim-fade flex items-center gap-3 py-2.5">
              {it.food ? <CatDot food={it.food} /> : <IconDot icon={CircleHelp} />}
              <button onClick={() => (it.food ? setEdit(i) : onSearch(queryTerms(it.raw)[0] ?? it.raw))} className="min-w-0 flex-1 text-left">
                <div className={cx('truncate text-[15px] font-medium', !it.food && 'text-mute')}>{it.food ? it.food.name : `“${it.raw}” non trovato`}</div>
                <div className="flex items-center gap-1.5 truncate text-[12.5px] text-mute">
                  {it.food ? (
                    <>
                      <Badge s={it.food.source} />
                      {it.qtyLabel} · {it.grams} g
                      {it.meal && it.meal !== meal ? ` · ${MEAL_LABEL[it.meal]}` : ''}
                    </>
                  ) : searching ? (
                    'Ricerca in tutti i database…'
                  ) : (
                    'Tocca per cercarlo o crearlo'
                  )}
                </div>
              </button>
              {it.food && <span className="num text-[14px] font-semibold">{fmtN(scaleN(it.food.per100, it.grams).kcal)}</span>}
              <button
                aria-label="Rimuovi"
                onClick={() => {
                  touched.current = true
                  setItems((x) => x.filter((_, j) => j !== i))
                }}
                className="press text-dim"
              >
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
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
        {editing?.food && (
          <>
            <div className="text-[13px] text-mute">Quantità</div>
            <div className="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5">
              {editing.food.portions.map((p) => (
                <button
                  key={p.label}
                  onClick={() => {
                    touched.current = true
                    setItems((x) => x.map((it, j) => (j === edit ? { ...it, grams: p.g, qtyLabel: `1 ${p.label}` } : it)))
                  }}
                  className={cx('shrink-0 rounded-full px-3.5 py-2 text-[13px] font-medium', editing.grams === p.g ? 'bg-accent text-on-accent' : 'bg-s2')}
                >
                  {cap(p.label)} <span className="opacity-60">{p.g} g</span>
                </button>
              ))}
            </div>
            <NumField
              className="mt-3"
              value={editing.grams}
              suffix="g"
              onChange={(g) => {
                touched.current = true
                setItems((x) => x.map((it, j) => (j === edit ? { ...it, grams: g ?? 0, qtyLabel: `${g ?? 0} g` } : it)))
              }}
            />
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
                      touched.current = true
                      setItems((x) =>
                        x.map((it, j) =>
                          j === edit ? { ...it, food: f, alts: [it.food!, ...it.alts.filter((a) => a.id !== f.id)], grams: f.portions[0]?.g ?? it.grams } : it,
                        ),
                      )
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
    </div>
  )
}

/* ------------------------------ CERCA ------------------------------ */

const MIN_LOCAL = 8

const SRC_BADGE: Record<Food['source'], { label: string; color: string }> = {
  crea: { label: 'IT', color: '#2fd27a' },
  usda: { label: 'USDA', color: '#8c8c8c' },
  off: { label: 'OFF', color: '#ffa53d' },
  custom: { label: 'Mio', color: '#4f8cff' },
}

function Badge({ s }: { s: Food['source'] }) {
  const b = SRC_BADGE[s]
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

export function SearchMode({
  recents,
  favorites,
  onPick,
  onCustom,
  initial = '',
}: {
  recents: Food[]
  favorites: string[]
  onPick: (f: Food) => void
  onCustom?: () => void
  initial?: string
}) {
  const online = useOnline()
  const [q, setQ] = useState(initial)
  const [local, setLocal] = useState<Food[]>([])
  const [localDone, setLocalDone] = useState('')
  const [off, setOff] = useState<Food[]>([])
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState(false)
  const [forceOnline, setForceOnline] = useState(0)
  const [favFoods, setFavFoods] = useState<Food[]>([])

  useEffect(() => {
    let live = true
    void foodsByIds(favorites).then((f) => live && setFavFoods(f))
    return () => {
      live = false
    }
  }, [favorites])

  // 1) database locale (alimenti generici + cache OFF + pacchetto offline): FTS5 + trigrammi
  useEffect(() => {
    const t = q.trim()
    if (!t) {
      setLocal([])
      setLocalDone('')
      return
    }
    let live = true
    const h = setTimeout(() => {
      searchFoodsLocal(t, 30)
        .then((r) => {
          if (!live) return
          setLocal(r.map((x) => x.food))
          setLocalDone(t)
        })
        .catch(() => live && setLocalDone(t))
    }, 90)
    return () => {
      live = false
      clearTimeout(h)
    }
  }, [q])

  // 2) fallback Open Food Facts: automatico se i risultati locali sono < N, o su richiesta
  useEffect(() => {
    setOff([])
    setErr(false)
    const t = q.trim()
    if (t.length < 3 || localDone !== t || !online) return
    if (local.length >= MIN_LOCAL && !forceOnline) return
    const ac = new AbortController()
    const h = setTimeout(() => {
      setLoading(true)
      searchOFF(t, ac.signal)
        .then((r) => {
          const have = new Set(local.map((f) => f.id))
          setOff(r.filter((f) => !have.has(f.id)))
        })
        .catch((e) => e.name !== 'AbortError' && setErr(true))
        .finally(() => setLoading(false))
    }, 350)
    return () => {
      clearTimeout(h)
      ac.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localDone, forceOnline, online])

  const askedOnline = local.length < MIN_LOCAL || forceOnline > 0

  return (
    <div className="mt-4">
      <div className="flex items-center gap-2 rounded-2xl bg-s2 px-4">
        <Search size={18} className="text-mute" />
        <input
          autoFocus
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setForceOnline(0)
          }}
          placeholder="Pasta, Mulino Bianco, mozzarella…"
          className="h-12 flex-1 bg-transparent text-[15px] outline-none placeholder:text-dim"
        />
        {q && (
          <button onClick={() => setQ('')} className="text-mute">
            <X size={16} />
          </button>
        )}
      </div>
      {!online && (
        <div className="mt-2 flex items-center gap-1.5 text-[12px] text-mute">
          <WifiOff size={13} /> Offline · risultati dal dispositivo
        </div>
      )}

      {!q && (
        <>
          {favFoods.length > 0 && (
            <>
              <div className="mt-5 mb-1 text-[12px] font-semibold text-dim uppercase">Preferiti</div>
              {favFoods.map((f) => (
                <FoodRow key={f.id} f={f} onClick={() => onPick(f)} />
              ))}
            </>
          )}
          <div className="mt-5 mb-1 text-[12px] font-semibold text-dim uppercase">Recenti</div>
          {recents.length ? (
            recents.slice(0, 15).map((f) => <FoodRow key={f.id} f={f} onClick={() => onPick(f)} />)
          ) : (
            <div className="py-4 text-[14px] text-mute">Nessun alimento recente</div>
          )}
        </>
      )}

      {q && (
        <>
          {local.length > 0 && (
            <div className="mt-5 mb-1 flex items-center gap-2 text-[12px] font-semibold text-dim uppercase">
              <Smartphone size={13} /> Sul dispositivo
            </div>
          )}
          {local.map((f) => (
            <FoodRow key={f.id} f={f} onClick={() => onPick(f)} badge={<Badge s={f.source} />} />
          ))}
          {localDone === q.trim() && !local.length && <div className="mt-4 text-[13px] text-mute">Nessun risultato sul dispositivo</div>}

          {online && askedOnline && q.trim().length >= 3 && (
            <>
              <div className="mt-5 mb-1 flex items-center gap-2 text-[12px] font-semibold text-dim uppercase">
                <Globe size={13} /> Open Food Facts
                {loading && <Loader2 size={13} className="animate-spin" />}
              </div>
              {err && (
                <button onClick={() => setForceOnline((n) => n + 1)} className="py-3 text-[13px] text-mute">
                  Open Food Facts non risponde · <span className="font-semibold text-white">Riprova</span>
                </button>
              )}
              {!loading && !err && !off.length && <div className="py-3 text-[13px] text-mute">Nessun prodotto</div>}
              {off.map((f) => (
                <FoodRow key={f.id} f={f} onClick={() => onPick(f)} badge={<Badge s="off" />} />
              ))}
            </>
          )}
          {online && !askedOnline && (
            <button
              onClick={() => setForceOnline((n) => n + 1)}
              className="press mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-s2 py-3 text-[13.5px] font-semibold"
            >
              <Globe size={15} /> Cerca prodotti confezionati
            </button>
          )}
        </>
      )}

      {onCustom && (
        <button onClick={onCustom} className="press mt-6 flex w-full items-center justify-center gap-2 rounded-full border border-line py-3 text-[14px] font-semibold">
          <PenLine size={16} /> Crea alimento
        </button>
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
export function FoodPicker({ open, onClose, onPick, title = 'Scegli un alimento' }: { open: boolean; onClose: () => void; onPick: (f: Food) => void; title?: string }) {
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
      {mode === 'cerca' ? <SearchMode recents={recents} favorites={favorites} onPick={onPick} /> : <BarcodeMode onFound={onPick} />}
    </Sheet>
  )
}
