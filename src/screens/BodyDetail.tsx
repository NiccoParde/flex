/** Una registrazione del corpo: si guarda toccandola; da "Modifica" si cambia o, con conferma, si elimina. */
import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNav } from '../nav'
import { useStore } from '../store'
import { dayKey, fmtDay, fmtN, fmtFrom } from '../lib/calc'
import { success } from '../lib/native'
import { MEASURES, SIDE_MEASURES, type BodyComp, type BodyEntry } from '../lib/types'
import { COMP_FIELDS, M_LABEL, MeasureFields, toMeasures, type MeasureDraft, type SideDraft } from '../ui/BodyFields'
import { Btn, Card, ConfirmSheet, Header, IconBtn, NumField, SectionTitle } from '../ui/kit'
import { AddPhoto, Media, MediaViewer, PhotoStrip } from '../ui/Photos'
import { confirmDelete } from '../ui/confirm'

const MAX_PHOTOS = 6
const compValue = (e: BodyEntry, k: 'bf' | keyof BodyComp) => (k === 'bf' ? e.bf : e.comp?.[k])

export default function BodyDetail({ id }: { id: string }) {
  const nav = useNav()
  const e = useStore((s) => s.body.find((b) => b.id === id))
  const [view, setView] = useState<string | null>(null)
  if (!e) return <Header title="Registrazione" />
  const photos = e.photos ?? []
  const comp = COMP_FIELDS.filter((f) => compValue(e, f.k) != null)
  const measures = MEASURES.filter((k) => e.m[k] != null)
  const sides = SIDE_MEASURES.filter((k) => e.sides?.[`${k}_sx`] != null || e.sides?.[`${k}_dx`] != null)

  return (
    <div className="min-h-full pb-12">
      <Header title={fmtDay(e.date)} right={<IconBtn icon={Pencil} label="Modifica" onClick={() => nav.push(<BodyEditor id={e.id} />)} />} />
      <div className="px-5">
        {e.weight != null && (
          <div className="num mt-3 text-[48px] leading-none font-bold tracking-tighter">
            {fmtN(e.weight, 1)}
            <span className="ml-1 text-[16px] font-medium text-mute">kg</span>
          </div>
        )}
        {photos.length > 0 && (
          <div className="no-scrollbar -mx-5 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5">
            {photos.map((p, i) => (
              <button key={p} onClick={() => setView(p)} aria-label={`Foto ${i + 1} di ${photos.length}`} className="press aspect-[3/4] shrink-0 snap-center overflow-hidden rounded-3xl" style={{ width: photos.length > 1 ? '82%' : '100%' }}>
                <Media id={p} className="h-full w-full" />
              </button>
            ))}
          </div>
        )}
        {comp.length > 0 && (
          <>
            <SectionTitle>Composizione</SectionTitle>
            <div className="grid grid-cols-2 gap-2">
              {comp.map((f) => (
                <Card key={f.k} className="!p-3.5">
                  <div className="num text-[19px] font-semibold">
                    {fmtN(compValue(e, f.k)!, 1)} <span className="text-[12px] font-medium text-mute">{f.suffix}</span>
                  </div>
                  <div className="text-[12px] text-mute">{f.label}</div>
                </Card>
              ))}
            </div>
          </>
        )}
        {measures.length > 0 && (
          <>
            <SectionTitle>Circonferenze</SectionTitle>
            <div className="grid grid-cols-3 gap-2">
              {measures.map((k) => (
                <Card key={k} className="!p-3">
                  <div className="num text-[17px] font-semibold">{fmtN(e.m[k]!, 1)} cm</div>
                  <div className="text-[11.5px] text-mute">{M_LABEL[k]}</div>
                </Card>
              ))}
            </div>
          </>
        )}
        {sides.length > 0 && (
          <>
            <SectionTitle>Destra e sinistra</SectionTitle>
            <Card className="!py-1">
              {sides.map((k) => (
                <div key={k} className="num flex items-center justify-between border-t border-line py-2.5 text-[13.5px] first:border-t-0">
                  <span className="font-medium">{M_LABEL[k]}</span>
                  <span className="text-mute">
                    Sx {e.sides?.[`${k}_sx`] != null ? fmtN(e.sides[`${k}_sx`]!, 1) : '–'} · Dx {e.sides?.[`${k}_dx`] != null ? fmtN(e.sides[`${k}_dx`]!, 1) : '–'} cm
                  </span>
                </div>
              ))}
            </Card>
          </>
        )}
      </div>
      {view && <MediaViewer id={view} onClose={() => setView(null)} />}
    </div>
  )
}

function BodyEditor({ id }: { id: string }) {
  const nav = useNav()
  const body = useStore((s) => s.body)
  const updateBody = useStore((s) => s.updateBody)
  const deleteBody = useStore((s) => s.deleteBody)
  const [e] = useState(() => body.find((b) => b.id === id)!)
  const [date, setDate] = useState(e.date)
  const [weight, setWeight] = useState<number | null>(e.weight ?? null)
  const [comp, setComp] = useState<Record<string, number | null>>(() => Object.fromEntries(COMP_FIELDS.map((f) => [f.k, compValue(e, f.k) ?? null])))
  const [m, setM] = useState<MeasureDraft>(e.m)
  const [sides, setSides] = useState<SideDraft>(e.sides ?? {})
  const [photos, setPhotos] = useState(e.photos ?? [])
  const [ask, setAsk] = useState(false)

  // la foto precedente a questa data fa da sagoma per la nuova
  const ghost = [...body].reverse().find((b) => b.id !== id && b.date <= date && b.photos?.length)?.photos?.[0]

  const save = () => {
    const c: BodyComp = {}
    for (const f of COMP_FIELDS) if (f.k !== 'bf' && comp[f.k] != null) c[f.k as keyof BodyComp] = comp[f.k]!
    updateBody({
      id,
      date,
      weight: weight ?? undefined,
      bf: comp.bf ?? undefined,
      comp: Object.keys(c).length ? c : undefined,
      photos: photos.length ? photos : undefined,
      ...toMeasures(m, sides),
    })
    success()
    nav.pop()
  }

  return (
    <div className="min-h-full pb-12">
      <Header title="Modifica" />
      <div className="px-5">
        <div className="mt-1 mb-1 px-1 text-[12px] text-mute">Data</div>
        <input type="date" value={date} max={dayKey()} onChange={(x) => x.target.value && setDate(x.target.value)} className="h-12 w-full rounded-2xl bg-s2 px-4 text-[15px] outline-none" />
        <div className="mt-3 mb-1 px-1 text-[12px] text-mute">Peso</div>
        <NumField optional min={30} max={300} value={weight} onChange={setWeight} suffix="kg" />

        <SectionTitle>Foto</SectionTitle>
        <PhotoStrip ids={photos} onRemove={(p) => confirmDelete({ title: 'Eliminare la foto?', onOk: () => setPhotos(photos.filter((x) => x !== p)) })} />
        {photos.length < MAX_PHOTOS && (
          <div className="mt-2">
            <AddPhoto ghost={ghost} onAdd={(p) => setPhotos((x) => [...x, p])} />
          </div>
        )}

        <SectionTitle>Composizione</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          {COMP_FIELDS.map((f) => (
            <div key={f.k}>
              <div className="mb-1 px-1 text-[12px] text-mute">{f.label}</div>
              <NumField optional min={f.min} max={f.max} value={comp[f.k]} onChange={(v) => setComp((x) => ({ ...x, [f.k]: v }))} suffix={f.suffix} />
            </div>
          ))}
        </div>

        <SectionTitle>Misure</SectionTitle>
        <MeasureFields m={m} sides={sides} onM={setM} onSides={setSides} hint={() => undefined} />

        <Btn className="mt-5 w-full" onClick={save}>
          Salva
        </Btn>
        <Btn variant="danger" icon={Trash2} className="mt-2 w-full" onClick={() => setAsk(true)}>
          Elimina registrazione
        </Btn>
      </div>
      <ConfirmSheet
        open={ask}
        onClose={() => setAsk(false)}
        onConfirm={() => {
          nav.popAll()
          deleteBody(id)
        }}
        icon={Trash2}
        title="Eliminare la registrazione?"
        sub={`Peso, misure e foto ${fmtFrom('del', e.date)} verranno eliminati.`}
        action="Elimina"
      />
    </div>
  )
}
