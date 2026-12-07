/** Dove si prendono le circonferenze: schema del corpo con il punto esatto e le istruzioni. */
import { useState } from 'react'
import type { MeasureKey } from '../lib/types'
import { cx, Sheet } from './kit'

/** y = altezza del metro sullo schema; x1/x2 = estremi del tratto */
const POINTS: Record<MeasureKey, { label: string; y: number; x1: number; x2: number; how: string }> = {
  collo: { label: 'Collo', y: 47, x1: 90, x2: 110, how: 'Appena sotto il pomo d’Adamo, con il metro orizzontale e lo sguardo in avanti.' },
  spalle: { label: 'Spalle', y: 66, x1: 56, x2: 144, how: 'Intorno al punto più largo dei deltoidi, braccia lungo i fianchi. Conviene farsi aiutare.' },
  petto: { label: 'Petto', y: 86, x1: 68, x2: 132, how: 'All’altezza dei capezzoli, dopo un’espirazione normale, senza gonfiare il torace.' },
  braccio: { label: 'Braccio', y: 96, x1: 50, x2: 68, how: 'A metà tra spalla e gomito, braccio rilassato lungo il fianco. Usa sempre lo stesso lato o registra entrambi.' },
  avambraccio: { label: 'Avambraccio', y: 142, x1: 42, x2: 58, how: 'Nel punto più largo, poco sotto il gomito, con il braccio disteso e rilassato.' },
  vita: { label: 'Vita', y: 128, x1: 76, x2: 124, how: 'All’altezza dell’ombelico, addome rilassato, a fine espirazione.' },
  fianchi: { label: 'Fianchi', y: 158, x1: 72, x2: 128, how: 'Nel punto di massima sporgenza dei glutei, piedi uniti.' },
  coscia: { label: 'Coscia', y: 188, x1: 72, x2: 98, how: 'A metà tra inguine e ginocchio, in piedi con il peso distribuito sulle due gambe.' },
  polpaccio: { label: 'Polpaccio', y: 262, x1: 74, x2: 96, how: 'Nel punto più largo, in piedi, muscolo non contratto.' },
}

function Figure({ sel }: { sel: MeasureKey }) {
  return (
    <svg viewBox="0 0 200 330" className="mx-auto h-[300px]" aria-hidden>
      <g fill="var(--color-s3)" stroke="var(--color-dim)" strokeWidth="1">
        <circle cx="100" cy="24" r="17" />
        <path d="M91 39h18v14c10 3 24 5 32 12 6 6 8 16 10 30l9 46 6 28-11 3-10-30-12-40-5-20-2 24-6 22 6 20c3 10 4 22 3 36l-6 50 2 28-4 40 6 12h-20l-2-14 2-38-4-38-3-34h-2l-3 34-4 38 2 38-2 14H70l6-12-4-40 2-28-6-50c-1-14 0-26 3-36l6-20-6-22-2-24-5 20-12 40-10 30-11-3 6-28 9-46c2-14 4-24 10-30 8-7 22-9 32-12z" />
      </g>
      {Object.entries(POINTS).map(([k, p]) => {
        const on = k === sel
        return (
          <g key={k}>
            <line x1={p.x1} x2={p.x2} y1={p.y} y2={p.y} stroke={on ? '#ff9f0a' : 'var(--color-mute)'} strokeWidth={on ? 4 : 1.4} strokeDasharray={on ? undefined : '3 3'} strokeLinecap="round" opacity={on ? 1 : 0.6} />
            {on && (
              <>
                <circle cx={p.x1} cy={p.y} r={3.5} fill="#ff9f0a" />
                <circle cx={p.x2} cy={p.y} r={3.5} fill="#ff9f0a" />
              </>
            )}
          </g>
        )
      })}
    </svg>
  )
}

export default function MeasureGuide({ open, onClose, initial = 'vita' }: { open: boolean; onClose: () => void; initial?: MeasureKey }) {
  const [sel, setSel] = useState<MeasureKey>(initial)
  return (
    <Sheet open={open} onClose={onClose} title="Punti di misurazione" full>
      <Figure sel={sel} />
      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
        {(Object.keys(POINTS) as MeasureKey[]).map((k) => (
          <button key={k} onClick={() => setSel(k)} className={cx('press rounded-full px-3 py-1.5 text-[12.5px] font-semibold', sel === k ? 'bg-accent text-on-accent' : 'bg-s2 text-mute')}>
            {POINTS[k].label}
          </button>
        ))}
      </div>
      <div className="mt-3 rounded-2xl bg-s2 p-4">
        <div className="text-[14.5px] font-semibold">{POINTS[sel].label}</div>
        <div className="mt-1 text-[13px] leading-relaxed text-mute">{POINTS[sel].how}</div>
      </div>
      <div className="mt-3 px-1 text-[12px] leading-relaxed text-dim">
        Per misure confrontabili: stesso momento della giornata (meglio al mattino a digiuno), stesso metro, aderente alla pelle senza stringere, e due letture di cui fare la media.
      </div>
    </Sheet>
  )
}
