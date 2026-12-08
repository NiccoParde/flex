import { Check, Plus, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useStore } from '../store'
import { uid } from '../lib/calc'
import { DEFAULT_PRESET, isActive, presetSettings, snapshot, type Preset } from '../lib/presets'
import { success, tap } from '../lib/native'
import { Btn, Card, ConfirmSheet, Sheet, Tile } from './kit'

/** Impostazioni → Preset: "Default" più quelli salvati dall'utente. */
export default function PresetsCard() {
  const settings = useStore((s) => s.settings)
  const restSec = useStore((s) => s.restSec)
  const presets = useStore((s) => s.presets)
  const setSettings = useStore((s) => s.setSettings)
  const setRest = useStore((s) => s.setRest)
  const setPresets = useStore((s) => s.setPresets)
  const [ask, setAsk] = useState<{ preset: Preset; kind: 'apply' | 'delete' } | null>(null)
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')

  const apply = (p: Preset) => {
    setSettings(presetSettings(p))
    setRest(p.restSec)
    success()
  }

  const save = () => {
    const label = name.trim()
    if (!label) return
    // lo stesso nome aggiorna il preset esistente
    const old = presets.find((p) => p.name.toLowerCase() === label.toLowerCase())
    const next = snapshot(old?.id ?? uid(), label, settings, restSec)
    setPresets(old ? presets.map((p) => (p.id === old.id ? next : p)) : [...presets, next])
    success()
    setNaming(false)
    setName('')
  }

  return (
    <>
      <Card className="!py-1.5">
        {[DEFAULT_PRESET, ...presets].map((p) => {
          const on = isActive(p, settings, restSec)
          const own = p.id !== DEFAULT_PRESET.id
          return (
            <div key={p.id} className="flex items-center gap-3 py-2.5">
              <button
                onClick={() => {
                  tap()
                  if (!on) setAsk({ preset: p, kind: 'apply' })
                }}
                className="press flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <Tile icon={own ? SlidersHorizontal : RotateCcw} color={own ? '#4f8cff' : '#8f8f8f'} size={30} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium">{p.name}</span>
                  <span className="block text-[12.5px] text-mute">{own ? 'Salvato da te' : 'Impostazioni originali'}</span>
                </span>
                {on && (
                  <span className="flex items-center gap-1 rounded-full bg-up/15 px-2.5 py-0.5 text-[11.5px] font-semibold text-up">
                    <Check size={12} strokeWidth={3} /> In uso
                  </span>
                )}
              </button>
              {own && (
                <button aria-label={`Elimina il preset ${p.name}`} onClick={() => setAsk({ preset: p, kind: 'delete' })} className="press flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-s3 text-mute">
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          )
        })}
        <button onClick={() => setNaming(true)} className="press flex w-full items-center gap-3 border-t border-line py-3 text-left">
          <Tile icon={Plus} color="#2fd27a" size={30} />
          <span className="text-[15px] font-medium">Salva le impostazioni attuali</span>
        </button>
      </Card>
      <div className="mt-2 px-1 text-[12px] leading-snug text-dim">Un preset conserva colori, allenamento, suoni e notifiche.</div>

      <Sheet open={naming} onClose={() => setNaming(false)} title="Nuovo preset">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && save()}
          placeholder="Nome, es. Palestra"
          maxLength={30}
          className="h-12 w-full rounded-2xl bg-s2 px-4 text-[16px] font-medium outline-none placeholder:text-dim"
        />
        <Btn className="mt-4 w-full" disabled={!name.trim()} onClick={save}>
          Salva
        </Btn>
      </Sheet>

      <Sheet open={ask?.kind === 'apply'} onClose={() => setAsk(null)} title={`Applicare “${ask?.preset.name ?? ''}”?`}>
        <div className="text-[14px] leading-snug text-mute">Colori, allenamento, suoni e notifiche cambiano come nel preset. I dati restano invariati.</div>
        <Btn
          className="mt-5 w-full"
          onClick={() => {
            if (ask) apply(ask.preset)
            setAsk(null)
          }}
        >
          Applica
        </Btn>
        <Btn variant="dark" className="mt-2 w-full" onClick={() => setAsk(null)}>
          Annulla
        </Btn>
      </Sheet>
      <ConfirmSheet
        open={ask?.kind === 'delete'}
        onClose={() => setAsk(null)}
        onConfirm={() => ask && setPresets(presets.filter((p) => p.id !== ask.preset.id))}
        icon={Trash2}
        title={`Eliminare “${ask?.preset.name ?? ''}”?`}
        sub="Le impostazioni in uso non cambiano."
        action="Elimina"
      />
    </>
  )
}
