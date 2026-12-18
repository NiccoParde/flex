import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useStore } from '../store'
import { addDays, dayKey, fmtShort, sleepGoalOf } from '../lib/calc'
import { recoveryIndex, sleepMinutes } from '../lib/vitals'
import { Card, SectionTitle, Segmented } from './kit'
import { Chart } from './charts'

const stages = [
  ['light', 'Leggero', '#4f8cff'], ['deep', 'Profondo', '#8f7bff'],
  ['rem', 'REM', '#2bc1cd'], ['asleep', 'Senza fase', 'var(--color-dim)'],
] as const

export default function VitalsCard() {
  const days = useStore(s => s.vitals)
  const connected = useStore(s => s.settings.health)
  const goal = useStore(s => sleepGoalOf(s.profile))
  const [offset, setOffset] = useState(0)
  const [key, setKey] = useState<'rest' | 'hrv' | 'avg'>('rest')
  if (!connected) return null
  const today = dayKey()
  const date = addDays(today, -offset)
  const row = days[date]
  const sleep = row?.stages
  const index = recoveryIndex(days, date, goal)
  const unit = key === 'hrv' ? 'ms' : 'bpm'
  const trend = Object.keys(days).sort().filter(d => d <= date && days[d][key]).map(d => ({
    value: days[d][key]!, label: fmtShort(d), tip: `${fmtShort(d)} · ${days[d][key]} ${unit}`,
  }))
  return <>
    <SectionTitle>Cuore e recupero</SectionTitle>
    <Card>
      <div className="flex items-center justify-between">
        <button className="press grid size-11 place-items-center disabled:opacity-30" aria-label="Giorno precedente" disabled={offset >= 29} onClick={() => setOffset(offset + 1)}><ChevronLeft size={20} /></button>
        <span className="text-sm font-semibold">{offset ? fmtShort(date) : 'Oggi'} · Salute</span>
        <button className="press grid size-11 place-items-center disabled:opacity-30" aria-label="Giorno successivo" disabled={!offset} onClick={() => setOffset(offset - 1)}><ChevronRight size={20} /></button>
      </div>
      <div className="num grid grid-cols-2 gap-2">
        {[
          ['Media', row?.avg ? row.avg + ' bpm' : '–'],
          ['Min / max', row?.min && row.max ? `${row.min} / ${row.max} bpm` : '–'],
          ['A riposo', row?.rest ? row.rest + ' bpm' : '–'],
          ['HRV · SDNN', row?.hrv ? row.hrv + ' ms' : '–'],
        ].map(([label, value]) => <div key={label} className="rounded-2xl bg-s3 p-3">
          <div className="text-xs text-mute">{label}</div><div className="mt-1 font-semibold">{value}</div>
        </div>)}
      </div>
      {sleep && <div className="mt-4">
        <div className="text-sm font-semibold">Sonno registrato · {Math.round(sleepMinutes(sleep))} min</div>
        <div className="my-2 flex h-2 overflow-hidden rounded-full">
          {stages.map(([k, , color]) => <div key={k} style={{ flex: sleep[k], background: color }} />)}
        </div>
        <div className="grid grid-cols-2 gap-1 text-xs">{stages.map(([k, label, color]) => sleep[k] > 0 &&
          <span key={k} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: color }} />{label} · {Math.round(sleep[k])} min</span>)}</div>
      </div>}
      <div className="my-4 border-y border-line py-3">
        <div className="flex justify-between font-semibold">Recupero stimato<span className="num">{index ? index.score + ' / 100' : '–'}</span></div>
        {!index && <p className="mt-1 text-xs text-mute">Servono almeno 2 ore di sonno registrate e un dato di HRV o frequenza a riposo del giorno con almeno 7 giorni precedenti di confronto.</p>}
        <details className="mt-2 text-xs leading-relaxed text-mute">
          <summary>Come viene calcolato</summary>
          <p>Metà del punteggio dipende dal sonno registrato rispetto al tuo obiettivo. L’altra metà confronta la frequenza a riposo e l’HRV disponibili con i 28 giorni precedenti. Una frequenza più bassa e un’HRV più alta rispetto al tuo storico aumentano il punteggio.</p>
          <p className="mt-1">È un indice sperimentale di Flex. Non è validato per decisioni mediche o per stabilire se puoi allenarti. I dati di oggi possono essere incompleti.</p>
        </details>
      </div>
      <Segmented value={key} onChange={setKey} options={[{ v: 'rest', label: 'Riposo' }, { v: 'avg', label: 'Media' }, { v: 'hrv', label: 'HRV' }]} />
      {trend.length > 1 ? <>
        <div className="mt-3 text-xs text-mute">Giorni con dati · {unit} · {trend[0].label} – {trend.at(-1)?.label}</div>
        <Chart id={'heart-' + key} data={trend} height={118} />
      </> : <p className="mt-3 text-xs text-mute">Il grafico appare da due giorni con dati.</p>}
      <p className="mt-2 text-xs text-mute">Il trattino indica un dato assente. Controlla i permessi di Salute e usa “Importa da Salute” nelle impostazioni di Flex. Ogni dispositivo può condividere dati diversi.</p>
    </Card>
  </>
}
