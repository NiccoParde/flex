/** Sonno nella sezione Corpo: la notte scorsa (barra e + / −, come l'acqua) e l'andamento. */
import { Smartphone, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useStore } from '../store'
import { addDays, dayKey, dow, fmtN, fmtShort, sleepGoalOf, fmtFrom } from '../lib/calc'
import { isNative, openAppSettings, openUsageAccess, usageGranted } from '../lib/flex'
import { tap } from '../lib/native'
import { syncPhoneSleep, useSleepStatus } from '../lib/sleepAuto'
import { movingAverage } from '../lib/trends'
import { Chart, KindSwitch, useKind } from './charts'
import { LiquidBar } from './extras'
import { Btn, Card, Segmented, SectionTitle, Sheet, Stepper, Tile } from './kit'

export const SLEEP_COLOR = '#8f7bff'

const avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
const clock = (t: number) => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })

function Today() {
  const date = dayKey()
  const hours = useStore((s) => s.sleep[date] ?? 0)
  const auto = useStore((s) => !!s.sleepAuto[date])
  const est = useStore((s) => s.sleepEst[date])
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
          <Sparkles size={13} /> {est ? `Stimato dal telefono · ${clock(est[0])} – ${clock(est[1])}` : 'Registrato in automatico'}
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

/** accende la stima dal telefono e spiega come dare il permesso */
function PhoneSleep() {
  const on = useStore((s) => s.settings.sleepPhone)
  const setSettings = useStore((s) => s.setSettings)
  const { granted, error } = useSleepStatus()
  const missing = isNative && on && granted === false
  const sub = !isNative
    ? 'Disponibile nell’app Android.'
    : !on
      ? 'Stima la notte da quando il telefono resta inattivo, senza conferme.'
      : missing
        ? 'Manca l’accesso ai dati di utilizzo.'
        : (error ?? 'Attiva. La notte compare al mattino, aprendo Flex, e si può correggere con − e +.')

  const enable = async () => {
    setSettings({ sleepPhone: true })
    if (!(await usageGranted())) await openUsageAccess()
    await syncPhoneSleep()
  }

  return (
    <Card className="mt-2.5">
      <div className="flex items-center gap-3">
        <Tile icon={Smartphone} color={SLEEP_COLOR} size={30} />
        <div className="min-w-0 flex-1">
          <div className="text-[14.5px] font-semibold">Registrazione automatica</div>
          <div className="text-[12px] leading-snug text-mute">{sub}</div>
        </div>
        {isNative && (
          <button
            onClick={() => {
              tap()
              if (!on || missing) void enable()
              else setSettings({ sleepPhone: false })
            }}
            className={`press shrink-0 rounded-full px-3.5 py-2 text-[12.5px] font-semibold ${!on || missing ? 'bg-accent text-on-accent' : 'bg-s3'}`}
          >
            {!on ? 'Attiva' : missing ? 'Consenti' : 'Disattiva'}
          </button>
        )}
      </div>
      {missing && (
        <div className="mt-3 border-t border-line pt-3">
          <div className="text-[12px] leading-relaxed text-mute">
            Nella schermata che si apre si attiva Flex. Se la voce è bloccata: nelle impostazioni di Flex, menu ⋮ → «Consenti impostazioni con limitazioni», poi si riprova.
          </div>
          <Btn variant="dark" className="mt-2 w-full !h-10" onClick={() => void openAppSettings()}>
            Impostazioni di Flex
          </Btn>
        </div>
      )}
    </Card>
  )
}

type Range = '7' | '30' | '90'

const KINDS = ['bar', 'line', 'area'] as const
const h = (v: number) => `${fmtN(v, 1)} h`

function Trend() {
  const sleep = useStore((s) => s.sleep)
  const sleepAuto = useStore((s) => s.sleepAuto)
  const goal = useStore((s) => sleepGoalOf(s.profile))
  const [range, setRange] = useState<Range>('7')
  const [scrub, setScrub] = useState<{ at: number; x: string; y: number } | null>(null)
  const kind = useKind('sleep', [...KINDS], 'bar')
  const today = dayKey()
  const n = Number(range)
  const days = Array.from({ length: n }, (_, i) => addDays(today, i - n + 1))
  const nights = days.filter((k) => sleep[k]).map((k) => ({ k, h: sleep[k] }))
  const hours = nights.map((x) => x.h)
  const autoCount = nights.filter((x) => sleepAuto[x.k]).length
  const before = Array.from({ length: n }, (_, i) => sleep[addDays(today, i - 2 * n + 1)]).filter(Boolean)
  const change = hours.length && before.length ? avg(hours) - avg(before) : null

  // su 90 giorni un punto per settimana, con la media delle notti registrate
  const all =
    range === '90'
      ? Array.from({ length: 13 }, (_, i) => {
          // la prima settimana è più corta: 13 × 7 supera di un giorno i 90
          const week = days.slice(Math.max(0, days.length - (13 - i) * 7), days.length - (12 - i) * 7)
          const v = week.flatMap((k) => (sleep[k] ? [sleep[k]] : []))
          const value = v.length ? Math.round(avg(v) * 10) / 10 : 0
          // un'etichetta ogni quattro settimane, per non sovrapporle
          return {
            date: week[week.length - 1],
            label: i % 4 === 0 ? `${Number(week[0].slice(8))}/${Number(week[0].slice(5, 7))}` : '',
            when: fmtFrom('dal', week[0]),
            value,
            tip: `${h(value)} di media · ${fmtFrom('dal', week[0])}`,
          }
        })
      : days.map((k) => ({
          date: k,
          label: range === '7' ? dow(k).slice(0, 1).toUpperCase() : String(Number(k.slice(8))),
          when: fmtShort(k),
          value: sleep[k] ?? 0,
          tip: `${sleep[k] ? h(sleep[k]) : 'Nessun dato'} · ${fmtShort(k)}${sleepAuto[k] ? ' · automatico' : ''}`,
        }))
  // linea e area uniscono solo le notti registrate, con la data per esteso
  const data = kind === 'bar' ? all : all.filter((p) => p.value > 0).map((p) => ({ ...p, label: fmtShort(p.date) }))

  // medie mobili, come per il peso: mostrano l'andamento oltre le singole notti
  const points = Object.entries(sleep)
    .filter(([, v]) => v)
    .map(([date, value]) => ({ date, value }))
  const dates = data.map((p) => p.date)
  const trend = [
    { label: 'Media 7 giorni', color: '#ff9f0a', values: movingAverage(points, dates, 7) },
    { label: 'Media 14 giorni', color: '#4f8cff', values: movingAverage(points, dates, 14) },
  ]
  const lastOf = (v: number[]) => [...v].reverse().find(Number.isFinite)
  const week = scrub ? trend[0].values[scrub.at] : undefined

  return (
    <Card className="mt-2.5">
      <div className="flex items-center justify-between">
        <div className="text-[12px] text-mute">{scrub ? 'Sonno' : 'Media sonno'}</div>
        <KindSwitch id="sleep" kinds={[...KINDS]} value={kind} />
      </div>
      <div className="num mt-1 text-[34px] leading-none font-bold tracking-tight">
        {scrub ? fmtN(scrub.y, 1) : hours.length ? fmtN(avg(hours), 1) : '–'}
        <span className="ml-1 text-[14px] font-medium text-mute">ore a notte</span>
      </div>
      <div className="num mt-1.5 mb-3 h-4 truncate text-[12.5px] font-medium">
        {scrub ? (
          <span className="text-mute">
            {scrub.x}
            {week != null && Number.isFinite(week) ? ` · media 7 giorni ${h(week)}` : ''}
          </span>
        ) : change != null ? (
          <span className={Math.abs(change) < 0.05 ? 'text-mute' : Math.abs(avg(hours) - goal) <= Math.abs(avg(before) - goal) ? 'text-up' : 'text-down'}>
            {Math.abs(change) < 0.05 ? '•' : change > 0 ? '▲' : '▼'} {h(Math.abs(change))} sui {range} giorni precedenti
          </span>
        ) : null}
      </div>
      <Chart
        id="sleep"
        data={data}
        extra={trend}
        goal={goal}
        height={160}
        color={SLEEP_COLOR}
        fmt={h}
        kinds={[...KINDS]}
        onScrub={(p, i) => setScrub(p && i != null ? { at: i, x: data[i].when, y: p.y } : null)}
        floatingSwitch={false}
      />
      {points.length > 1 && (
        <div className="num mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11.5px] text-mute">
          {trend.map((t) => {
            const v = lastOf(t.values)
            return (
              <span key={t.label} className="flex items-center gap-1.5">
                <span className="h-0.5 w-3.5 rounded-full" style={{ background: t.color }} />
                {t.label}: {v == null ? '–' : h(v)}
              </span>
            )
          })}
        </div>
      )}
      <Segmented
        className="mt-3"
        value={range}
        onChange={(v) => {
          setScrub(null)
          setRange(v)
        }}
        options={[
          { v: '7', label: '7 giorni' },
          { v: '30', label: '30 giorni' },
          { v: '90', label: '90 giorni' },
        ]}
      />
      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-line pt-3">
        {[
          { l: 'Notti registrate', v: `${hours.length} di ${range}` },
          { l: 'Obiettivo raggiunto', v: hours.length ? `${hours.filter((x) => x >= goal).length} di ${hours.length}` : '–' },
          { l: 'Più lunga', v: hours.length ? h(Math.max(...hours)) : '–' },
          { l: 'Più breve', v: hours.length ? h(Math.min(...hours)) : '–' },
        ].map((x) => (
          <div key={x.l}>
            <div className="text-[12px] text-mute">{x.l}</div>
            <div className="num text-[16px] font-semibold">{x.v}</div>
          </div>
        ))}
      </div>
      {autoCount > 0 && (
        <div className="mt-2.5 text-[11.5px] text-dim">
          {autoCount === 1 ? '1 notte registrata in automatico' : `${autoCount} notti registrate in automatico`}.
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
      <PhoneSleep />
      <Trend />
    </div>
  )
}
