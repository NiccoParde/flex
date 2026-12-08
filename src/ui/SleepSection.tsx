/** Sonno nella sezione Corpo: la notte scorsa (barra e + / −, come l'acqua) e l'andamento. */
import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useStore } from '../store'
import { addDays, dayKey, dow, fmtN, fmtShort, sleepGoalOf } from '../lib/calc'
import { tap } from '../lib/native'
import { Chart } from './charts'
import { LiquidBar } from './extras'
import { Btn, Card, Segmented, SectionTitle, Sheet, Stepper } from './kit'

export const SLEEP_COLOR = '#8f7bff'

const avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length

function Today() {
  const date = dayKey()
  const hours = useStore((s) => s.sleep[date] ?? 0)
  const auto = useStore((s) => !!s.sleepAuto[date])
  const setSleep = useStore((s) => s.setSleep)
  const profile = useStore((s) => s.profile)
  const setProfile = useStore((s) => s.setProfile)
  const goal = sleepGoalOf(profile)
  const [editGoal, setEditGoal] = useState(false)

  return (
    <Card>
      <div className="flex items-baseline justify-between">
        <span className="num text-[26px] font-bold">
          {fmtN(hours, 1)}
          <span className="ml-1 text-[14px] font-medium text-mute">/ {fmtN(goal, 1)} h</span>
        </span>
        <span className="num text-[13px] font-medium text-mute">{Math.round(Math.min(100, (hours / goal) * 100))}%</span>
      </div>
      <div className="mt-3">
        <LiquidBar value={hours} max={goal} color={SLEEP_COLOR} />
      </div>
      <div className="mt-3 border-t border-line pt-3">
        <Stepper
          value={hours}
          step={0.5}
          max={24}
          unit="ore"
          onChange={(v) => {
            tap()
            setSleep(date, v)
          }}
        />
      </div>
      {auto && (
        <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[12px] font-semibold" style={{ color: SLEEP_COLOR }}>
          <Sparkles size={13} /> Registrato in automatico
        </div>
      )}
      <button onClick={() => setEditGoal(true)} className="press mt-2 w-full text-center text-[12px] text-dim">
        {profile.sleep ? `100% = le tue ore medie (${fmtN(goal, 1)} h)` : 'Imposta le tue ore medie di sonno'}
      </button>
      <Sheet open={editGoal} onClose={() => setEditGoal(false)} title="Quante ore dormi in media?">
        <Stepper value={goal} step={0.5} min={3} max={12} unit="ore" big onChange={(sleep) => setProfile({ sleep })} />
        <div className="mt-2 text-center text-[12.5px] text-mute">Questo valore è il 100% della barra del sonno.</div>
        <Btn
          className="mt-4 w-full"
          onClick={() => {
            setProfile({ sleep: goal })
            setEditGoal(false)
          }}
        >
          Salva
        </Btn>
      </Sheet>
    </Card>
  )
}

type Range = '7' | '30' | '90'

function Trend() {
  const sleep = useStore((s) => s.sleep)
  const sleepAuto = useStore((s) => s.sleepAuto)
  const goal = useStore((s) => sleepGoalOf(s.profile))
  const [range, setRange] = useState<Range>('7')
  const today = dayKey()
  const days = Array.from({ length: Number(range) }, (_, i) => addDays(today, i - Number(range) + 1))
  const nights = days.filter((k) => sleep[k]).map((k) => ({ k, h: sleep[k] }))
  const hours = nights.map((n) => n.h)
  const autoCount = nights.filter((n) => sleepAuto[n.k]).length

  // su 90 giorni una barra per settimana, con la media delle notti registrate
  const data =
    range === '90'
      ? Array.from({ length: 13 }, (_, i) => {
          // la prima settimana è più corta: 13 × 7 supera di un giorno i 90
          const week = days.slice(Math.max(0, days.length - (13 - i) * 7), days.length - (12 - i) * 7)
          const v = week.flatMap((k) => (sleep[k] ? [sleep[k]] : []))
          const value = v.length ? Math.round(avg(v) * 10) / 10 : 0
          // un'etichetta ogni quattro settimane, per non sovrapporle
          return { label: i % 4 === 0 ? `${Number(week[0].slice(8))}/${Number(week[0].slice(5, 7))}` : '', value, tip: `${fmtN(value, 1)} h di media · dal ${fmtShort(week[0])}` }
        })
      : days.map((k) => ({
          label: range === '7' ? dow(k).slice(0, 1).toUpperCase() : String(Number(k.slice(8))),
          value: sleep[k] ?? 0,
          tip: `${sleep[k] ? `${fmtN(sleep[k], 1)} h` : 'Nessun dato'} · ${fmtShort(k)}${sleepAuto[k] ? ' · automatico' : ''}`,
        }))

  return (
    <Card className="mt-2.5">
      <div className="text-[12px] text-mute">Media sonno</div>
      <div className="num mt-1 mb-3 text-[34px] leading-none font-bold tracking-tight">
        {hours.length ? fmtN(avg(hours), 1) : '–'}
        <span className="ml-1 text-[14px] font-medium text-mute">ore a notte</span>
      </div>
      <Chart id="sleep" data={data} goal={goal} height={150} color={SLEEP_COLOR} fmt={(v) => `${fmtN(v, 1)} h`} kinds={['bar', 'line', 'area']} floatingSwitch={false} />
      <Segmented
        className="mt-3"
        value={range}
        onChange={setRange}
        options={[
          { v: '7', label: '7 giorni' },
          { v: '30', label: '30 giorni' },
          { v: '90', label: '90 giorni' },
        ]}
      />
      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-line pt-3">
        {[
          { l: 'Notti registrate', v: `${hours.length} di ${range}` },
          { l: 'Obiettivo raggiunto', v: hours.length ? `${hours.filter((h) => h >= goal).length} di ${hours.length}` : '–' },
          { l: 'Più lunga', v: hours.length ? `${fmtN(Math.max(...hours), 1)} h` : '–' },
          { l: 'Più breve', v: hours.length ? `${fmtN(Math.min(...hours), 1)} h` : '–' },
        ].map((x) => (
          <div key={x.l}>
            <div className="text-[12px] text-mute">{x.l}</div>
            <div className="num text-[16px] font-semibold">{x.v}</div>
          </div>
        ))}
      </div>
      {autoCount > 0 && (
        <div className="mt-2.5 text-[11.5px] text-dim">
          {autoCount === 1 ? '1 notte registrata in automatico' : `${autoCount} notti registrate in automatico`} da Health Connect.
        </div>
      )}
    </Card>
  )
}

export default function SleepSection() {
  return (
    <div data-anchor="sonno" style={{ scrollMarginTop: 'calc(var(--sat, 0px) + 4px)' }}>
      <SectionTitle>Sonno</SectionTitle>
      <Today />
      <Trend />
    </div>
  )
}
