import { Medal, Pencil, Route, Timer, Trophy, Weight, Zap } from 'lucide-react'
import { useMemo, useState } from 'react'
import { currentWeight, useStore } from '../store'
import { EX_CAT_COLOR, MUSCLE_COLOR, MUSCLE_IT, exCategory, exName, useExDB } from '../lib/exercises'
import { CAT_ICON, EQUIPMENT_ICON } from '../ui/exercise-icons'
import { bestSet, dayKey, e1rm, fmtN, fmtShort } from '../lib/calc'
import { bestsOf } from '../lib/training'
import type { MuscleId, PrimaryMuscle } from '../lib/muscles'
import { fmtSec, kindOf, MEASURE_LABEL, setKcal, setText } from '../lib/measure'
import { NewExercise } from './ExercisePicker'
import MuscleMap from '../ui/heatmap/MuscleMap'
import { Chart, type Pt } from '../ui/charts'
import { Btn, Card, Header, IconBtn, Segmented, Tile } from '../ui/kit'
import { ExAnim } from '../ui/exercise'
import ExerciseGallery from '../ui/ExerciseGallery'

type Metric = 'e1rm' | 'kg' | 'vol'

export default function ExerciseDetail({ id }: { id: string }) {
  const ex = useExDB((s) => s.byId[id])
  const workouts = useStore((s) => s.workouts)
  const [tab, setTab] = useState<'come' | 'grafici' | 'storico' | 'galleria'>('come')
  const [metric, setMetric] = useState<Metric>('e1rm')
  const [scrub, setScrub] = useState<Pt | null>(null)
  const [shown, setShown] = useState(10)
  const [editing, setEditing] = useState(false)
  const weight = useStore((s) => currentWeight(s.body, s.profile))

  const sessions = useMemo(
    () =>
      workouts
        .map((w) => ({ w, e: w.exercises.find((x) => x.exId === id) }))
        .filter((x): x is { w: (typeof workouts)[number]; e: NonNullable<typeof x.e> } => !!x.e),
    [workouts, id],
  )

  const series: Pt[] = sessions
    .map(({ w, e }) => {
      const b = bestSet(e)
      const vol = e.sets.reduce((a, s) => a + (s.kg ?? 0) * (s.reps ?? 0), 0)
      const kg = Math.max(0, ...e.sets.map((s) => s.kg ?? 0))
      const y = metric === 'e1rm' ? (b?.e ?? 0) : metric === 'kg' ? kg : vol
      return { x: fmtShort(dayKey(w.start)), y: Math.round(y * 10) / 10 }
    })
    .filter((p) => p.y > 0)

  const records = useMemo(() => {
    const b = bestsOf(sessions.flatMap(({ e }) => e.sets))
    return { be: b.e1rm, bk: b.maxWeight, bv: b.maxVolumeSet, br: b.maxReps }
  }, [sessions])

  if (!ex) return <Header title="Esercizio" />

  const kind = kindOf(id)
  const timed = kind.measure !== 'reps'
  const isDistance = kind.measure === 'distance'
  // per tempo e distanza: totale di ogni seduta e valori migliori di una serie
  const done = sessions.flatMap(({ e }) => e.sets)
  const best = (f: (s: (typeof done)[number]) => number) => Math.max(0, ...done.map(f))
  const total = (f: (s: (typeof done)[number]) => number) => done.reduce((a, s) => a + f(s), 0)
  const sums: Pt[] = sessions
    .map(({ w, e }) => {
      const sec = e.sets.reduce((a, s) => a + (s.sec ?? 0), 0)
      const km = e.sets.reduce((a, s) => a + (s.km ?? 0), 0)
      return { x: fmtShort(dayKey(w.start)), y: Math.round((isDistance && km ? km : sec / 60) * 100) / 100 }
    })
    .filter((p) => p.y > 0)
  const counts: Pt[] = sessions
    .map(({ w, e }) => ({ x: fmtShort(dayKey(w.start)), y: e.sets.reduce((a, s) => a + (s.reps ?? 0), 0) }))
    .filter((p) => p.y > 0)
  const sumUnit = isDistance && total((s) => s.km ?? 0) > 0 ? 'km' : 'min'
  // consumo medio di dieci minuti, col peso attuale
  const per10 = Math.round(setKcal({ ...kind, measure: 'time' }, { sec: 600 }, weight))

  const unit = 'kg'
  const headline = scrub?.y ?? series[series.length - 1]?.y
  const cat = exCategory(ex)
  const CatIcon = CAT_ICON[cat]
  const ToolIcon = EQUIPMENT_ICON[ex.category] ?? EQUIPMENT_ICON.Altro

  return (
    <div className="min-h-full pb-10">
      <Header title={exName(ex)} right={ex.custom && <IconBtn icon={Pencil} label="Modifica esercizio" onClick={() => setEditing(true)} />} />
      <div className="px-5">
        <ExAnim ex={ex} className="aspect-[4/3] w-full" />
        <h1 className="mt-5 text-[26px] leading-tight font-bold tracking-tight">{exName(ex)}</h1>
        {ex.nameEn && ex.nameEn !== exName(ex) && <div className="text-[14px] text-mute">{ex.nameEn}</div>}
        {/* categoria (la stessa icona delle liste) e attrezzo */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="flex items-center gap-1.5 rounded-full bg-s2 px-3 py-1.5 text-[13px] font-semibold">
            <span style={{ color: EX_CAT_COLOR[cat] }}>
              <CatIcon size={15} />
            </span>
            {cat}
          </span>
          {ex.category !== cat && (
            <span className="flex items-center gap-1.5 rounded-full bg-s2 px-3 py-1.5 text-[13px] font-semibold">
              <ToolIcon size={15} />
              {ex.category}
            </span>
          )}
        </div>
        {!kind.cardio && <div className="mt-2 flex flex-wrap gap-1.5">
          {ex.primaryMuscles.map((m) => (
            <span key={m} className="flex items-center gap-1.5 rounded-full bg-s2 px-3 py-1 text-[12.5px] font-medium">
              <span className="h-2 w-2 rounded-full" style={{ background: MUSCLE_COLOR[m as PrimaryMuscle] }} />
              {MUSCLE_IT[m as PrimaryMuscle] ?? m}
            </span>
          ))}
          {ex.secondaryMuscles.map((m) => (
            <span key={m} className="rounded-full border border-line px-3 py-1 text-[12.5px] text-mute">
              {MUSCLE_IT[m as PrimaryMuscle] ?? m}
            </span>
          ))}
        </div>}
        {ex.equipment && ex.equipment !== ex.category && <div className="mt-2 text-[12.5px] text-dim">{ex.equipment}</div>}
        {timed && (
          <div className="num mt-2 text-[12.5px] text-mute">
            {MEASURE_LABEL[kind.measure]} · consumo medio circa {per10} kcal ogni 10 minuti
          </div>
        )}
        {kind.bare && <div className="mt-2 text-[12.5px] text-mute">{MEASURE_LABEL.count}</div>}

        <Segmented
          className="mt-5"
          value={tab}
          onChange={setTab}
          options={[
            { v: 'come', label: 'Esecuzione' },
            { v: 'grafici', label: 'Progressi' },
            { v: 'storico', label: 'Storico' },
            { v: 'galleria', label: 'Galleria' },
          ]}
        />

        {tab === 'come' && (
          <div className="mt-4">
            {ex.instructions.length ? (
              <ol className="flex flex-col gap-3">
                {ex.instructions.map((s, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-s3 text-[12px] font-semibold">
                      {i + 1}
                    </span>
                    <span className="text-[14.5px] leading-snug text-white/85">{s}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="py-8 text-center text-mute">Esercizio personalizzato</div>
            )}
            {!kind.cardio && <Card className="mt-5">
              <MuscleMap
                fills={Object.fromEntries([
                  ...ex.secondaryMuscles.map((m) => [m as MuscleId, '#1f5a96']),
                  [ex.primaryMuscles[0] as MuscleId, '#9dd2ff'],
                ])}
              />
              <div className="mt-2 flex justify-center gap-4 text-[11.5px] text-mute">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#9dd2ff]" />
                  Primario
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#1f5a96]" />
                  Secondari
                </span>
              </div>
            </Card>}
          </div>
        )}

        {tab === 'grafici' && timed && (
          <div className="mt-4">
            <div className="grid grid-cols-2 gap-2">
              {[
                ...(isDistance
                  ? [
                      { l: 'Distanza massima', v: `${fmtN(best((s) => s.km ?? 0), 2)} km`, i: Route, c: '#4f8cff' },
                      { l: 'Distanza totale', v: `${fmtN(total((s) => s.km ?? 0), 1)} km`, i: Zap, c: '#ff4fa0' },
                    ]
                  : kind.measure === 'load'
                    ? [{ l: 'Peso massimo', v: `${fmtN(best((s) => s.kg ?? 0), 1)} kg`, i: Weight, c: '#4f8cff' }]
                    : []),
                { l: 'Tempo massimo', v: fmtSec(best((s) => s.sec ?? 0)), i: Trophy, c: '#ffa53d' },
                { l: 'Tempo totale', v: fmtSec(total((s) => s.sec ?? 0)), i: Timer, c: '#2fd27a' },
              ].map((r) => (
                <Card key={r.l} className="!p-3.5">
                  <Tile icon={r.i} color={r.c} size={24} />
                  <div className="num mt-2 text-[20px] font-semibold">{r.v}</div>
                  <div className="text-[12px] text-mute">{r.l}</div>
                </Card>
              ))}
            </div>
            <Card className="mt-3">
              <div className="num text-[28px] font-bold tracking-tight">
                {(scrub?.y ?? sums[sums.length - 1]?.y) != null ? fmtN(scrub?.y ?? sums[sums.length - 1].y, 1) : '–'}
                <span className="ml-1 text-[14px] font-medium text-mute">{sumUnit}</span>
              </div>
              <div className="mb-3 text-[12px] text-mute">{scrub ? scrub.x : 'Ultima sessione'}</div>
              <Chart id="ex-time" data={sums.map((p) => ({ label: p.x, value: p.y }))} kinds={['area', 'line', 'bar']} def="area" onScrub={(p) => setScrub(p)} height={170} />
            </Card>
          </div>
        )}

        {tab === 'grafici' && kind.bare && (
          <div className="mt-4">
            <div className="grid grid-cols-2 gap-2">
              {[
                { l: 'Ripetizioni max', v: records.br, i: Medal, c: '#2fd27a' },
                { l: 'Ripetizioni totali', v: total((s) => s.reps ?? 0), i: Zap, c: '#ff4fa0' },
              ].map((r) => (
                <Card key={r.l} className="!p-3.5">
                  <Tile icon={r.i} color={r.c} size={24} />
                  <div className="num mt-2 text-[20px] font-semibold">{fmtN(r.v, 0)}</div>
                  <div className="text-[12px] text-mute">{r.l}</div>
                </Card>
              ))}
            </div>
            <Card className="mt-3">
              <div className="num text-[28px] font-bold tracking-tight">
                {fmtN(scrub?.y ?? counts[counts.length - 1]?.y ?? 0, 0)}
                <span className="ml-1 text-[14px] font-medium text-mute">rip.</span>
              </div>
              <div className="mb-3 text-[12px] text-mute">{scrub ? scrub.x : 'Ultima sessione'}</div>
              <Chart id="ex-count" data={counts.map((p) => ({ label: p.x, value: p.y }))} kinds={['area', 'line', 'bar']} def="bar" onScrub={(p) => setScrub(p)} height={170} />
            </Card>
          </div>
        )}

        {tab === 'grafici' && !timed && !kind.bare && (
          <div className="mt-4">
            <div className="grid grid-cols-2 gap-2">
              {[
                { l: '1RM stimato', v: records.be, u: 'kg', i: Trophy, c: '#ffa53d' },
                { l: 'Peso max', v: records.bk, u: 'kg', i: Weight, c: '#4f8cff' },
                { l: 'Serie migliore', v: records.bv, u: 'kg', i: Zap, c: '#ff4fa0' },
                { l: 'Ripetizioni max', v: records.br, u: '', i: Medal, c: '#2fd27a' },
              ].map((r) => (
                <Card key={r.l} className="!p-3.5">
                  <Tile icon={r.i} color={r.c} size={24} />
                  <div className="num mt-2 text-[20px] font-semibold">
                    {fmtN(r.v, 1)}
                    <span className="ml-0.5 text-[12px] text-mute">{r.u}</span>
                  </div>
                  <div className="text-[12px] text-mute">{r.l}</div>
                </Card>
              ))}
            </div>
            <Card className="mt-3">
              <div className="num text-[28px] font-bold tracking-tight">
                {headline != null ? fmtN(headline, 1) : '–'}
                <span className="ml-1 text-[14px] font-medium text-mute">{unit}</span>
              </div>
              <div className="mb-3 text-[12px] text-mute">{scrub ? scrub.x : 'Ultima sessione'}</div>
              <Chart id="ex-progress" data={series.map((p) => ({ label: p.x, value: p.y }))} kinds={['area', 'line', 'bar']} def="area" onScrub={(p) => setScrub(p)} height={170} />
              <Segmented
                className="mt-3"
                value={metric}
                onChange={setMetric}
                options={[
                  { v: 'e1rm', label: '1RM' },
                  { v: 'kg', label: 'Peso' },
                  { v: 'vol', label: 'Volume' },
                ]}
              />
            </Card>
          </div>
        )}

        {tab === 'galleria' && <ExerciseGallery exId={id} />}

        {tab === 'storico' && (
          <div className="mt-4 flex flex-col gap-2">
            {!sessions.length && <div className="py-8 text-center text-mute">Nessuna sessione registrata</div>}
            {[...sessions].reverse().slice(0, shown).map(({ w, e }) => (
              <Card key={w.id}>
                <div className="mb-2 flex justify-between text-[13px]">
                  <span className="font-semibold">{w.name}</span>
                  <span className="text-mute">{fmtShort(dayKey(w.start))}</span>
                </div>
                {e.sets.map((s, i) => (
                  <div key={s.id} className="num flex justify-between py-0.5 text-[14px]">
                    <span className="text-mute">{s.type === 'w' ? 'R' : i + 1}</span>
                    <span>{timed || kind.bare ? setText(kind.bare ? 'count' : kind.measure, s) : `${fmtN(s.kg ?? 0, 1)} kg × ${s.reps}`}</span>
                    <span className="text-dim">{s.kg && s.reps ? fmtN(e1rm(s.kg, s.reps), 0) : ''}</span>
                  </div>
                ))}
              </Card>
            ))}
            {sessions.length > shown && (
              <Btn variant="dark" className="mt-1 w-full !h-11" onClick={() => setShown((n) => n + 10)}>
                Carica altro
              </Btn>
            )}
          </div>
        )}
      </div>
      {editing && <NewExercise open edit={ex} onClose={() => setEditing(false)} onSave={(e) => (useExDB.getState().addCustom(e), setEditing(false))} />}
    </div>
  )
}
