/** Etichette e campi condivisi tra nuova misurazione e modifica di una registrazione. */
import { ArrowLeftRight, Ruler } from 'lucide-react'
import { useState } from 'react'
import { MEASURES, SIDE_MEASURES, type BodyComp, type BodyEntry, type MeasureKey, type SideKey } from '../lib/types'
import MeasureGuide from './MeasureGuide'
import { cx, NumField } from './kit'

export const M_LABEL: Record<MeasureKey, string> = {
  collo: 'Collo',
  spalle: 'Spalle',
  petto: 'Petto',
  braccio: 'Braccio',
  avambraccio: 'Avambraccio',
  vita: 'Vita',
  fianchi: 'Fianchi',
  coscia: 'Coscia',
  polpaccio: 'Polpaccio',
}

export const COMP_FIELDS: { k: 'bf' | keyof BodyComp; label: string; suffix: string; min: number; max: number }[] = [
  { k: 'bf', label: 'Massa grassa', suffix: '%', min: 2, max: 70 },
  { k: 'muscle', label: 'Massa muscolare', suffix: 'kg', min: 10, max: 120 },
  { k: 'water', label: 'Acqua corporea', suffix: '%', min: 20, max: 80 },
  { k: 'bone', label: 'Massa ossea', suffix: 'kg', min: 0.5, max: 8 },
  { k: 'visceral', label: 'Grasso viscerale', suffix: 'liv.', min: 1, max: 30 },
  { k: 'bmr', label: 'Metabolismo basale', suffix: 'kcal', min: 600, max: 4000 },
]

export type MeasureDraft = Partial<Record<MeasureKey, number | null>>
export type SideDraft = Partial<Record<SideKey, number | null>>

const clean = <K extends string>(o: Partial<Record<K, number | null>>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null)) as Partial<Record<K, number>>

/** misure da salvare: se è indicato solo il dettaglio destra/sinistra, la circonferenza è la media */
export function toMeasures(m: MeasureDraft, sides: SideDraft): Pick<BodyEntry, 'm' | 'sides'> {
  const out = clean<MeasureKey>(m)
  const s = clean<SideKey>(sides)
  for (const k of SIDE_MEASURES) {
    const vals = [s[`${k}_sx`], s[`${k}_dx`]].filter((v): v is number => v != null)
    if (out[k] == null && vals.length) out[k] = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10
  }
  return { m: out, sides: Object.keys(s).length ? s : undefined }
}

export function MeasureFields({
  m,
  sides,
  onM,
  onSides,
  hint,
}: {
  m: MeasureDraft
  sides: SideDraft
  onM: (m: MeasureDraft) => void
  onSides: (s: SideDraft) => void
  /** ultimo valore noto, mostrato come suggerimento */
  hint: (k: MeasureKey) => number | undefined
}) {
  const [both, setBoth] = useState(Object.keys(sides).length > 0)
  const [guide, setGuide] = useState(false)
  return (
    <>
      <div className="mb-2 flex items-center justify-between px-1">
        <span className="text-[12px] text-mute">Circonferenze (cm) · anche solo alcune</span>
        <button onClick={() => setGuide(true)} className="press flex shrink-0 items-center gap-1.5 rounded-full bg-s3 px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap">
          <Ruler size={13} /> Dove misurare
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {MEASURES.map((k) => (
          <div key={k}>
            <div className="mb-1 px-1 text-[12px] text-mute">{M_LABEL[k]}</div>
            <NumField optional value={m[k] ?? null} onChange={(v) => onM({ ...m, [k]: v })} suffix="cm" placeholder={String(hint(k) ?? '–')} />
          </div>
        ))}
      </div>
      <button onClick={() => setBoth(!both)} className={cx('press mt-3 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left', both ? 'bg-s3' : 'bg-s2')}>
        <ArrowLeftRight size={17} className="text-mute" />
        <span className="flex-1 text-[14px] font-semibold">Destra e sinistra separate</span>
        <span className="text-[12px] text-mute">{both ? 'Nascondi' : 'Mostra'}</span>
      </button>
      {both && (
        <div className="anim-fade mt-2 flex flex-col gap-2">
          {SIDE_MEASURES.map((k) => (
            <div key={k} className="grid grid-cols-[1fr_96px_96px] items-center gap-2">
              <span className="px-1 text-[13px] font-medium">{M_LABEL[k]}</span>
              {(['sx', 'dx'] as const).map((s) => (
                <NumField key={s} optional className="!px-2.5" value={sides[`${k}_${s}`] ?? null} onChange={(v) => onSides({ ...sides, [`${k}_${s}`]: v })} suffix={s === 'sx' ? 'Sx' : 'Dx'} />
              ))}
            </div>
          ))}
        </div>
      )}
      <MeasureGuide open={guide} onClose={() => setGuide(false)} />
    </>
  )
}
