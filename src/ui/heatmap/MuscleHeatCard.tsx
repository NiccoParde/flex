import { useMemo, useState } from 'react'
import { fmtN } from '../../lib/calc'
import { HEAT_GRADIENT, muscleHeatmap, SETS_FOR_MAX, type HeatPeriod } from '../../lib/heatmap'
import { MUSCLE_IT, MUSCLES, type MuscleId } from '../../lib/muscles'
import { tap } from '../../lib/native'
import type { Exercise, Workout } from '../../lib/types'
import { Card, cx, Segmented, SectionTitle } from '../kit'
import MuscleMap from './MuscleMap'

type P = '7' | '30' | '90'

/** Sezione "Muscoli": heatmap SVG fronte/retro, periodo 7/30/90 giorni (il JSON si esporta da Impostazioni) */
export default function MuscleHeatCard({ workouts, byId }: { workouts: Workout[]; byId: Record<string, Exercise | undefined> }) {
  const [period, setPeriod] = useState<P>('30')
  const [sel, setSel] = useState<MuscleId | null>(null)

  const data = useMemo(() => muscleHeatmap(workouts, byId, Number(period) as HeatPeriod), [workouts, byId, period])
  const ranked = useMemo(
    () => MUSCLES.filter((m) => data.muscles[m].sets > 0).sort((a, b) => data.muscles[b].sets - data.muscles[a].sets),
    [data],
  )
  const idle = MUSCLES.filter((m) => data.muscles[m].sets === 0)
  const wk = (m: MuscleId) => data.muscles[m].sets / data.weeks
  const cur = sel ? data.muscles[sel] : null

  const pick = (m: MuscleId) => {
    tap()
    setSel((x) => (x === m ? null : m))
  }

  return (
    <>
      <SectionTitle>Muscoli</SectionTitle>
      <Card>
        {/* intestazione: muscolo selezionato o riepilogo */}
        <div className="flex h-11 items-end justify-between">
          {sel && cur ? (
            <div>
              <div className="text-[13px] text-mute">{MUSCLE_IT[sel]}</div>
              <div className="num text-[22px] leading-tight font-bold">
                {fmtN(cur.sets, 1)}
                <span className="ml-1 text-[13px] font-medium text-mute">serie · {fmtN(wk(sel), 1)}/sett.</span>
              </div>
            </div>
          ) : (
            <div>
              <div className="text-[13px] text-mute">Muscoli allenati</div>
              <div className="num text-[22px] leading-tight font-bold">
                {ranked.length}
                <span className="ml-1 text-[13px] font-medium text-mute">su {MUSCLES.length}</span>
              </div>
            </div>
          )}
          {cur && (
            <span
              className="num rounded-full px-2.5 py-1 text-[12px] font-semibold"
              style={cur.intensity > 0 ? { background: cur.fill, color: cur.intensity < 0.4 ? '#111' : '#fff' } : { background: 'var(--color-s3)', color: 'var(--color-mute)' }}
            >
              {Math.round(cur.intensity * 100)}%
            </span>
          )}
        </div>

        <div className="mt-2">
          <MuscleMap data={data} selected={sel} onSelect={pick} />
        </div>

        {/* legenda: serie medie a settimana */}
        <div className="mt-3">
          <div className="flex items-center gap-1">
            <span className="h-1.5 w-3 rounded-full bg-heat-empty" />
            <span className="h-1.5 flex-1 rounded-full" style={{ background: HEAT_GRADIENT }} />
          </div>
          <div className="num mt-1 flex justify-between text-[10.5px] text-dim">
            <span>0</span>
            <span>{SETS_FOR_MAX / 2}</span>
            <span>{SETS_FOR_MAX}+ serie/sett.</span>
          </div>
        </div>

        {ranked.length > 0 && (
          <div className="mt-4 flex flex-col gap-1">
            {ranked.slice(0, 6).map((m) => (
              <button
                key={m}
                onClick={() => pick(m)}
                className={cx('press flex items-center gap-3 rounded-xl px-1.5 py-1.5 text-left', sel === m && 'bg-s3')}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: data.muscles[m].fill }} />
                <span className="flex-1 truncate text-[13.5px]">{MUSCLE_IT[m]}</span>
                <span className="num text-[12.5px] text-mute">{fmtN(wk(m), 1)}/sett.</span>
              </button>
            ))}
          </div>
        )}
        {idle.length > 0 && (
          <div className="mt-2 px-1.5 text-[12px] leading-snug text-dim">
            Fermi: {idle.map((m) => MUSCLE_IT[m].toLowerCase()).join(', ')}
          </div>
        )}

        <Segmented
          className="mt-4"
          value={period}
          onChange={(v) => setPeriod(v)}
          options={[
            { v: '7', label: '7 giorni' },
            { v: '30', label: '30 giorni' },
            { v: '90', label: '90 giorni' },
          ]}
        />
      </Card>
    </>
  )
}
