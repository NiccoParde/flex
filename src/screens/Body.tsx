import { useShallow } from 'zustand/react/shallow'
import { Activity, ArrowLeftRight, Bone, ChevronRight, Droplets, Flame, Images, Info, Layers, Percent, Plus, Rotate3d, Ruler, Scale, SquareActivity, TrendingUp, TriangleAlert, Weight, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { currentWeight, useStore } from '../store'
import { takeJump } from '../lib/jump'
import SleepSection from '../ui/SleepSection'
import { useSections } from '../ui/layout'
import { addDays, bmi, dayKey, ffmi, fmtDay, fmtN, fmtShort, latestMeasure, navyBF, r1 } from '../lib/calc'
import { useExDB } from '../lib/exercises'
import { HEAT_GRADIENT, muscleHeatmap, type HeatPeriod } from '../lib/heatmap'
import { MUSCLE_IT, MUSCLES, type MuscleId } from '../lib/muscles'
import { MEASURES, type BodyComp, type MeasureKey } from '../lib/types'
import { Chart, KindSwitch, useKind } from '../ui/charts'
import { BigTitle, Btn, Card, cx, NumField, Segmented, SectionTitle, Sheet, Tile } from '../ui/kit'
import { COMP_FIELDS, M_LABEL, MeasureFields, toMeasures, type MeasureDraft, type SideDraft } from '../ui/BodyFields'
import { AddPhoto, Media, PhotoStrip } from '../ui/Photos'
import { confirmDelete } from '../ui/confirm'
import { exName } from '../lib/exercises'
import { adaptiveTdee, movingAverage, symmetry, TDEE_MIN_DAYS, weightAlert } from '../lib/trends'
import { deleteMedia } from '../lib/media'
import { useNav } from '../nav'
import BodyDetail from './BodyDetail'
import BeforeAfter from './BeforeAfter'
import { defaultMeasures, type Measures } from '../body3d/measures'
import { success, tap } from '../lib/native'
import type { Pt } from '../ui/charts'

const Body3D = lazy(() => import('../body3d/Body3D'))

/** per la definizione: quali misure è "bene" che scendano */
const DOWN_GOOD: MeasureKey[] = ['vita', 'fianchi']
const PAGE = 10

function DayPills({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  return (
    <div className="flex gap-2">
      {[0, -1, -2].map((d) => {
        const k = addDays(dayKey(), d)
        return (
          <button key={d} onClick={() => setDate(k)} className={cx('flex-1 rounded-full py-2 text-[13px] font-semibold', date === k ? 'bg-accent text-on-accent' : 'bg-s2')}>
            {fmtDay(k)}
          </button>
        )
      })}
    </div>
  )
}

/** Peso, circonferenze o entrambi. Collo, vita e fianchi aggiornano la massa grassa stimata (metodo US Navy) */
export function WeightSheet({ open, onClose, measures = false }: { open: boolean; onClose: () => void; measures?: boolean }) {
  const body = useStore((s) => s.body)
  const addBody = useStore((s) => s.addBody)
  const profile = useStore((s) => s.profile)
  const [w, setW] = useState<number | null>(null)
  const [m, setM] = useState<MeasureDraft>({})
  const [sides, setSides] = useState<SideDraft>({})
  const [photos, setPhotos] = useState<string[]>([])
  const [date, setDate] = useState(dayKey())
  const [more, setMore] = useState(false)
  const showAll = measures || more
  const ghost = [...body].reverse().find((x) => x.photos?.length)?.photos?.[0]

  const taken = toMeasures(m, sides)
  const mm = taken.m
  const forBF = mm.collo != null || mm.vita != null || mm.fianchi != null
  const est = forBF
    ? navyBF(profile.sex, profile.height, mm.collo ?? latestMeasure(body, 'collo'), mm.vita ?? latestMeasure(body, 'vita'), mm.fianchi ?? latestMeasure(body, 'fianchi'))
    : undefined
  const estOk = est != null && est > 3 && est < 60
  const empty = w == null && !Object.keys(mm).length && !photos.length

  const close = () => {
    // le foto aggiunte e non salvate non restano sul dispositivo
    if (photos.length) void deleteMedia(photos)
    setPhotos([])
    setMore(false)
    onClose()
  }
  return (
    <Sheet open={open} onClose={close} title={measures ? 'Nuova misurazione' : 'Peso e misure'} full={showAll}>
      <DayPills date={date} setDate={setDate} />
      <div className="mt-4">
        <div className="mb-1.5 px-1 text-[12px] text-mute">Peso</div>
        <NumField autoFocus={!measures} optional value={w} onChange={setW} suffix="kg" placeholder={String(currentWeight(body, profile))} className="!h-16 [&_input]:!text-[28px]" />
      </div>
      {!showAll ? (
        <button onClick={() => setMore(true)} className="press mt-3 flex w-full items-center gap-3 rounded-2xl bg-s2 px-4 py-3.5 text-left">
          <Ruler size={18} className="text-mute" />
          <span className="flex-1 text-[14.5px] font-semibold">Circonferenze e misure</span>
          <Plus size={17} className="text-mute" />
        </button>
      ) : (
        <>
          <div className="mt-5">
            <MeasureFields m={m} sides={sides} onM={setM} onSides={setSides} hint={(k) => latestMeasure(body, k)} />
          </div>
          <div className="mt-3 rounded-2xl bg-s2 px-4 py-3 text-[12.5px] leading-snug text-mute">
            {estOk ? (
              <>
                Massa grassa stimata: <b className="num font-semibold text-white">{fmtN(est, 1)}%</b>. Aggiorna massa magra e obiettivi.
              </>
            ) : (
              <>Collo e vita{profile.sex === 'f' ? ' e fianchi' : ''} stimano la massa grassa, e con lei massa magra, calorie e macro.</>
            )}
          </div>
        </>
      )}
      <div className="mt-4 mb-2 px-1 text-[12px] text-mute">Foto (facoltative)</div>
      <PhotoStrip
        ids={photos}
        onRemove={(p) =>
          confirmDelete({
            title: 'Eliminare la foto?',
            onOk: () => {
              void deleteMedia([p])
              setPhotos((x) => x.filter((y) => y !== p))
            },
          })
        }
      />
      {photos.length < 6 && (
        <div className={photos.length ? 'mt-2' : ''}>
          <AddPhoto ghost={ghost} onAdd={(p) => setPhotos((x) => [...x, p])} />
        </div>
      )}
      <Btn
        className="mt-4 w-full"
        disabled={empty}
        onClick={() => {
          addBody({ date, weight: w ?? undefined, bf: estOk ? r1(est) : undefined, photos: photos.length ? photos : undefined, ...taken })
          success()
          setW(null)
          setM({})
          setSides({})
          // salvate: la chiusura non deve cancellarle
          setPhotos([])
          setMore(false)
          onClose()
        }}
      >
        Salva
      </Btn>
    </Sheet>
  )
}

/** Jackson-Pollock a 3 pliche + Siri: densità corporea → % di grasso */
function jp3(sex: 'm' | 'f', age: number, a: number, b: number, c: number) {
  const S = a + b + c
  const d = sex === 'm' ? 1.10938 - 0.0008267 * S + 0.0000016 * S * S - 0.0002574 * age : 1.0994921 - 0.0009929 * S + 0.0000023 * S * S - 0.0001392 * age
  return 495 / d - 450
}

function CompInfo({ open, onClose, onUse }: { open: boolean; onClose: () => void; onUse: (bf: number) => void }) {
  const profile = useStore((s) => s.profile)
  const [s1, setS1] = useState<number | null>(null)
  const [s2, setS2] = useState<number | null>(null)
  const [s3, setS3] = useState<number | null>(null)
  const names = profile.sex === 'm' ? ['Petto', 'Addome', 'Coscia'] : ['Tricipite', 'Sovrailiaca', 'Coscia']
  const age = new Date().getFullYear() - profile.birthYear
  const est = s1 && s2 && s3 ? jp3(profile.sex, age, s1, s2, s3) : null
  const Step = ({ t, children }: { t: string; children: string }) => (
    <div className="rounded-2xl bg-s2 p-3.5">
      <div className="text-[14px] font-semibold">{t}</div>
      <div className="mt-1 text-[13px] leading-snug text-mute">{children}</div>
    </div>
  )
  return (
    <Sheet open={open} onClose={onClose} title="Come misurarla" full>
      <div className="space-y-2">
        <Step t="Bilancia impedenziometrica">Al mattino, a digiuno, dopo il bagno, piedi nudi e asciutti. Sempre alla stessa ora: conta il trend, non il singolo valore (±3–5%).</Step>
        <Step t="Plicometro">Sollevare la plica sul lato destro, misurare due volte e fare la media in millimetri. Inserire le tre pliche qui sotto.</Step>
        <Step t="Circonferenze">Collo, vita (ombelico) e fianchi: salvandole, la stima Navy è automatica.</Step>
        <Step t="DEXA / referto">È il metodo più preciso: riportare i valori del referto. Muscolo, acqua, ossa, grasso viscerale e metabolismo sono disponibili anche nell’app della bilancia.</Step>
      </div>
      <div className="mt-5 mb-2 px-1 text-[12px] text-mute">Calcolatore plicometro (mm)</div>
      <div className="grid grid-cols-3 gap-2">
        {[
          [names[0], s1, setS1],
          [names[1], s2, setS2],
          [names[2], s3, setS3],
        ].map(([n, v, set]) => (
          <div key={n as string}>
            <div className="mb-1 truncate px-1 text-[12px] text-mute">{n as string}</div>
            <NumField optional min={1} max={80} value={v as number | null} onChange={set as (v: number | null) => void} suffix="mm" className="!px-3" />
          </div>
        ))}
      </div>
      {est != null && est > 2 && est < 60 && (
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-s2 p-3.5">
          <div>
            <div className="num text-[22px] font-bold">{fmtN(est, 1)}%</div>
            <div className="text-[12px] text-mute">Massa grassa stimata</div>
          </div>
          <Btn
            className="!h-10 !px-5"
            onClick={() => {
              onUse(r1(est))
              onClose()
            }}
          >
            Usa
          </Btn>
        </div>
      )}
    </Sheet>
  )
}

function CompSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const body = useStore((s) => s.body)
  const addBody = useStore((s) => s.addBody)
  const [date, setDate] = useState(dayKey())
  const [v, setV] = useState<Record<string, number | null>>({})
  const [info, setInfo] = useState(false)
  const last = (k: string) => {
    for (let i = body.length - 1; i >= 0; i--) {
      const x = k === 'bf' ? body[i].bf : body[i].comp?.[k as keyof BodyComp]
      if (x != null) return x
    }
    return undefined
  }
  const any = Object.values(v).some((x) => x != null)
  return (
    <Sheet open={open} onClose={onClose} title="Composizione corporea" full>
      <div className="mb-3 flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <DayPills date={date} setDate={setDate} />
        </div>
        <button onClick={() => setInfo(true)} aria-label="Come misurarla" className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-s3 text-mute">
          <Info size={18} />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {COMP_FIELDS.map((f) => (
          <div key={f.k}>
            <div className="mb-1 px-1 text-[12px] text-mute">{f.label}</div>
            <NumField
              optional
              min={f.min}
              max={f.max}
              int={f.k === 'visceral' || f.k === 'bmr'}
              value={v[f.k] ?? null}
              onChange={(x) => setV((o) => ({ ...o, [f.k]: x }))}
              suffix={f.suffix}
              placeholder={String(last(f.k) ?? '–')}
            />
          </div>
        ))}
      </div>
      <Btn
        className="mt-5 w-full"
        disabled={!any}
        onClick={() => {
          const comp: BodyComp = {}
          for (const f of COMP_FIELDS) if (f.k !== 'bf' && v[f.k] != null) comp[f.k as keyof BodyComp] = v[f.k]!
          addBody({ date, bf: v.bf ?? undefined, comp: Object.keys(comp).length ? comp : undefined, m: {} })
          success()
          setV({})
          onClose()
        }}
      >
        Salva
      </Btn>
      <CompInfo open={info} onClose={() => setInfo(false)} onUse={(bf) => setV((o) => ({ ...o, bf }))} />
    </Sheet>
  )
}

const status = (v: number, ranges: [number, string, string][]) => {
  for (const [max, label, color] of ranges) if (v < max) return { label, color }
  const l = ranges[ranges.length - 1]
  return { label: l[1], color: l[2] }
}

/** sagome per le viste del modello: frontale, laterale, posteriore */
function Figure({ v }: { v: 'front' | 'side' | 'back' }) {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {v === 'side' ? (
        <>
          <circle cx="11" cy="4.6" r="2.8" />
          <path d="M13.8 4.2l1.4 1.2-1.4.4" />
          <path d="M11 8.6c-2.2 1.4-2.4 4.4-1.4 6.9l-.4 6M11 8.6c2.6 1.8 3 4.8 1.4 6.9l1.4 6" />
        </>
      ) : (
        <>
          <circle cx="12" cy="4.6" r="2.8" fill={v === 'back' ? 'currentColor' : 'none'} />
          <path d="M5.5 13c.6-3 2.8-4.4 6.5-4.4s5.9 1.4 6.5 4.4M9 11.5l.6 10M15 11.5l-.6 10M9.4 15.5h5.2" />
          {v === 'front' ? <path d="M11 4.4h.01M13 4.4h.01" /> : <path d="M12 9v6" />}
        </>
      )}
    </svg>
  )
}

export default function Body() {
  const { body, profile, workouts, log, dismissed, dismiss, setTdee } = useStore(useShallow((x) => ({ body: x.body, profile: x.profile, workouts: x.workouts, log: x.log, dismissed: x.dismissed, dismiss: x.dismiss, setTdee: x.setTdee })))
  const nav = useNav()
  const spin = useStore((s) => s.settings.bodySpin)
  const setSettings = useStore((s) => s.setSettings)
  const active = useStore((s) => !!s.active)
  const [view, setView] = useState<{ side: 'front' | 'side' | 'back'; n: number }>()
  const [scrubAt, setScrubAt] = useState<number | null>(null)
  const kind = useKind('body', ['area', 'line'], 'area')
  // arrivando dalla Home si scorre al punto richiesto (es. il sonno)
  useEffect(() => {
    const t = setTimeout(() => {
      const anchor = takeJump()
      if (anchor) document.querySelector(`[data-anchor="${anchor}"]`)?.scrollIntoView({ block: 'start' })
    }, 120)
    return () => clearTimeout(t)
  }, [])
  const byId = useExDB((s) => s.byId)
  const [mOpen, setMOpen] = useState(false)
  const [wOpen, setWOpen] = useState(false)
  const [cOpen, setCOpen] = useState(false)
  const [focus, setFocus] = useState<MeasureKey | null>(null)
  const [sel, setSel] = useState<MuscleId | null>(null)
  const [mode, setMode] = useState<'anat' | 'heat'>('anat')
  const [period, setPeriod] = useState<HeatPeriod>(30)
  const [range, setRange] = useState<'30' | '90' | '180' | 'all'>('90')
  const [scrub, setScrub] = useState<Pt | null>(null)
  const [chartKey, setChartKey] = useState<'weight' | 'bf' | MeasureKey>('weight')
  const [shown, setShown] = useState(PAGE)

  const w = currentWeight(body, profile)
  const def = useMemo(() => defaultMeasures(profile.sex, w, profile.height), [profile.sex, w, profile.height])
  const cur: Measures = useMemo(
    () => Object.fromEntries(MEASURES.map((k) => [k, latestMeasure(body, k) ?? def[k]])) as Measures,
    [body, def],
  )
  const prev: Measures | null = useMemo(() => {
    const first = body.find((b) => Object.keys(b.m).length)
    if (!first) return null
    return Object.fromEntries(MEASURES.map((k) => [k, first.m[k] ?? cur[k]])) as Measures
  }, [body, cur])

  // carico muscolare recente (7, 30 o 90 giorni) → mappa termica sul modello
  const heat = useMemo(() => muscleHeatmap(workouts, byId, period), [workouts, byId, period])
  const heatInt = useMemo(() => Object.fromEntries(MUSCLES.map((m) => [m, heat.muscles[m].intensity])) as Partial<Record<MuscleId, number>>, [heat])

  const series = useMemo(() => {
    const from = range === 'all' ? '0000' : addDays(dayKey(), -Number(range))
    return body
      .filter((b) => b.date >= from)
      .map((b) => {
        const y = chartKey === 'weight' ? b.weight : chartKey === 'bf' ? b.bf : b.m[chartKey]
        return y != null ? { label: fmtShort(b.date), value: y, date: b.date } : null
      })
      .filter(Boolean) as { label: string; value: number; date: string }[]
  }, [body, range, chartKey])

  // medie mobili del peso: filtrano le oscillazioni di acqua e glicogeno
  const trend = useMemo(() => {
    if (chartKey !== 'weight') return undefined
    const points = body.filter((x) => x.weight).map((x) => ({ date: x.date, value: x.weight! }))
    const dates = series.map((x) => x.date)
    return [
      { label: 'Media 7 giorni', color: '#ff9f0a', values: movingAverage(points, dates, 7) },
      { label: 'Media 14 giorni', color: '#4f8cff', values: movingAverage(points, dates, 14) },
    ]
  }, [body, series, chartKey])

  const tdeeNow = useMemo(() => adaptiveTdee(body, log), [body, log])
  const alert = useMemo(() => weightAlert(body, profile), [body, profile])
  const hidden = alert && dismissed['peso:' + alert.kind] && dismissed['peso:' + alert.kind] > addDays(dayKey(), -7)
  const pairs = useMemo(() => symmetry(body, workouts, (id) => exName(byId[id])), [body, workouts, byId])
  const shots = body.filter((x) => x.photos?.length)

  const lastOf = <K extends keyof BodyComp>(k: K) => {
    for (let i = body.length - 1; i >= 0; i--) {
      const x = body[i].comp?.[k]
      if (x != null) return x
    }
    return undefined
  }

  const bf = (() => {
    for (let i = body.length - 1; i >= 0; i--) if (body[i].bf) return body[i].bf!
    return navyBF(profile.sex, profile.height, latestMeasure(body, 'collo'), latestMeasure(body, 'vita'), latestMeasure(body, 'fianchi'))
  })()
  const b = bmi(w, profile.height)
  const whr = latestMeasure(body, 'vita') && latestMeasure(body, 'fianchi') ? latestMeasure(body, 'vita')! / latestMeasure(body, 'fianchi')! : undefined
  const whtr = latestMeasure(body, 'vita') ? latestMeasure(body, 'vita')! / profile.height : undefined
  const ff = bf ? ffmi(w, profile.height, bf) : undefined
  const bmiState =
    b >= 25 && b < 32 && bf != null && bf < (profile.sex === 'm' ? 18 : 25) && (whtr == null || whtr < 0.5)
      ? { label: 'Muscoloso', color: '#2fd27a' }
      : b >= 18.5 && b < 25 && whtr != null && whtr >= 0.55
        ? { label: 'Vita alta', color: '#ffa53d' }
        : status(b, [[18.5, 'Sottopeso', '#4f8cff'], [25, 'Normopeso', '#2fd27a'], [30, 'Sovrappeso', '#ffa53d'], [99, 'Obesità', '#ff5a5f']])
  const waist = latestMeasure(body, 'vita')
  const ratio = (k: MeasureKey) => {
    const v = latestMeasure(body, k)
    return v && waist ? v / waist : undefined
  }
  const shoulderWaist = ratio('spalle')
  const chestWaist = ratio('petto')

  const unit = chartKey === 'bf' ? '%' : chartKey === 'weight' ? 'kg' : 'cm'
  const head = scrub?.y ?? series[series.length - 1]?.value
  const delta = series.length > 1 ? series[series.length - 1].value - series[0].value : null
  const goodDown = chartKey === 'weight' ? profile.goal !== 'bulk' : chartKey === 'bf' || DOWN_GOOD.includes(chartKey as MeasureKey)

  const muscle = lastOf('muscle')
  const water = lastOf('water')
  const bone = lastOf('bone')
  const visc = lastOf('visceral')
  const bmrM = lastOf('bmr')

  const comp: { l: string; v: string; i: typeof Percent; c: string; s: { label: string; color: string } | null }[] = [
    {
      l: 'Massa grassa',
      v: bf ? `${fmtN(bf, 1)}%` : '–',
      i: Percent,
      c: '#ff6b5a',
      s: bf ? status(bf, profile.sex === 'm' ? [[6, 'Essenziale', '#4f8cff'], [14, 'Atletico', '#2fd27a'], [18, 'Fitness', '#2fd27a'], [25, 'Nella media', '#ffa53d'], [99, 'Alto', '#ff5a5f']] : [[14, 'Essenziale', '#4f8cff'], [21, 'Atletico', '#2fd27a'], [25, 'Fitness', '#2fd27a'], [32, 'Nella media', '#ffa53d'], [99, 'Alto', '#ff5a5f']]) : null,
    },
    { l: 'Massa magra', v: bf ? `${fmtN(w * (1 - bf / 100), 1)} kg` : '–', i: Activity, c: '#2fd27a', s: null },
    ...(muscle != null ? [{ l: 'Muscolo', v: `${fmtN(muscle, 1)} kg`, i: Weight, c: '#338ced', s: null }] : []),
    ...(water != null ? [{ l: 'Acqua', v: `${fmtN(water, 1)}%`, i: Droplets, c: '#22b8f0', s: null }] : []),
    ...(bone != null ? [{ l: 'Ossa', v: `${fmtN(bone, 1)} kg`, i: Bone, c: '#c7c7cc', s: null }] : []),
    ...(visc != null ? [{ l: 'Viscerale', v: String(visc), i: SquareActivity, c: '#ff9f0a', s: status(visc, [[10, 'Sano', '#2fd27a'], [15, 'Attenzione', '#ffa53d'], [99, 'Alto', '#ff5a5f']]) }] : []),
    ...(bmrM != null ? [{ l: 'Metabolismo', v: `${fmtN(bmrM, 0)} kcal`, i: Flame, c: '#ffd60a', s: null }] : []),
    { l: 'BMI', v: fmtN(b, 1), i: Scale, c: '#4f8cff', s: bmiState },
    { l: 'FFMI', v: ff ? fmtN(ff, 1) : '–', i: Layers, c: '#8f7bff', s: ff ? status(ff, [[18, 'Sotto la media', '#ffa53d'], [20, 'Nella media', '#a3a3a3'], [22, 'Sopra la media', '#2fd27a'], [99, 'Eccellente', '#4f8cff']]) : null },
    { l: 'Vita / Fianchi', v: whr ? fmtN(whr, 2) : '–', i: Ruler, c: '#ffa53d', s: whr ? status(whr, profile.sex === 'm' ? [[0.9, 'Ottimo', '#2fd27a'], [1, 'Moderato', '#ffa53d'], [9, 'Alto', '#ff5a5f']] : [[0.8, 'Ottimo', '#2fd27a'], [0.85, 'Moderato', '#ffa53d'], [9, 'Alto', '#ff5a5f']]) : null },
    ...(shoulderWaist ? [{ l: 'Spalle / Vita', v: fmtN(shoulderWaist, 2), i: Ruler, c: '#338ced', s: null }] : []),
    ...(chestWaist ? [{ l: 'Petto / Vita', v: fmtN(chestWaist, 2), i: Ruler, c: '#d65cff', s: null }] : []),
    { l: 'Vita / Altezza', v: whtr ? fmtN(whtr, 2) : '–', i: Ruler, c: '#22c3a6', s: whtr ? status(whtr, [[0.4, 'Basso', '#4f8cff'], [0.5, 'Sano', '#2fd27a'], [0.6, 'Attenzione', '#ffa53d'], [9, 'Alto', '#ff5a5f']]) : null },
  ]

  const rows = [...body].reverse()
  const selHeat = sel ? heat.muscles[sel] : null

  const layout = useSections('corpo', [
    {
      id: 'modello',
      label: 'Modello 3D',
      node: (
        <>
            {/* 3D */}
            <div data-tour="viste" className="relative mt-3 h-[430px] overflow-hidden rounded-[28px] bg-gradient-to-b from-s2 to-black">
              <Suspense fallback={<div className="flex h-full items-center justify-center text-[13px] text-dim">Caricamento modello…</div>}>
                <Body3D
                  height={profile.height}
                  focus={focus}
                  heat={mode === 'heat' ? heatInt : undefined}
                  selected={sel}
                  view={view}
                  spin={spin}
                  onPick={(m) => {
                    tap()
                    setSel(m)
                    if (m) setFocus(null)
                  }}
                />
              </Suspense>
              <div className="pointer-events-none absolute top-4 left-4">
                <div className="num text-[26px] leading-none font-bold">
                  {fmtN(w, 1)}
                  <span className="ml-1 text-[13px] font-medium text-mute">kg</span>
                </div>
                <div className="mt-1 text-[12px] text-mute">{profile.height} cm</div>
              </div>
              <div className="absolute top-4 right-4 flex flex-col items-end gap-2">
                <button
                  aria-label={mode === 'heat' ? 'Torna all’anatomia' : 'Mappa termica'}
                  aria-pressed={mode === 'heat'}
                  onClick={() => {
                    tap()
                    setMode(mode === 'heat' ? 'anat' : 'heat')
                  }}
                  className={cx('press flex h-10 w-10 items-center justify-center rounded-full transition-colors', mode === 'heat' ? 'bg-white text-black' : 'bg-white/10')}
                >
                  <Flame size={19} strokeWidth={2.2} />
                </button>
                {mode === 'heat' && (
                  <div className="anim-fade flex rounded-full bg-white/10 p-0.5">
                    {([7, 30, 90] as const).map((d) => (
                      <button
                        key={d}
                        onClick={() => {
                          tap()
                          setPeriod(d)
                        }}
                        className={cx('num rounded-full px-2.5 py-1 text-[12px] font-semibold transition-colors', period === d ? 'bg-white text-black' : 'text-white/70')}
                      >
                        {d} g
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {sel && selHeat ? (
                <div className={cx('anim-pop pointer-events-none absolute left-4 rounded-2xl bg-black/70 px-3 py-2', mode === 'heat' ? 'bottom-[76px]' : 'bottom-14')}>
                  <div className="text-[11px] text-mute">{MUSCLE_IT[sel]}</div>
                  <div className="num text-[18px] font-semibold">
                    {fmtN(selHeat.sets, 1)}
                    <span className="ml-1 text-[12px] font-medium text-mute">serie · {period} g</span>
                  </div>
                </div>
              ) : (
                focus && (
                  <div className={cx('anim-pop pointer-events-none absolute left-4 rounded-2xl bg-black/70 px-3 py-2', mode === 'heat' ? 'bottom-[76px]' : 'bottom-14')}>
                    <div className="text-[11px] text-mute">{M_LABEL[focus]}</div>
                    <div className="num text-[18px] font-semibold">{fmtN(cur[focus], 1)} cm</div>
                  </div>
                )
              )}
              {mode === 'heat' && (
                <div className="anim-fade pointer-events-none absolute bottom-14 left-4 flex items-center gap-2 text-[11px] text-mute">
                  <span>Poco</span>
                  <span className="h-1.5 w-20 rounded-full" style={{ background: HEAT_GRADIENT }} />
                  <span>Molto</span>
                </div>
              )}
              <div className="absolute right-3 bottom-3 flex gap-1.5">
                {(['front', 'side', 'back'] as const).map((side) => (
                  <button
                    key={side}
                    aria-label={side === 'front' ? 'Vista frontale' : side === 'side' ? 'Vista laterale' : 'Vista posteriore'}
                    onClick={() => {
                      tap()
                      // scegliendo una vista il modello si ferma
                      setSettings({ bodySpin: false })
                      setView({ side, n: (view?.n ?? 0) + 1 })
                    }}
                    className={cx('press flex h-9 w-9 items-center justify-center rounded-full', !spin && view?.side === side ? 'bg-white text-black' : 'bg-white/10')}
                  >
                    <Figure v={side} />
                  </button>
                ))}
                <button
                  aria-label={spin ? 'Ferma la rotazione' : 'Ruota il modello'}
                  aria-pressed={spin}
                  onClick={() => {
                    tap()
                    setSettings({ bodySpin: !spin })
                  }}
                  className={cx('press flex h-9 w-9 items-center justify-center rounded-full', spin ? 'bg-white text-black' : 'bg-white/10')}
                >
                  <Rotate3d size={17} />
                </button>
              </div>
            </div>
        </>
      ),
    },
    {
      id: 'misure',
      label: 'Misure',
      node: (
        <>
            {/* misure */}
            <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1">
              {MEASURES.map((k) => {
                const v = latestMeasure(body, k)
                const p = prev?.[k]
                const d = v != null && p != null ? v - p : null
                const good = d == null || d === 0 ? null : DOWN_GOOD.includes(k) ? d < 0 : d > 0
                return (
                  <button
                    key={k}
                    onClick={() => {
                      setFocus(focus === k ? null : k)
                      setSel(null)
                      setChartKey(k)
                    }}
                    className={cx('press w-[92px] shrink-0 rounded-2xl p-3 text-left transition-colors', focus === k ? 'bg-accent text-on-accent' : 'bg-s2')}
                  >
                    <div className={cx('text-[11.5px]', focus === k ? 'text-on-accent/60' : 'text-mute')}>{M_LABEL[k]}</div>
                    <div className="num mt-0.5 text-[17px] font-semibold">{v != null ? fmtN(v, 1) : '–'}</div>
                    {d != null && d !== 0 && (
                      <div className={cx('num text-[11px] font-semibold', good ? 'text-up' : 'text-down')}>
                        {d > 0 ? '+' : ''}
                        {fmtN(d, 1)}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
        </>
      ),
    },
    {
      id: 'peso',
      label: 'Andamento del peso',
      node: (
        <>
            {alert && !hidden && (
              <Card className="mt-3 !p-3.5">
                <div className="flex items-start gap-3">
                  <Tile icon={TriangleAlert} color={alert.kind === 'rapido' ? '#ff5a5f' : '#ff9f0a'} size={30} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[14.5px] font-semibold">{alert.title}</div>
                    <div className="mt-0.5 text-[12.5px] leading-snug text-mute">{alert.text}</div>
                  </div>
                  <button aria-label="Nascondi per una settimana" onClick={() => dismiss('peso:' + alert.kind)} className="press text-dim">
                    <X size={16} />
                  </button>
                </div>
              </Card>
            )}

            {/* grafico */}
            <SectionTitle>Andamento</SectionTitle>
            <div data-tour="tendenze">
            <Card>
              <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4">
                {(['weight', 'bf', ...MEASURES] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => setChartKey(k)}
                    className={cx('shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold', chartKey === k ? 'bg-accent text-on-accent' : 'bg-s3 text-mute')}
                  >
                    {k === 'weight' ? 'Peso' : k === 'bf' ? 'Grasso %' : M_LABEL[k]}
                  </button>
                ))}
              </div>
              <div className="num text-[34px] leading-none font-bold tracking-tight">
                {head != null ? fmtN(head, 1) : '–'}
                <span className="ml-1 text-[14px] font-medium text-mute">{unit}</span>
                <span className="float-right">
                  <KindSwitch id="body" kinds={['area', 'line']} value={kind} />
                </span>
              </div>
              <div className="mt-1.5 mb-3 h-4 text-[12.5px] font-medium">
                {scrub ? (
                  <span className="num text-mute">
                    {scrub.x}
                    {trend && scrubAt != null && Number.isFinite(trend[0].values[scrubAt]) ? ` · media 7 giorni ${fmtN(trend[0].values[scrubAt], 1)} kg` : ''}
                  </span>
                ) : delta != null ? (
                  <span className={delta === 0 ? 'text-mute' : delta < 0 === goodDown ? 'text-up' : 'text-down'}>
                    {delta > 0 ? '▲' : delta < 0 ? '▼' : '•'} {fmtN(Math.abs(delta), 1)} {unit}
                  </span>
                ) : null}
              </div>
              <Chart
                id="body"
                data={series}
                def="area"
                kinds={['area', 'line']}
                height={170}
                fmt={(v) => fmtN(v, 1)}
                extra={trend}
                onScrub={(p, i) => {
                  setScrub(p)
                  setScrubAt(i)
                }}
                floatingSwitch={false}
              />
              {trend && series.length > 1 && (
                <div className="num mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11.5px] text-mute">
                  {trend.map((t) => (
                    <span key={t.label} className="flex items-center gap-1.5">
                      <span className="h-0.5 w-3.5 rounded-full" style={{ background: t.color }} />
                      {t.label}: {fmtN(t.values[t.values.length - 1], 1)} kg
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-3 flex items-center gap-2">
                <Segmented
                  className="min-w-0 flex-1"
                  value={range}
                  onChange={setRange}
                  options={[
                    { v: '30', label: '1M' },
                    { v: '90', label: '3M' },
                    { v: '180', label: '6M' },
                    { v: 'all', label: 'Tutto' },
                  ]}
                />
              </div>
              <Btn variant="dark" icon={Scale} className="mt-3 w-full !h-11" onClick={() => setWOpen(true)}>
                Peso e misure
              </Btn>
            </Card>
            </div>
        </>
      ),
    },
    {
      id: 'sonno',
      label: 'Sonno',
      node: (
        <>
            <SleepSection />
        </>
      ),
    },
    {
      id: 'dispendio',
      label: 'Dispendio reale',
      node: (
        <>
            {/* dispendio reale */}
            <SectionTitle>Dispendio reale</SectionTitle>
            <Card>
              <div className="flex items-start gap-3">
                <Tile icon={TrendingUp} color="#ff6b5a" size={32} />
                <div className="min-w-0 flex-1">
                  {tdeeNow.ok ? (
                    <>
                      <div className="num text-[24px] leading-none font-bold">
                        {fmtN(tdeeNow.tdee)} <span className="text-[13px] font-medium text-mute">kcal al giorno</span>
                      </div>
                      <div className="num mt-1.5 text-[12.5px] leading-snug text-mute">
                        Media ingerita {fmtN(tdeeNow.avgKcal)} kcal · peso {tdeeNow.kgWeek > 0 ? '+' : ''}
                        {fmtN(tdeeNow.kgWeek, 2)} kg a settimana · {tdeeNow.days} giorni di diario
                      </div>
                    </>
                  ) : (
                    <div className="text-[13px] leading-snug text-mute">
                      Si calcola da quanto mangi e da come varia il peso. Nelle ultime 4 settimane servono almeno {TDEE_MIN_DAYS} giorni di diario (ora {tdeeNow.days}) e 4 pesate distribuite su due settimane (ora {tdeeNow.weighs}).
                    </div>
                  )}
                </div>
              </div>
              {profile.tdeeOverride ? (
                <>
                  <div className="num mt-3 border-t border-line pt-3 text-[12.5px] text-mute">
                    Gli obiettivi usano il valore {profile.tdeeSource === 'manuale' ? 'inserito a mano' : 'misurato'}: {fmtN(profile.tdeeOverride)} kcal.
                  </div>
                  <div className="mt-2 flex gap-2">
                    {tdeeNow.ok && tdeeNow.tdee !== profile.tdeeOverride && (
                      <Btn className="!h-10 flex-1 !text-[13.5px]" onClick={() => setTdee(tdeeNow.tdee)}>
                        Aggiorna
                      </Btn>
                    )}
                    <Btn variant="dark" className="!h-10 flex-1 !text-[13.5px]" onClick={() => setTdee(undefined)}>
                      Torna alla formula
                    </Btn>
                  </div>
                </>
              ) : (
                tdeeNow.ok && (
                  <Btn
                    className="mt-3 w-full !h-10 !text-[13.5px]"
                    onClick={() => {
                      setTdee(tdeeNow.tdee)
                      success()
                    }}
                  >
                    Usa per gli obiettivi
                  </Btn>
                )
              )}
            </Card>
        </>
      ),
    },
    {
      id: 'foto',
      label: 'Foto dei progressi',
      node: (
        <>
            {/* foto */}
            <SectionTitle>Foto dei progressi</SectionTitle>
            <Card onClick={() => nav.push(<BeforeAfter />)}>
              <div className="flex items-center gap-3">
                {shots.length ? (
                  <span className="flex shrink-0 gap-1">
                    {[shots[0], shots[shots.length - 1]].slice(0, shots.length > 1 ? 2 : 1).map((x) => (
                      <Media key={x.id} id={x.photos![0]} className="h-14 w-11 rounded-xl" />
                    ))}
                  </span>
                ) : (
                  <Tile icon={Images} color="#d65cff" size={40} />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-semibold">Prima e ora</div>
                  <div className="text-[12.5px] text-mute">{shots.length > 1 ? `${shots.length} registrazioni con foto` : 'Aggiungi foto alle misurazioni per confrontarle'}</div>
                </div>
                <ChevronRight size={18} className="text-dim" />
              </div>
            </Card>
        </>
      ),
    },
    {
      id: 'simmetria',
      label: 'Simmetria',
      node: (
        <>
            {/* simmetria */}
            <SectionTitle>Simmetria</SectionTitle>
            <Card className={pairs.length ? '!py-1' : ''}>
              {!pairs.length && (
                <div className="flex items-start gap-3">
                  <Tile icon={ArrowLeftRight} color="#22c3a6" size={32} />
                  <div className="text-[13px] leading-snug text-mute">Per confrontare i due lati registra le circonferenze «destra e sinistra», oppure indica il lato nelle serie eseguite con un arto alla volta.</div>
                </div>
              )}
              {pairs.map((p, i) => {
                const state = p.diff < 4 ? { l: 'Equilibrato', c: '#2fd27a' } : p.diff < 10 ? { l: 'Lieve differenza', c: '#ffa53d' } : { l: 'Squilibrio', c: '#ff5a5f' }
                const max = Math.max(p.sx, p.dx)
                return (
                  <div key={p.label + p.unit} className={cx('py-2.5', i > 0 && 'border-t border-line')}>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="truncate text-[13.5px] font-semibold">
                        {p.label} <span className="font-normal text-dim">{p.unit === 'kg' ? '· massimale stimato' : ''}</span>
                      </span>
                      <span className="num shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold" style={{ background: state.c + '26', color: state.c }}>
                        {state.l} · {fmtN(p.diff, 1)}%
                      </span>
                    </div>
                    {(['sx', 'dx'] as const).map((s) => (
                      <div key={s} className="num flex items-center gap-2 text-[11.5px] text-mute">
                        <span className="w-5">{s === 'sx' ? 'Sx' : 'Dx'}</span>
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-s3">
                          <span className="block h-full rounded-full bg-accent" style={{ width: `${(p[s] / max) * 100}%` }} />
                        </span>
                        <span className="w-16 text-right">
                          {fmtN(p[s], 1)} {p.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              })}
            </Card>
        </>
      ),
    },
    {
      id: 'composizione',
      label: 'Composizione',
      node: (
        <>
            {/* composizione */}
            <SectionTitle action="Inserisci" onAction={() => setCOpen(true)}>
              Composizione
            </SectionTitle>
            <div className="grid grid-cols-2 gap-2">
              {comp.map((c) => (
                <Card key={c.l} className="!p-3.5">
                  <div className="flex items-center justify-between">
                    <Tile icon={c.i} color={c.c} size={24} />
                    {c.s && (
                      <span className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold" style={{ background: c.s.color + '26', color: c.s.color }}>
                        {c.s.label}
                      </span>
                    )}
                  </div>
                  <div className="num mt-2 text-[20px] font-semibold">{c.v}</div>
                  <div className="text-[12px] text-mute">{c.l}</div>
                </Card>
              ))}
            </div>

            <div className="mt-2 px-1 text-[11.5px] leading-snug text-dim">Il BMI si calcola solo da peso e altezza; l’etichetta considera anche vita e massa grassa.</div>
        </>
      ),
    },
    {
      id: 'registrazioni',
      label: 'Registrazioni',
      node: (
        <>
            {/* storico */}
            <SectionTitle>Registrazioni</SectionTitle>
            <Card className="!py-1">
              {rows.slice(0, shown).map((e, i) => {
                const n = Object.keys(e.m).length
                return (
                  <button key={e.id} onClick={() => nav.push(<BodyDetail id={e.id} />)} className={cx('press flex w-full items-center gap-3 py-2.5 text-left', i > 0 && 'border-t border-line')}>
                    {e.photos?.length ? (
                      <Media id={e.photos[0]} className="h-11 w-9 shrink-0 rounded-lg" />
                    ) : (
                      <span className="flex h-11 w-9 shrink-0 items-center justify-center rounded-lg bg-s3 text-mute">
                        <Scale size={16} />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-medium">{fmtDay(e.date)}</div>
                      <div className="num truncate text-[12px] text-mute">
                        {[e.weight && `${fmtN(e.weight, 1)} kg`, e.bf && `${fmtN(e.bf, 1)}%`, e.comp && Object.keys(e.comp).length > 0 && 'Composizione', n > 0 && (n === 1 ? '1 misura' : `${n} misure`), e.photos?.length && 'Foto']
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>
                    <ChevronRight size={16} className="shrink-0 text-dim" />
                  </button>
                )
              })}
              {!body.length && <div className="py-6 text-center text-[14px] text-mute">Nessuna misurazione</div>}
            </Card>
            {rows.length > shown && (
              <Btn variant="dark" className="mt-3 w-full !h-11" onClick={() => setShown((n) => n + PAGE)}>
                Carica altro
              </Btn>
            )}
        </>
      ),
    },
  ])

  return (
    <div className="px-5">
      <BigTitle right={layout.button}>Corpo</BigTitle>

      {layout.sections}
      <div className="h-16" />
      <div className="pointer-events-none fixed inset-x-0 z-[31] mx-auto flex max-w-[480px] justify-end px-5" style={{ bottom: `calc(${active ? 128 : 76}px + var(--sab))` }}>
        <button
          data-float
          data-tour="misurazione"
          onClick={() => setMOpen(true)}
          className="press pointer-events-auto flex h-13 items-center gap-2 rounded-full bg-accent px-5 text-[15px] font-semibold text-on-accent shadow-[0_8px_30px_rgba(0,0,0,0.55)]"
        >
          <Plus size={20} strokeWidth={2.6} />
          Misurazione
        </button>
      </div>

      {layout.sheet}
      <WeightSheet measures open={mOpen} onClose={() => setMOpen(false)} />
      <WeightSheet open={wOpen} onClose={() => setWOpen(false)} />
      <CompSheet open={cOpen} onClose={() => setCOpen(false)} />
    </div>
  )
}
