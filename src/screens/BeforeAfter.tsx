/** Galleria dei progressi e confronto "prima / ora": affiancate o con cursore, con peso, grasso e vita. */
import { ImageOff } from 'lucide-react'
import { useState } from 'react'
import { useNav } from '../nav'
import { useStore } from '../store'
import { fmtN, fmtShort } from '../lib/calc'
import type { BodyEntry } from '../lib/types'
import { Card, cx, Empty, Header, Segmented, SectionTitle } from '../ui/kit'
import { Media } from '../ui/Photos'
import BodyDetail from './BodyDetail'

const facts = (e: BodyEntry) => [e.weight && `${fmtN(e.weight, 1)} kg`, e.bf && `${fmtN(e.bf, 1)}% grasso`, e.m.vita && `Vita ${fmtN(e.m.vita, 0)} cm`].filter(Boolean) as string[]
const year = (d: string) => `${fmtShort(d)} ${d.slice(0, 4)}`

function Caption({ e, label, right }: { e: BodyEntry; label: string; right?: boolean }) {
  return (
    <div className={cx('pointer-events-none absolute bottom-2 rounded-xl bg-[#000]/65 px-2.5 py-1.5 text-[11px] leading-tight text-[#fff]', right ? 'right-2 text-right' : 'left-2')}>
      <div className="font-semibold">
        {label} · {year(e.date)}
      </div>
      {facts(e).map((f) => (
        <div key={f} className="num">
          {f}
        </div>
      ))}
    </div>
  )
}

export default function BeforeAfter() {
  const nav = useNav()
  const body = useStore((s) => s.body)
  const withPhoto = body.filter((b) => b.photos?.length)
  const [view, setView] = useState<'fianco' | 'cursore'>('fianco')
  const [a, setA] = useState<string | undefined>()
  const [b, setB] = useState<string | undefined>()
  const [side, setSide] = useState<'prima' | 'ora'>('prima')
  const [cut, setCut] = useState(50)
  const before = withPhoto.find((x) => x.id === a) ?? withPhoto[0]
  const after = withPhoto.find((x) => x.id === b) ?? withPhoto[withPhoto.length - 1]

  return (
    <div className="min-h-full pb-12">
      <Header title="Progressi" />
      <div className="px-5">
        {withPhoto.length === 0 ? (
          <Empty icon={ImageOff} title="Nessuna foto" sub="Aggiungi una foto a una misurazione: dalla seconda in poi potrai confrontare prima e ora." />
        ) : (
          <>
            {withPhoto.length > 1 && (
              <>
                <Segmented
                  className="mt-1"
                  value={view}
                  onChange={setView}
                  options={[
                    { v: 'fianco', label: 'Affiancate' },
                    { v: 'cursore', label: 'Cursore' },
                  ]}
                />
                {view === 'fianco' ? (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {[before, after].map((e, i) => (
                      <div key={i} className="relative aspect-[3/5] overflow-hidden rounded-3xl">
                        <Media id={e.photos![0]} className="h-full w-full" />
                        <Caption e={e} label={i ? 'Ora' : 'Prima'} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    <div className="relative mt-3 aspect-[3/4] overflow-hidden rounded-3xl">
                      <Media id={after.photos![0]} className="absolute inset-0 h-full w-full" />
                      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - cut}% 0 0)` }}>
                        <Media id={before.photos![0]} className="h-full w-full" />
                      </div>
                      <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#fff]" style={{ left: `${cut}%` }} />
                      <Caption e={before} label="Prima" />
                      <Caption e={after} label="Ora" right />
                    </div>
                    <input aria-label="Cursore di confronto" type="range" min={0} max={100} value={cut} onChange={(x) => setCut(Number(x.target.value))} className="mt-3 h-2 w-full accent-[var(--color-accent)]" />
                  </>
                )}
                {before.weight && after.weight && (
                  <Card className="mt-3 !p-3 text-center">
                    <span className="num text-[14px] font-semibold">
                      {after.weight - before.weight > 0 ? '+' : ''}
                      {fmtN(after.weight - before.weight, 1)} kg
                      {before.m.vita && after.m.vita ? ` · vita ${after.m.vita - before.m.vita > 0 ? '+' : ''}${fmtN(after.m.vita - before.m.vita, 1)} cm` : ''}
                    </span>
                  </Card>
                )}
                <Segmented
                  className="mt-4"
                  value={side}
                  onChange={setSide}
                  options={[
                    { v: 'prima', label: `Prima: ${fmtShort(before.date)}` },
                    { v: 'ora', label: `Ora: ${fmtShort(after.date)}` },
                  ]}
                />
                <div className="mt-1.5 px-1 text-[12px] text-dim">Scegli sotto la foto da usare come «{side === 'prima' ? 'Prima' : 'Ora'}».</div>
              </>
            )}

            <SectionTitle>Galleria</SectionTitle>
            <div className="grid grid-cols-3 gap-2">
              {[...withPhoto].reverse().map((e) => {
                const on = withPhoto.length > 1 && e.id === (side === 'prima' ? before.id : after.id)
                return (
                  <button
                    key={e.id}
                    onClick={() => (withPhoto.length > 1 ? (side === 'prima' ? setA : setB)(e.id) : nav.push(<BodyDetail id={e.id} />))}
                    className={cx('press relative aspect-[3/4] overflow-hidden rounded-2xl', on && 'ring-2 ring-white')}
                  >
                    <Media id={e.photos![0]} className="h-full w-full" />
                    <span className="num absolute bottom-1 left-1 rounded-md bg-[#000]/65 px-1.5 py-0.5 text-[10.5px] font-semibold text-[#fff]">{fmtShort(e.date)}</span>
                  </button>
                )
              })}
            </div>
            <div className="mt-3 px-1 text-[12px] text-dim">Per un confronto onesto usa la stessa luce, la stessa distanza e la stessa posa: la fotocamera di Flex mostra in trasparenza lo scatto precedente.</div>
          </>
        )}
      </div>
    </div>
  )
}
