/** Quanto è recuperato ogni muscolo allenato negli ultimi 7 giorni (stima). */
import { BatteryCharging } from 'lucide-react'
import { useMemo, useState } from 'react'
import { MUSCLE_IT } from '../lib/muscles'
import { recovery } from '../lib/recovery'
import type { Exercise, Workout } from '../lib/types'
import { Card, SectionTitle, Tile } from './kit'

const state = (pct: number) => (pct >= 80 ? { l: 'Recuperato', c: 'var(--color-up)' } : pct >= 45 ? { l: 'In recupero', c: 'var(--color-warn)' } : { l: 'Affaticato', c: 'var(--color-down)' })
const eta = (h: number) => (h === 0 ? 'Pronto' : h < 24 ? `Circa ${h} h` : `Circa ${Math.round(h / 24)} g`)
const SHOWN = 6

export default function RecoveryCard({ workouts, byId }: { workouts: Workout[]; byId: Record<string, Exercise> }) {
  const [all, setAll] = useState(false)
  const rows = useMemo(() => recovery(workouts, byId), [workouts, byId])

  return (
    <>
      <SectionTitle>Recupero stimato</SectionTitle>
      <Card className={rows.length ? '!py-2' : ''}>
        {!rows.length && (
          <div className="flex items-start gap-3">
            <Tile icon={BatteryCharging} color="#2fd27a" size={32} />
            <div className="text-[13px] leading-snug text-mute">Nessuna serie con dettagli muscolari negli ultimi 7 giorni. Le attività importate senza serie non consentono questa stima.</div>
          </div>
        )}
        {(all ? rows : rows.slice(0, SHOWN)).map((r) => {
          const s = state(r.pct)
          return (
            <div key={r.muscle} className="num flex items-center gap-3 py-2">
              <span className="w-[98px] shrink-0 truncate text-[13px] font-medium">{MUSCLE_IT[r.muscle]}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-s3" role="img" aria-label={`${MUSCLE_IT[r.muscle]}: ${r.pct}% · ${s.l}`}>
                <span className="block h-full rounded-full" style={{ width: `${Math.max(4, r.pct)}%`, background: s.c }} />
              </span>
              <span className="w-9 text-right text-[12.5px] font-semibold">{r.pct}%</span>
              <span className="w-[62px] text-right text-[11.5px] text-mute">{eta(r.hours)}</span>
            </div>
          )
        })}
        {rows.length > SHOWN && (
          <button onClick={() => setAll(!all)} className="press w-full py-2 text-[13px] font-semibold text-mute">
            {all ? 'Mostra meno' : `Mostra tutti (${rows.length})`}
          </button>
        )}
        {rows.length > 0 && <div className="border-t border-line py-2 text-[11.5px] leading-snug text-dim">Stima indicativa da serie e frequenza degli ultimi 7 giorni: sonno, alimentazione e intensità reale possono cambiarla.</div>}
      </Card>
    </>
  )
}
