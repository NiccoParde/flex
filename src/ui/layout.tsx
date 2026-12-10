/** Schede componibili: le sezioni si spostano e si nascondono; la scelta resta nelle impostazioni. */
import { GripVertical, LayoutList } from 'lucide-react'
import { Fragment, useState, type ReactNode } from 'react'
import { tap } from '../lib/native'
import type { ScreenId } from '../lib/theme'
import { useStore } from '../store'
import { Btn, cx, IconBtn, Sheet, Toggle } from './kit'
import Sortable, { moved } from './Sortable'

export interface Section {
  id: string
  label: string
  node: ReactNode
}

/** ordine scelto; una sezione aggiunta da un aggiornamento resta dopo quella che la precede di norma */
function orderIds(ids: string[], saved?: string[]) {
  const out = (saved ?? []).filter((id) => ids.includes(id))
  ids.forEach((id, i) => {
    if (out.includes(id)) return
    const before = ids.slice(0, i).reverse().find((x) => out.includes(x))
    out.splice(before ? out.indexOf(before) + 1 : 0, 0, id)
  })
  return out
}

/** pulsante «Modifica layout», sezioni nell'ordine scelto e foglio per cambiarlo */
export function useSections(screen: ScreenId, items: Section[]) {
  const saved = useStore((s) => s.settings.layout?.[screen])
  const [open, setOpen] = useState(false)
  const ids = orderIds(items.map((i) => i.id), saved?.order)
  const hidden = new Set(saved?.hidden)
  const byId = new Map(items.map((i) => [i.id, i]))

  const save = (value?: { order: string[]; hidden: string[] }) => {
    const { settings, setSettings } = useStore.getState()
    setSettings({ layout: { ...settings.layout, [screen]: value } })
  }

  return {
    button: <IconBtn icon={LayoutList} label="Modifica layout" onClick={() => setOpen(true)} />,
    sections: ids.filter((id) => !hidden.has(id)).map((id) => <Fragment key={id}>{byId.get(id)!.node}</Fragment>),
    sheet: (
      <Sheet open={open} onClose={() => setOpen(false)} title="Layout">
        <div className="mb-1 text-[12px] text-dim">Trascinare le voci per cambiarne l’ordine</div>
        <Sortable items={ids} keyOf={(id) => id} onReorder={(from, to) => save({ order: moved(ids, from, to), hidden: [...hidden] })}>
          {(id, i, { lifted, handle }) => {
            const label = byId.get(id)!.label
            const off = hidden.has(id)
            return (
              <div className={cx('flex items-center gap-2 py-2', i > 0 && 'border-t border-line', lifted && 'rounded-xl border-transparent bg-s3 shadow-2xl')}>
                {/* la maniglia parte subito, il nome dopo una pressione prolungata */}
                <span aria-label={`Sposta ${label}`} className="flex h-9 w-9 shrink-0 cursor-grab items-center justify-center text-mute" {...handle(true)}>
                  <GripVertical size={18} />
                </span>
                <span className={cx('min-w-0 flex-1 py-1 text-[14.5px] leading-snug font-medium', off && 'text-dim')} {...handle()}>
                  {label}
                </span>
                <Toggle
                  on={!off}
                  label={`Mostra ${label}`}
                  onChange={(on) => {
                    tap()
                    save({ order: ids, hidden: on ? [...hidden].filter((x) => x !== id) : [...hidden, id] })
                  }}
                />
              </div>
            )
          }}
        </Sortable>
        <Btn variant="dark" className="mt-3 w-full" onClick={() => save(undefined)}>
          Ripristina
        </Btn>
      </Sheet>
    ),
  }
}
