/** Lista della spesa: ingredienti mancanti delle ricette pianificate, alimenti quasi esauriti e voci aggiunte. */
import { Check, Loader2, PackagePlus, Plus, Search, Share2, ShoppingCart, Trash2, X } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { useStore } from '../store'
import { findBaseFoods, sameFoodKey } from '../lib/baseFoods'
import { uid } from '../lib/calc'
import { localFoods, onlineFoods } from '../lib/foodSearch'
import { fmtAmount, MAX_SERVINGS, removeFromList, shoppingList, type ShopItem } from '../lib/recipes'
import { shareText } from '../lib/files'
import { success, tap } from '../lib/native'
import { SwipeRow } from '../ui/extras'
import { confirmDelete } from '../ui/confirm'
import { Btn, Card, ConfirmSheet, cx, Empty, Header, SectionTitle, Sheet, Stepper } from '../ui/kit'

const amount = (i: ShopItem) => (i.grams > 0 ? fmtAmount(i.grams, i.ing) : '')

interface Found {
  basic: string[]
  products: { name: string; brand?: string }[]
  note: string
}

/** ricerca di una voce tra alimenti di base e prodotti, oppure testo libero */
function AddSheet({ open, onClose, onAdd, names }: { open: boolean; onClose: () => void; onAdd: (name: string) => void; names: string[] }) {
  const [q, setQ] = useState('')
  const [found, setFound] = useState<Found | null>(null)
  const [busy, setBusy] = useState(false)
  const run = useRef(0)
  const inList = new Set(names.map((n) => n.toLowerCase()))
  const typed = q.trim() ? q.trim()[0].toUpperCase() + q.trim().slice(1) : ''

  const close = () => {
    run.current++
    setQ('')
    setFound(null)
    setBusy(false)
    onClose()
  }

  const search = async (e: FormEvent) => {
    e.preventDefault()
    const text = q.trim()
    if (!text) return
    tap()
    ;(document.activeElement as HTMLElement | null)?.blur()
    const mine = ++run.current
    setBusy(true)
    const basic = findBaseFoods(text, [], 10)
    const local = await localFoods(text, 30)
    const seen = new Set(basic.map(sameFoodKey))
    const pick = (list: typeof local) =>
      list.flatMap((f) => {
        const key = sameFoodKey(`${f.name} ${f.brand ?? ''}`)
        if (seen.has(key)) return []
        seen.add(key)
        return [{ name: f.name, brand: f.brand }]
      })
    const products = pick(local)
    if (mine !== run.current) return
    // prima ciò che è già sul telefono, poi si aggiungono i prodotti trovati in rete
    setFound({ basic, products, note: '' })
    const net = await onlineFoods(text, local).catch(() => ({ foods: [], problem: 'errore' as const }))
    if (mine !== run.current) return
    setBusy(false)
    setFound({
      basic,
      products: [...pick(net.foods), ...products].slice(0, 40),
      note: net.problem === 'offline' ? 'Senza rete: solo gli alimenti sul telefono.' : net.problem ? 'La ricerca in rete non risponde: riprova tra poco.' : '',
    })
  }

  const row = (label: string, sub?: string) => {
    const full = sub ? `${label} (${sub})` : label
    const done = inList.has(full.toLowerCase())
    return (
      <button key={full} disabled={done} onClick={() => onAdd(full)} className="press flex w-full items-center gap-3 border-t border-line py-2.5 text-left first:border-t-0">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium">{label}</span>
          {sub && <span className="block truncate text-[12px] text-mute">{sub}</span>}
        </span>
        {done ? <Check size={18} className="text-up" /> : <Plus size={18} className="text-mute" />}
      </button>
    )
  }

  return (
    <Sheet open={open} onClose={close} title="Aggiungi alla spesa" full>
      <form onSubmit={search} className="flex gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-s2 px-4">
          <Search size={17} className="text-mute" />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setFound(null)
              run.current++
              setBusy(false)
            }}
            enterKeyHint="search"
            placeholder="Latte, detersivo, biscotti Coop…"
            className="h-11 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-dim"
          />
          {q && (
            <button type="button" aria-label="Cancella" onClick={() => (setQ(''), setFound(null))}>
              <X size={16} className="text-mute" />
            </button>
          )}
        </div>
        <button type="submit" disabled={!q.trim()} className="press h-11 shrink-0 rounded-full bg-accent px-4 text-[14px] font-semibold text-on-accent disabled:opacity-40">
          Cerca
        </button>
      </form>

      {typed && (
        <button onClick={() => onAdd(typed)} disabled={inList.has(typed.toLowerCase())} className="press mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-line py-2.5 text-[13.5px] font-semibold disabled:opacity-40">
          {inList.has(typed.toLowerCase()) ? <Check size={15} /> : <Plus size={15} />}
          Aggiungi “{typed}”
        </button>
      )}

      {found && (
        <>
          {found.basic.length > 0 && (
            <>
              <div className="mt-4 mb-1 text-[12px] font-semibold text-dim uppercase">Alimenti di base</div>
              {found.basic.map((n) => row(n))}
            </>
          )}
          {found.products.length > 0 && (
            <>
              <div className="mt-4 mb-1 text-[12px] font-semibold text-dim uppercase">Prodotti</div>
              {found.products.map((p) => row(p.name, p.brand))}
            </>
          )}
          {!busy && !found.basic.length && !found.products.length && <div className="mt-4 text-center text-[13px] text-mute">Nessun alimento trovato.</div>}
          {found.note && <div className="mt-3 text-center text-[12.5px] text-mute">{found.note}</div>}
        </>
      )}
      {busy && (
        <div className="mt-4 flex items-center justify-center gap-2 text-[13px] text-mute">
          <Loader2 size={15} className="animate-spin" /> Ricerca in corso…
        </div>
      )}
    </Sheet>
  )
}

export default function Shopping() {
  const kitchen = useStore((s) => s.kitchen)
  const setKitchen = useStore((s) => s.setKitchen)
  const [adding, setAdding] = useState(false)
  const [emptying, setEmptying] = useState(false)
  const [msg, setMsg] = useState('')
  const items = shoppingList(kitchen)
  const checked = new Set(kitchen.checked)
  const todo = items.filter((i) => !checked.has(i.id))
  const done = items.filter((i) => checked.has(i.id))

  const toggle = (id: string) => {
    tap()
    setKitchen({ checked: checked.has(id) ? kitchen.checked.filter((x) => x !== id) : [...kitchen.checked, id] })
  }
  const add = (name: string) => {
    tap()
    setMsg('')
    setKitchen({ manual: [...useStore.getState().kitchen.manual, { id: 'm:' + uid(), name }] })
  }
  const remove = (id: string) => {
    tap()
    setKitchen(removeFromList(useStore.getState().kitchen, id))
  }
  /** le voci spuntate sono state comprate: entrano in dispensa e spariscono dalla lista */
  const stock = () => {
    const bought = done.filter((i) => i.ing).map((i) => i.name)
    setKitchen({
      pantry: [...new Set([...kitchen.pantry, ...bought])],
      low: kitchen.low.filter((name) => !done.some((i) => i.name === name)),
      manual: kitchen.manual.filter((m) => !checked.has(m.id)),
      checked: [],
    })
    success()
    setMsg(bought.length ? 'Aggiunti alla dispensa' : 'Voci rimosse')
  }
  const empty = () => {
    setKitchen({ planned: [], manual: [], low: [], checked: [] })
    setEmptying(false)
    success()
    setMsg('Lista svuotata')
  }
  const share = async () => {
    const lines = todo.map((i) => `• ${i.name}${amount(i) ? ` — ${amount(i)}` : ''}`)
    const r = await shareText('Lista della spesa', `Lista della spesa (Flex)\n\n${lines.join('\n')}`)
    setMsg(r === 'copied' ? 'Lista copiata negli appunti' : '')
  }

  const row = (i: ShopItem, n: number) => {
    const on = checked.has(i.id)
    return (
      <SwipeRow key={i.id} onDelete={() => confirmDelete({ title: `Eliminare «${i.name}»?`, sub: 'La voce viene tolta dalla lista.', onOk: () => remove(i.id) })} className="!rounded-none">
        <button onClick={() => toggle(i.id)} className={cx('press flex w-full items-center gap-3 py-2.5 text-left', n > 0 && 'border-t border-line')}>
          <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border', on ? 'border-transparent bg-up text-[#000]' : 'border-line bg-s3')}>
            {on && <Check size={14} strokeWidth={3} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className={cx('block truncate text-[14.5px] font-medium', on && 'text-mute line-through')}>{i.name}</span>
            <span className="block truncate text-[11.5px] text-dim">{i.from.join(' · ')}</span>
          </span>
          <span className="num shrink-0 pr-0.5 text-[13px] text-mute">{amount(i)}</span>
        </button>
      </SwipeRow>
    )
  }

  return (
    <div className="min-h-full pb-28">
      <Header
        title="Spesa"
        right={
          items.length > 0 || kitchen.planned.length > 0 ? (
            <button onClick={() => setEmptying(true)} className="press flex h-9 items-center gap-1.5 rounded-full bg-s2 px-3 text-[13px] font-semibold">
              <Trash2 size={14} /> Svuota
            </button>
          ) : null
        }
      />
      <div className="px-5">
        {!items.length && <Empty icon={ShoppingCart} title="Lista vuota" sub="Aggiungi una voce con il pulsante in basso, una ricetta dalla sua scheda oppure segna un alimento come quasi esaurito." />}

        {todo.length > 0 && (
          <>
            <SectionTitle>Da acquistare</SectionTitle>
            <Card className="!py-1">{todo.map(row)}</Card>
          </>
        )}
        {done.length > 0 && (
          <>
            <SectionTitle>Nel carrello</SectionTitle>
            <Card className="!py-1">{done.map(row)}</Card>
            <Btn variant="dark" icon={PackagePlus} className="mt-2 w-full" onClick={stock}>
              Sposta in dispensa
            </Btn>
          </>
        )}
        {items.length > 0 && <div className="mt-2 px-1 text-[11.5px] text-dim">Scorri una voce verso sinistra per eliminarla.</div>}
        {todo.length > 0 && (
          <Btn icon={Share2} variant="dark" className="mt-3 w-full" onClick={share}>
            Condividi la lista
          </Btn>
        )}
        {msg && <div className="mt-2 text-center text-[12.5px] text-mute">{msg}</div>}

        {kitchen.planned.length > 0 && (
          <>
            <SectionTitle>Ricette pianificate</SectionTitle>
            <div className="flex flex-col gap-2">
              {kitchen.planned.map((p) => (
                <Card key={p.id} className="!p-3">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold">{p.name}</span>
                    <button
                      aria-label={`Rimuovi ${p.name}`}
                      onClick={() => confirmDelete({ title: `Rimuovere «${p.name}»?`, sub: 'I suoi ingredienti escono dalla lista.', action: 'Rimuovi', onOk: () => setKitchen({ planned: useStore.getState().kitchen.planned.filter((x) => x.id !== p.id) }) })}
                      className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-s3 text-down"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <div className="mt-2">
                    <Stepper
                      value={p.servings}
                      step={1}
                      min={1}
                      max={MAX_SERVINGS}
                      int
                      unit={p.servings === 1 ? 'porzione' : 'porzioni'}
                      onChange={(servings) => setKitchen({ planned: kitchen.planned.map((x) => (x.id === p.id ? { ...x, servings } : x)) })}
                    />
                  </div>
                </Card>
              ))}
            </div>
          </>
        )}
      </div>

      {/* pulsante fisso: aggiungi una voce */}
      <div className="pointer-events-none fixed inset-x-0 z-[31] mx-auto flex max-w-[480px] justify-end px-5" style={{ bottom: 'calc(20px + var(--sab))' }}>
        <button onClick={() => setAdding(true)} className="press pointer-events-auto flex items-center gap-2 rounded-full bg-accent px-5 py-3.5 text-[15px] font-semibold text-on-accent shadow-lg shadow-black/40">
          <Plus size={19} strokeWidth={2.4} /> Articolo
        </button>
      </div>

      <AddSheet open={adding} onClose={() => setAdding(false)} onAdd={add} names={items.map((i) => i.name)} />
      <ConfirmSheet
        open={emptying}
        onClose={() => setEmptying(false)}
        onConfirm={empty}
        icon={Trash2}
        title="Svuotare la lista?"
        sub="Vengono rimosse le voci, le ricette pianificate e le segnalazioni di alimenti quasi esauriti. La dispensa resta invariata."
        action="Svuota"
      />
    </div>
  )
}
