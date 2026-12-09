import { ChevronRight, Flame, Footprints, HeartPulse, MapPin, Smartphone, Target, Trophy } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNav } from '../nav'
import { currentWeight, useStore } from '../store'
import { addDays, dayKey, dow, fmtN, fmtShort } from '../lib/calc'
import { isNative, openAppSettings } from '../lib/flex'
import { openHealthSettings } from '../lib/health'
import { connectHealthSteps, enableSteps, stepsKcal, stepsKm, stepsOn, syncSteps, useStepsStatus } from '../lib/steps'
import { tap } from '../lib/native'
import { Chart } from '../ui/charts'
import { Btn, Card, Header, NumField, Ring, Segmented, SectionTitle, Stepper, Tile } from '../ui/kit'
import MedalsScreen, { MedalBadge, useMedals } from './Medals'

const GREEN = '#2fd27a'

/** aggiorna il conteggio quando la schermata è aperta */
function useLiveSteps() {
  useEffect(() => {
    void syncSteps()
    const t = setInterval(() => void syncSteps(), 20000)
    return () => clearInterval(t)
  }, [])
}

/** invito ad attivare il conteggio (o spiegazione del perché non c'è) */
function StepsPermission() {
  const status = useStepsStatus((s) => s.status)
  if (!isNative) return <div className="mt-2 text-[12px] text-dim">Il conteggio automatico funziona nell’app sul telefono.</div>
  if (!status || stepsOn(status)) return null
  if (!status.available) return <div className="mt-2 text-[12.5px] text-warn">Per il conteggio dei passi è necessario aggiornare Google Play services.</div>
  return (
    // il tocco sul pulsante non deve aprire anche il riquadro che lo contiene
    <div onClick={(e) => e.stopPropagation()}>
      <Btn
        className="mt-3 w-full !h-10"
        onClick={async () => {
          tap()
          const r = await enableSteps()
          // se Android non mostra più la richiesta, si concede dalle impostazioni dell'app
          if (r.permission !== 'granted') await openAppSettings()
        }}
      >
        Attiva il conteggio passi
      </Btn>
    </div>
  )
}

/** da dove arrivano i passi e, se non arrivano, perché */
function StepsSources() {
  const { status, error, hc } = useStepsStatus()
  const [msg, setMsg] = useState('')
  const phone = !isNative
    ? 'Disponibile nell’app Android.'
    : !status
      ? 'Controllo in corso.'
      : !status.available
        ? 'Non disponibile: aggiornare Google Play services.'
        : status.permission !== 'granted'
          ? 'Da attivare con il permesso «Attività fisica».'
          : error
            ? error
            : 'Attivo. Conta da quando è stato attivato, con il telefono addosso.'
  const health = !isNative
    ? 'Disponibile nell’app Android.'
    : hc === 'ok'
      ? 'Collegato. Legge i passi di orologi e altre app.'
      : hc === 'denied'
        ? 'Permesso «Passi» non concesso.'
        : hc === 'error'
          ? 'Lettura non riuscita.'
          : 'Non collegato. Serve per i passi di orologi e altre app.'
  const action = !isNative || hc === 'ok' ? null : hc === 'error' ? 'Apri' : 'Collega'
  const rows = [
    { icon: Smartphone, color: '#4f8cff', label: 'Contapassi del telefono', sub: phone, action: null as string | null },
    { icon: HeartPulse, color: '#ff5a5f', label: 'Health Connect', sub: health, action },
  ]
  return (
    <>
      <SectionTitle>Origine dei passi</SectionTitle>
      <Card className="!py-1.5">
        {rows.map((r, i) => (
          <div key={r.label} className={`flex items-center gap-3 py-3 ${i ? 'border-t border-line' : ''}`}>
            <Tile icon={r.icon} color={r.color} size={30} />
            <div className="min-w-0 flex-1">
              <div className="text-[14.5px] font-semibold">{r.label}</div>
              <div className="text-[12px] leading-snug text-mute">{r.sub}</div>
            </div>
            {r.action && (
              <button
                onClick={async () => {
                  tap()
                  setMsg('')
                  if (hc === 'error') return void openHealthSettings()
                  const res = await connectHealthSteps()
                  if (!res.ok) setMsg(res.msg)
                }}
                className="press shrink-0 rounded-full bg-s3 px-3.5 py-2 text-[12.5px] font-semibold"
              >
                {r.action}
              </button>
            )}
          </div>
        ))}
      </Card>
      {msg && <div className="mt-2 px-1 text-[12px] text-warn">{msg}</div>}
    </>
  )
}

/** Riquadro nella schermata Allenamento */
export function StepsCard() {
  const nav = useNav()
  const steps = useStore((s) => s.steps)
  const goal = useStore((s) => s.settings.stepGoal)
  useLiveSteps()
  const today = dayKey()
  const now = steps[today] ?? 0
  const week = Array.from({ length: 7 }, (_, i) => {
    const k = addDays(today, i - 6)
    return { k, v: steps[k] ?? 0 }
  })
  const max = Math.max(goal, ...week.map((d) => d.v))
  return (
    <Card className="mt-3" onClick={() => nav.push(<StepsScreen />)}>
      <div className="flex items-center gap-4">
        <Ring value={now} max={goal} size={62} stroke={6} color={GREEN}>
          <Footprints size={22} color={GREEN} />
        </Ring>
        <div className="min-w-0 flex-1">
          <div className="num text-[28px] leading-none font-bold tracking-tight">{fmtN(now)}</div>
          <div className="num mt-1 text-[12.5px] text-mute">Passi oggi · obiettivo {fmtN(goal)}</div>
        </div>
        <div className="flex h-11 items-end gap-[3px]" aria-hidden>
          {week.map((d) => (
            <span key={d.k} className="w-1.5 rounded-full" style={{ height: `${Math.max(8, (d.v / max) * 100)}%`, background: d.v >= goal ? GREEN : 'var(--color-s3)' }} />
          ))}
        </div>
        <ChevronRight size={18} className="text-dim" />
      </div>
      <StepsPermission />
    </Card>
  )
}

export default function StepsScreen() {
  const nav = useNav()
  const steps = useStore((s) => s.steps)
  const setSteps = useStore((s) => s.setSteps)
  const setSettings = useStore((s) => s.setSettings)
  const goal = useStore((s) => s.settings.stepGoal)
  const height = useStore((s) => s.profile.height)
  const weight = useStore((s) => currentWeight(s.body, s.profile))
  const medals = useMedals()
  const [range, setRange] = useState<'7' | '30' | '90'>('7')
  useLiveSteps()

  const today = dayKey()
  const now = steps[today] ?? 0
  const data = useMemo(() => {
    const n = Number(range)
    return Array.from({ length: n }, (_, i) => {
      const k = addDays(today, i - n + 1)
      const v = steps[k] ?? 0
      return { label: n === 7 ? dow(k).slice(0, 1).toUpperCase() : String(Number(k.slice(8))), value: v, tip: `${fmtN(v)} passi · ${fmtShort(k)}` }
    })
  }, [steps, range, today])
  const counted = data.filter((d) => d.value > 0)
  const total = data.reduce((a, d) => a + d.value, 0)
  const avg = counted.length ? total / counted.length : 0
  const best = Math.max(0, ...data.map((d) => d.value))
  const hits = data.filter((d) => d.value >= goal).length

  // il livello da raggiungere di ogni obiettivo passi
  const next = ['stepday', 'steptot', 'stepgoal', 'steprun']
    .map((s) => medals.find((m) => m.series === s && !m.unlocked) ?? [...medals].reverse().find((m) => m.series === s))
    .filter((m): m is NonNullable<typeof m> => !!m)
  const got = medals.filter((m) => m.group === 'Passi' && m.unlocked).length

  return (
    <div className="min-h-full pb-12">
      <Header title="Passi" />
      <div className="px-5">
        <div className="mt-3 flex flex-col items-center">
          <Ring value={now} max={goal} size={196} stroke={16} color={GREEN}>
            <div className="text-center">
              <div className="num text-[40px] leading-none font-bold tracking-tight">{fmtN(now)}</div>
              <div className="num mt-1.5 text-[12.5px] text-mute">di {fmtN(goal)}</div>
            </div>
          </Ring>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { i: MapPin, c: '#4f8cff', v: `${fmtN(stepsKm(now, height), 2)} km`, l: 'Distanza' },
            { i: Flame, c: '#ff6b5a', v: `${fmtN(stepsKcal(now, height, weight))} kcal`, l: 'Bruciate' },
            { i: Target, c: GREEN, v: `${Math.round((now / goal) * 100)}%`, l: 'Obiettivo' },
          ].map((x) => (
            <Card key={x.l} className="!p-3.5">
              <Tile icon={x.i} color={x.c} size={24} />
              <div className="num mt-2 text-[17px] font-semibold">{x.v}</div>
              <div className="text-[11.5px] text-mute">{x.l}</div>
            </Card>
          ))}
        </div>
        <div className="mt-1.5 px-1 text-[11.5px] text-dim">Distanza e calorie sono stime da altezza e peso.</div>
        <StepsPermission />

        <SectionTitle>Andamento</SectionTitle>
        <Card>
          <div className="num text-[28px] font-bold tracking-tight">
            {fmtN(Math.round(avg))}
            <span className="ml-1 text-[13px] font-medium text-mute">passi / giorno</span>
          </div>
          <div className="mb-3 text-[12px] text-mute">Media dei giorni con passi</div>
          <Chart id={`steps-${range}`} data={data} goal={goal} highlight={data.length - 1} height={160} />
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
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3 text-center">
            {[
              { l: 'Totale', v: fmtN(total) },
              { l: 'Giorno migliore', v: fmtN(best) },
              { l: 'A obiettivo', v: `${hits} di ${data.length}` },
            ].map((x) => (
              <div key={x.l}>
                <div className="num text-[16px] font-semibold">{x.v}</div>
                <div className="text-[11.5px] text-mute">{x.l}</div>
              </div>
            ))}
          </div>
        </Card>

        <SectionTitle action={`${got} raggiunti`} onAction={() => nav.push(<MedalsScreen />)}>
          Obiettivi passi
        </SectionTitle>
        <Card onClick={() => nav.push(<MedalsScreen />)}>
          <div className="grid grid-cols-4 gap-2">
            {next.map((m) => (
              <div key={m.id} className="flex flex-col items-center gap-1.5 text-center">
                <MedalBadge m={m} size={56} />
                <span className="line-clamp-2 text-[10.5px] leading-tight text-mute">{m.title}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-center gap-1.5 border-t border-line pt-3 text-[13px] font-semibold">
            <Trophy size={14} /> Tutti gli obiettivi
          </div>
        </Card>

        <StepsSources />

        <SectionTitle>Obiettivo giornaliero</SectionTitle>
        <Card>
          <Stepper value={goal} step={500} min={1000} max={50000} int unit="passi" onChange={(stepGoal) => setSettings({ stepGoal })} />
        </Card>

        <SectionTitle>Correggi oggi</SectionTitle>
        <NumField optional int value={steps[today] ?? null} onChange={(v) => setSteps(today, v)} suffix="passi" placeholder="0" />
        <div className="mt-2 px-1 text-[11.5px] leading-relaxed text-dim">
          Il telefono conserva gli ultimi 10 giorni: Flex li salva a ogni apertura. Se arrivano da due origini, si tiene il valore più alto del giorno.
        </div>
      </div>
    </div>
  )
}
