/** Lista della spesa: ingredienti mancanti delle ricette pianificate, alimenti quasi esauriti e voci aggiunte. */
import { Check, PackagePlus, Plus, Share2, ShoppingCart, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useStore } from '../store'
import { uid } from '../lib/calc'
import { fmtAmount, MAX_SERVINGS, shoppingList, type ShopItem } from '../lib/recipes'
import { shareText } from '../lib/files'
import { success, tap } from '../lib/native'
import { Btn, Card, cx, Empty, Header, SectionTitle, Stepper } from '../ui/kit'

const amount = (i: ShopItem) => (i.grams > 0 ? fmtAmount(i.grams, i.ing) : '')

export default function Shopping() {
  const { kitchen, setKitchen } = useStore()
  const [q, setQ] = useState('')
  const [msg, setMsg] = useState('')
  const items = shoppingList(kitchen)
  const checked = new Set(kitchen.checked)
  const todo = items.filter((i) => !checked.has(i.id))
  const done = items.filter((i) => checked.has(i.id))

  const toggle = (id: string) => {
    tap()
    setKitchen({ checked: checked.has(id) ? kitchen.checked.filter((x) => x !== id) : [...kitchen.checked, id] })
  }
  const add = () => {
    const name = q.trim()
    if (!name) return
    setKitchen({ manual: [...kitchen.manual, { id: 'm:' + uid(), name: name[0].toUpperCase() + name.slice(1) }] })
    setQ('')
  }
  /** le voci spuntate sono state comprate: entrano in dispensa e spariscono dalla lista */
  const stock = () => {
    const bought = done.flatMap((i) => (i.ing ? [i.ing.key] : []))
    setKitchen({
      pantry: [...new Set([...kitchen.pantry, ...bought])],
      low: kitchen.low.filter((k) => !checked.has(k)),
      manual: kitchen.manual.filter((m) => !checked.has(m.id)),
      checked: [],
    })
    success()
    setMsg(bought.length ? 'Aggiunti alla dispensa' : 'Voci rimosse')
  }
  const share = async () => {
    const lines = todo.map((i) => `• ${i.name}${amount(i) ? ` — ${amount(i)}` : ''}`)
    const r = await shareText('Lista della spesa', `Lista della spesa (Flex)\n\n${lines.join('\n')}`)
    setMsg(r === 'copied' ? 'Lista copiata negli appunti' : '')
  }

  const row = (i: ShopItem, n: number) => {
    const on = checked.has(i.id)
    return (
      <button key={i.id} onClick={() => toggle(i.id)} className={cx('press flex w-full items-center gap-3 py-2.5 text-left', n > 0 && 'border-t border-line')}>
        <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border', on ? 'border-transparent bg-up text-[#000]' : 'border-line bg-s3')}>
          {on && <Check size={14} strokeWidth={3} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cx('block truncate text-[14.5px] font-medium', on && 'text-mute line-through')}>{i.name}</span>
          <span className="block truncate text-[11.5px] text-dim">{i.from.join(' · ')}</span>
        </span>
        <span className="num shrink-0 text-[13px] text-mute">{amount(i)}</span>
      </button>
    )
  }

  return (
    <div className="min-h-full pb-12">
      <Header title="Spesa" />
      <div className="px-5">
        <div className="mt-1 flex gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
            placeholder="Aggiungi una voce…"
            className="h-11 min-w-0 flex-1 rounded-full bg-s2 px-4 text-[14.5px] outline-none placeholder:text-dim"
          />
          <Btn icon={Plus} className="!h-11 !px-4" disabled={!q.trim()} onClick={add} />
        </div>

        {!items.length && <Empty icon={ShoppingCart} title="Lista vuota" sub="Aggiungi una ricetta dalla sua scheda, segna un alimento come quasi esaurito oppure scrivi una voce qui sopra." />}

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
        {todo.length > 0 && (
          <Btn icon={Share2} className="mt-3 w-full" onClick={share}>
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
                      onClick={() => setKitchen({ planned: kitchen.planned.filter((x) => x.id !== p.id) })}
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
    </div>
  )
}
