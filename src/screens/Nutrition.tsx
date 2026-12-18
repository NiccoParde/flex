import { useShallow } from 'zustand/react/shallow'
import { ChefHat, ChevronLeft, ChevronRight, Clock, CookingPot, Plus, ShoppingCart, Sparkles, Store, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNav } from '../nav'
import { currentWeight, useStore } from '../store'
import { burnedOn } from '../lib/sports'
import { useSections } from '../ui/layout'
import { addDays, dayKey, dayTotals, dow, entryN, fmtDay, fmtN, fmtShort, sumN, saturatedLimit, nutrientCount } from '../lib/calc'
import { guessMeal } from '../lib/nlp'
import { shoppingList } from '../lib/recipes'
import type { LogEntry } from '../lib/types'
import { Chart, MacroSplit } from '../ui/charts'
import { CatDot } from '../ui/cat-icons'
import { MC } from '../lib/theme'
import { MEAL_LABEL, MEAL_TYPES, nowTime, slotOf, slotsFor } from '../lib/meals'
import type { Meal } from '../lib/types'
import { TimeSheet } from '../ui/extras'
import WaterCard from '../ui/WaterCard'
import { GradeRow, GradeSheet } from '../ui/Grade'
import { gradeMeal } from '../lib/grade'
import { BigTitle, Btn, Card, cx, Progress, Ring, Segmented, SectionTitle, Sheet, Tile } from '../ui/kit'
import Recipes from './Recipes'
import Shopping from './Shopping'
import Dish from './Dish'
import Compare from '../ui/Compare'
import AddFood from './AddFood'
import { confirmDelete } from '../ui/confirm'
import FoodSheet, { MEALS } from './FoodSheet'

export default function Nutrition() {
  const nav = useNav()
  const { log, targets: t, updateEntry, removeEntry, mealSlots, setMealSlot, removeMealSlot } = useStore(useShallow((x) => ({ log: x.log, targets: x.targets, updateEntry: x.updateEntry, removeEntry: x.removeEntry, mealSlots: x.mealSlots, setMealSlot: x.setMealSlot, removeMealSlot: x.removeMealSlot })))
  const mealTimes = useStore((s) => s.settings.notif.mealTimes)
  const active = useStore((s) => !!s.active)
  const toBuy = useStore((s) => shoppingList(s.kitchen).filter((i) => !s.kitchen.checked.includes(i.id)).length)
  const [date, setDate] = useState(dayKey())
  const [edit, setEdit] = useState<LogEntry | null>(null)
  const [range, setRange] = useState<'7' | '30'>('7')
  const [timeFor, setTimeFor] = useState<string | null>(null)
  const [gradeFor, setGradeFor] = useState<string | null>(null)
  const goal = useStore((s) => s.profile.goal)
  const [newMeal, setNewMeal] = useState<{ type: Meal } | null>(null)
  const [newTime, setNewTime] = useState(false)
  const [pendingTime, setPendingTime] = useState(nowTime())

  const entries = log.filter((e) => e.date === date)
  const slots = useMemo(() => slotsFor(mealSlots[date], mealTimes, log.filter((e) => e.date === date)), [mealSlots, date, mealTimes, log])
  const slotIds = new Set(slots.map((x) => x.id))
  // una voce il cui pasto non esiste più torna al pasto predefinito del suo tipo
  const inSlot = (id: string) => entries.filter((e) => (slotIds.has(slotOf(e)) ? slotOf(e) : e.meal) === id)
  const tot = sumN(entries.map(entryN))
  const workouts = useStore((s) => s.workouts)
  const weight = useStore((s) => currentWeight(s.body, s.profile))
  const burned = burnedOn(workouts, date, weight)
  const budget = t.kcal
  const left = budget - tot.kcal

  const hist = useMemo(() => {
    const n = Number(range)
    return Array.from({ length: n }, (_, i) => {
      const k = addDays(dayKey(), i - n + 1)
      const v = Math.round(dayTotals(log, k).kcal)
      return { label: n === 7 ? dow(k).slice(0, 1).toUpperCase() : String(Number(k.slice(8))), value: v, tip: `${fmtN(v)} kcal · ${fmtShort(k)}` }
    })
  }, [log, range])
  const logged = hist.filter((h) => h.value > 0)
  const avg = logged.length ? logged.reduce((a, h) => a + h.value, 0) / logged.length : 0

  const gradeSlot = slots.find((x) => x.id === gradeFor)
  const gradeResult = gradeSlot ? gradeMeal(inSlot(gradeSlot.id), gradeSlot.type, goal, t) : null
  const coverage = (key: 'fib' | 'sug' | 'sat' | 'salt') => nutrientCount(entries, key)

  const nutrients = [
    { l: 'Carboidrati', v: tot.c, max: t.c, c: MC.c },
    { l: 'Proteine', v: tot.p, max: t.p, c: MC.p },
    { l: 'Grassi', v: tot.f, max: t.f, c: MC.f },
    { l: 'Fibre', v: tot.fib, max: t.fib, c: MC.fib, dec: 1, known: coverage('fib') },
    { l: 'Zuccheri totali', v: tot.sug, max: t.sug, c: MC.sug, dec: 1, limit: t.sug > 0, known: coverage('sug') },
    { l: 'Grassi saturi', v: tot.sat, max: saturatedLimit(t.kcal), c: MC.sat, dec: 1, limit: true, known: coverage('sat') },
    { l: 'Sale', v: tot.salt, max: t.salt, c: MC.salt, dec: 2, limit: true, known: coverage('salt') },
  ]

  const layout = useSections('cibo', [
    {
      id: 'ruota',
      label: 'Ruota delle calorie',
      node: (
        <>
            {/* ruota delle calorie, come nel widget */}
            <div className="mt-6 flex items-center justify-center gap-6">
              <Ring value={tot.kcal} max={budget} size={164} stroke={13} color={left >= 0 ? 'var(--color-accent)' : 'var(--color-down)'}>
                <div className="text-center">
                  <div className="num text-[36px] leading-none font-bold tracking-tighter">{fmtN(Math.abs(left))}</div>
                  <div className="mt-1 text-[12px] font-medium text-mute">{left >= 0 ? 'kcal rimaste' : 'kcal in più'}</div>
                </div>
              </Ring>
              <div className="flex min-w-0 flex-col gap-3">
                {[
                  { l: 'Mangiate', v: fmtN(tot.kcal) },
                  { l: 'Obiettivo', v: fmtN(t.kcal) },
                  ...(burned > 0 ? [{ l: 'Allenamento · a parte', v: fmtN(burned) }] : []),
                ].map((x) => (
                  <div key={x.l}>
                    <div className="text-[12px] text-mute">{x.l}</div>
                    <div className="num text-[20px] leading-tight font-semibold">{x.v}</div>
                  </div>
                ))}
              </div>
            </div>
        </>
      ),
    },
    {
      id: 'nutrienti',
      label: 'Nutrienti',
      node: (
        <>
            <Card className="mt-4">
              <div className="flex flex-col gap-3.5">
                {nutrients.map((m) => {
                  const over = m.limit && m.v > m.max
                  const unknown = entries.length > 0 && m.known === 0
                  const partial = m.known != null && m.known > 0 && m.known < entries.length
                  return (
                    <div key={m.l}>
                      <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
                        <span className="flex items-center gap-2 font-medium">
                          <span className="h-2 w-2 rounded-full" style={{ background: m.c }} />
                          {m.l}
                        </span>
                        <span className="num text-mute">
                          <b className={cx('font-semibold', over ? 'text-down' : 'text-white')}>{unknown ? 'N/D' : (partial ? '≥ ' : '') + fmtN(m.v, m.dec ?? 0)}</b>
                          {m.max > 0 && ' / ' + fmtN(m.max, 2)} g{m.limit ? ' max' : ''}
                        </span>
                      </div>
                      {m.max > 0 && !unknown && <Progress value={m.v} max={m.max} color={over ? 'var(--color-down)' : m.c} />}
                    </div>
                  )
                })}
                <p className="text-xs text-mute">Gli zuccheri totali includono quelli di frutta e latte. Il limite per gli zuccheri liberi non si può dedurre dal totale.</p>
                {nutrients.some(m => m.known != null && m.known < entries.length) &&
                  <p className="text-xs text-mute">Alcune etichette sono incomplete. ≥ indica il totale dei soli dati disponibili, N/D un valore assente.</p>}
              </div>
            </Card>
        </>
      ),
    },
    {
      id: 'inserimento',
      label: 'Inserimento rapido',
      node: (
        <>
            {/* input testo rapido */}
            <button
              data-tour="scrivi"
              onClick={() => nav.push(<AddFood meal={guessMeal()} date={date} />)}
              className="press mt-3 flex w-full items-center gap-3 rounded-full bg-s2 px-5 py-3.5 text-left"
            >
              <Sparkles size={18} className="text-[#ffd23d]" />
              <span className="flex-1 text-[15px] text-mute">Aggiungi cosa hai mangiato…</span>
            </button>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {[
                { icon: Store, color: '#ff6b5a', label: 'Fuori casa', on: () => nav.push(<AddFood meal={guessMeal()} date={date} start="fuori" />) },
                { icon: CookingPot, color: '#8f5cf7', label: 'Piatto composto', on: () => nav.push(<Dish />) },
              ].map((x) => (
                <button key={x.label} onClick={x.on} className="press flex items-center gap-2.5 rounded-2xl bg-s2 px-3.5 py-3 text-left">
                  <Tile icon={x.icon} color={x.color} size={28} />
                  <span className="text-[13.5px] font-semibold">{x.label}</span>
                </button>
              ))}
            </div>
        </>
      ),
    },
    {
      id: 'pasti',
      label: 'Pasti',
      node: (
        <>
            {/* pasti */}
            <div className="stagger">
            {slots.map((m) => {
              const list = inSlot(m.id)
              const mt = sumN(list.map(entryN))
              const grade = gradeMeal(list, m.type, goal, t)
              const Icon = MEALS.find((x) => x.v === m.type)!.icon
              return (
                <div key={m.id} className="mt-5">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      <Icon size={18} strokeWidth={2.1} className="shrink-0 text-mute" />
                      <span className="text-[17px] font-semibold">{m.label}</span>
                      {(m.time || list.length > 0) && (
                        <button
                          onClick={() => setTimeFor(m.id)}
                          aria-label={`Orario ${m.label}`}
                          className="press num flex shrink-0 items-center gap-1 rounded-full bg-s2 px-2.5 py-1 text-[12px] font-semibold text-mute"
                        >
                          <Clock size={12} />
                          {m.time || 'Orario'}
                        </button>
                      )}
                      {list.length > 0 && <span className="num shrink-0 text-[13px] text-mute">{fmtN(mt.kcal)} kcal</span>}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {m.extra && (
                        <button aria-label="Elimina pasto" onClick={() => confirmDelete({ title: `Eliminare «${m.label}»?`, sub: list.length ? 'Gli alimenti registrati passano al pasto principale dello stesso tipo.' : undefined, onOk: () => removeMealSlot(date, m.id) })} className="press flex h-8 w-8 items-center justify-center rounded-full bg-s2 text-mute">
                          <Trash2 size={14} />
                        </button>
                      )}
                      <button
                        aria-label={`Aggiungi a ${m.label}`}
                        onClick={() => nav.push(<AddFood meal={m.type} slot={m.id} date={date} />)}
                        className="press flex h-8 w-8 items-center justify-center rounded-full bg-s2"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>
                  {list.length > 0 && (
                    <Card className="!py-1">
                      {list.map((e, i) => {
                        const n = entryN(e)
                        return (
                          <button
                            key={e.id}
                            onClick={() => setEdit(e)}
                            className={cx('press flex w-full items-center gap-3 py-2.5 text-left', i > 0 && 'border-t border-line')}
                          >
                            <CatDot food={e.food} size={36} />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[14.5px] font-medium">{e.food.name}</div>
                              <div className="num truncate text-[12px] text-mute">
                                {e.grams} g · P {fmtN(n.p)} · C {fmtN(n.c)} · G {fmtN(n.f)}
                              </div>
                            </div>
                            <span className="num text-[14px] font-semibold">{fmtN(n.kcal)}</span>
                          </button>
                        )
                      })}
                      <div className="pb-2.5 pt-1">
                        <MacroSplit p={mt.p} c={mt.c} f={mt.f} labels />
                      </div>
                      {grade && <GradeRow result={grade} onClick={() => setGradeFor(m.id)} />}
                    </Card>
                  )}
                </div>
              )
            })}
            </div>

            <button onClick={() => { setPendingTime(nowTime()); setNewMeal({ type: guessMeal() }) }} className="press mt-5 flex w-full items-center justify-center gap-2 rounded-full border border-dashed border-line py-3 text-[14px] font-semibold text-mute">
              <Plus size={17} /> Aggiungi un altro pasto
            </button>
        </>
      ),
    },
    {
      id: 'acqua',
      label: 'Acqua',
      node: (
        <>
            {/* acqua */}
            <SectionTitle>Acqua</SectionTitle>
            <div data-tour="acqua">
              <WaterCard date={date} />
            </div>
        </>
      ),
    },
    {
      id: 'andamento',
      label: 'Andamento',
      node: (
        <>
            {/* storico */}
            <SectionTitle>Andamento</SectionTitle>
            <Card>
              <div className="num text-[28px] font-bold tracking-tight">
                {fmtN(avg)}
                <span className="ml-1 text-[13px] font-medium text-mute">kcal / giorno</span>
              </div>
              <div className="mb-3 text-[12px] text-mute">Media giorni registrati</div>
              <Chart id={`nutri-kcal-${range}`} data={hist} goal={t.kcal} highlight={hist.length - 1} height={150} />
              <Segmented
                className="mt-3"
                value={range}
                onChange={setRange}
                options={[
                  { v: '7', label: '7 giorni' },
                  { v: '30', label: '30 giorni' },
                ]}
              />
            </Card>
        </>
      ),
    },
    {
      id: 'ricette',
      label: 'Ricette e spesa',
      node: (
        <>
            {/* ricette */}
            <SectionTitle>Ricette</SectionTitle>
            <div data-tour="ricette">
            <Card onClick={() => nav.push(<Recipes />)}>
              <div className="flex items-center gap-3">
                <Tile icon={ChefHat} color="#ff9f2f" size={40} />
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-semibold">Ricette per te</div>
                  <div className="text-[12.5px] text-mute">Dispensa, gusti, calorie e tempo</div>
                </div>
                <ChevronRight size={18} className="text-dim" />
              </div>
            </Card>
            </div>
            <Card className="mt-2" onClick={() => nav.push(<Shopping />)}>
              <div className="flex items-center gap-3">
                <Tile icon={ShoppingCart} color="#2fd27a" size={40} />
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-semibold">Lista della spesa</div>
                  <div className="num text-[12.5px] text-mute">{toBuy === 0 ? 'Nessuna voce da acquistare' : toBuy === 1 ? '1 voce da acquistare' : `${toBuy} voci da acquistare`}</div>
                </div>
                <ChevronRight size={18} className="text-dim" />
              </div>
            </Card>
        </>
      ),
    },
    {
      id: 'confronto',
      label: 'Confronto alimenti',
      node: (
        <>
            {/* confronto */}
            <SectionTitle>Confronto alimenti</SectionTitle>
            <Compare />
        </>
      ),
    },
  ])

  return (
    <div className="px-5">
      <BigTitle right={layout.button}>Nutrizione</BigTitle>

      {/* data */}
      <div className="mt-1 flex items-center justify-between">
        <button onClick={() => setDate(addDays(date, -1))} className="press flex h-9 w-9 items-center justify-center rounded-full bg-s2">
          <ChevronLeft size={18} />
        </button>
        <button onClick={() => setDate(dayKey())} className="text-[15px] font-semibold">
          {fmtDay(date)}
        </button>
        <button
          onClick={() => setDate(addDays(date, 1))}
          disabled={date >= dayKey()}
          className="press flex h-9 w-9 items-center justify-center rounded-full bg-s2 disabled:opacity-30"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {layout.sections}
      <div className="h-16" />

      {/* pulsante fisso: aggiungi pasto */}
      <div
        className="pointer-events-none fixed inset-x-0 z-[31] mx-auto flex max-w-[480px] justify-end px-5"
        style={{ bottom: `calc(${active ? 128 : 76}px + var(--sab))` }}
      >
        <button
          data-float
          onClick={() => nav.push(<AddFood meal={guessMeal()} date={date} />)}
          className="press pointer-events-auto flex h-13 items-center gap-2 rounded-full bg-accent px-5 text-[15px] font-semibold text-on-accent shadow-[0_8px_30px_rgba(0,0,0,0.55)]"
        >
          <Plus size={20} strokeWidth={2.6} />
          Pasto
        </button>
      </div>

      {layout.sheet}

      {/* orario di un pasto */}
      {timeFor && (
        <TimeSheet
          open
          onClose={() => setTimeFor(null)}
          title={slots.find((x) => x.id === timeFor)?.label ?? 'Orario'}
          value={slots.find((x) => x.id === timeFor)?.time || nowTime()}
          onChange={(time) => {
            const sl = slots.find((x) => x.id === timeFor)
            if (sl) setMealSlot(date, { id: sl.id, type: sl.type, time })
          }}
        />
      )}

      {/* nuovo pasto: tipo e orario */}
      <Sheet open={!!newMeal && !newTime} onClose={() => setNewMeal(null)} title="Nuovo pasto">
        {newMeal && (
          <>
            <div className="grid grid-cols-2 gap-2">
              {MEAL_TYPES.map((tp) => {
                const I = MEALS.find((x) => x.v === tp)!.icon
                return (
                  <button
                    key={tp}
                    onClick={() => setNewMeal({ type: tp })}
                    className={cx('press flex items-center gap-2.5 rounded-2xl px-4 py-3 text-[14.5px] font-semibold', newMeal.type === tp ? 'bg-accent text-on-accent' : 'bg-s2')}
                  >
                    <I size={17} /> {MEAL_LABEL[tp]}
                  </button>
                )
              })}
            </div>
            <button onClick={() => setNewTime(true)} className="press mt-3 flex w-full items-center justify-between rounded-2xl bg-s2 px-4 py-3.5 text-left">
              <span className="flex items-center gap-2.5 text-[14.5px] font-semibold">
                <Clock size={17} /> Orario
              </span>
              <span className="num text-[16px] font-semibold">{pendingTime}</span>
            </button>
            <Btn
              className="mt-4 w-full"
              onClick={() => {
                const id = `m${Date.now().toString(36)}`
                setMealSlot(date, { id, type: newMeal.type, time: pendingTime })
                setNewMeal(null)
                nav.push(<AddFood meal={newMeal.type} slot={id} date={date} />)
              }}
            >
              Aggiungi cibo
            </Btn>
          </>
        )}
      </Sheet>
      {newTime && <TimeSheet open onClose={() => setNewTime(false)} value={pendingTime} onChange={setPendingTime} title="Orario del pasto" />}

      <GradeSheet open={!!gradeFor} onClose={() => setGradeFor(null)} result={gradeResult} title={`Voto · ${gradeSlot?.label ?? ''}`} goal={goal} />

      <FoodSheet
        food={edit?.food ?? null}
        open={!!edit}
        onClose={() => setEdit(null)}
        initialGrams={edit?.grams}
        meal={edit?.meal ?? 'pranzo'}
        cta="Salva"
        onAdd={(grams, meal) => {
          if (edit) updateEntry(edit.id, { grams, meal, slot: meal === edit.meal ? edit.slot : undefined })
          setEdit(null)
        }}
        onDelete={() => {
          const e = edit
          if (!e) return
          confirmDelete({
            title: `Eliminare «${e.food.name}»?`,
            sub: 'La voce viene tolta dal diario.',
            onOk: () => {
              removeEntry(e.id)
              setEdit(null)
            },
          })
        }}
      />
    </div>
  )
}
