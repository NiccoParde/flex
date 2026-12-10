import { Bookmark, BicepsFlexed, Camera, Check, FileText, Pencil, Repeat, Share2, Trash2, Trophy, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNav } from '../nav'
import { currentWeight, lastSetsFor, useStore } from '../store'
import { exName, useExDB } from '../lib/exercises'
import { muscleHeatmap } from '../lib/heatmap'
import { MUSCLE_IT, MUSCLES } from '../lib/muscles'
import { detectPRs, e1rm, historyBests, isValidSet, PR_LABEL, setVolume, type PREvent, type PRKind } from '../lib/training'
import type { Exercise, PhotoStat, Workout } from '../lib/types'
import MuscleMap from '../ui/heatmap/MuscleMap'
import { bestSet, dayKey, fmtDay, fmtMin, fmtN, uid, wSets, wVolume } from '../lib/calc'
import { saveCanvasImage, shareText } from '../lib/files'
import { composePhoto, photoKey } from '../lib/photoOverlay'
import AddPhoto, { PhotoStudio } from '../ui/PhotoStudio'
import { renderWorkoutImage, type ShareData, type ShareOpts } from '../lib/shareImage'
import { success, tap } from '../lib/native'
import { Chart } from '../ui/charts'
import { confirmDelete } from '../ui/confirm'
import { Btn, Card, cx, Header, IconBtn, Segmented, SectionTitle, Sheet, Toggle } from '../ui/kit'
import { ExThumb } from '../ui/exercise'
import ActiveWorkout from './ActiveWorkout'
import { ActivityDetail } from './Activity'
import { timedWork, workoutKcal, workText } from '../lib/sports'
import { fmtSec, kindOf, setText, trackOf } from '../lib/measure'
import KcalSheet from '../ui/KcalSheet'
import ExerciseDetail from './ExerciseDetail'
import WorkoutEditor, { MAX_PHOTOS } from './WorkoutEditor'

type Tab = 'vol' | 'reps' | 'eff' | 'pace'

export default function WorkoutDetail({ id, fresh }: { id: string; fresh?: boolean }) {
  const nav = useNav()
  const workouts = useStore((s) => s.workouts)
  const accent = useStore((s) => s.settings.accent)
  const w = workouts.find((x) => x.id === id)
  const byId = useExDB((s) => s.byId)
  const [saved, setSaved] = useState(false)
  const [askRoutine, setAskRoutine] = useState(false)
  const [tab, setTab] = useState<Tab>('vol')
  const [shareOpen, setShareOpen] = useState(false)
  const [view, setView] = useState<number | null>(null)
  const [editing, setEditing] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)
  const [kcalOpen, setKcalOpen] = useState(false)
  const weight = useStore((s) => currentWeight(s.body, s.profile))

  // stessi criteri del salvataggio (detectPRs): rispetto alle sessioni precedenti, riscaldamento escluso
  const events = useMemo(() => (w ? detectPRs(w, workouts.filter((x) => x.start < w.start)) : []), [w, workouts])
  const prs = useMemo(() => new Map<string, PRKind[]>(events.map((e) => [e.exId, e.kinds])), [events])

  // heatmap della sessione: stessa scala della sezione Muscoli (serie ÷ 20)
  const heat = useMemo(() => (w ? muscleHeatmap([w], byId, 7, w.start) : null), [w, byId])
  const worked = heat ? MUSCLES.filter((m) => heat.muscles[m].sets > 0).sort((a, b) => heat.muscles[b].sets - heat.muscles[a].sets) : []

  const results = useMemo(() => (w ? buildShareData(w, events, byId, worked.map((m) => MUSCLE_IT[m])) : undefined), [w, events, byId, heat]) // eslint-disable-line react-hooks/exhaustive-deps

  // dati dei grafici di fine allenamento
  const charts = useMemo(() => {
    if (!w) return null
    const name = (exId: string) => exName(byId[exId])
    const flat = w.exercises.flatMap((e, ei) => e.sets.filter(isValidSet).map((s) => ({ s, exId: e.exId, ei })))
    const vol = w.exercises.map((e, i) => {
      const v = Math.round(e.sets.reduce((a, s) => a + setVolume(s), 0))
      return { label: String(i + 1), value: v, tip: `${name(e.exId)} · ${fmtN(v)} kg` }
    })
    // i grafici di ripetizioni e massimale riguardano solo le serie a ripetizioni
    const counted = flat.filter((f) => (f.s.reps ?? 0) > 0)
    const reps = counted.map((f, i) => ({ label: String(i + 1), value: f.s.reps ?? 0, tip: `${name(f.exId)} · ${fmtN(f.s.kg ?? 0, 1)} kg × ${f.s.reps}` }))
    const hasRpe = counted.some((f) => f.s.rpe != null)
    const eff = counted
      .map((f, i) => {
        if (hasRpe) return f.s.rpe == null ? null : { label: String(i + 1), value: f.s.rpe, tip: `${name(f.exId)} · RPE ${fmtN(f.s.rpe, 1)}` }
        // senza RPE: intensità = carico rispetto al massimale stimato più alto dell'esercizio
        const top = Math.max(historyBests(workouts, f.exId, w.id).e1rm, ...counted.filter((x) => x.exId === f.exId).map((x) => e1rm(x.s.kg, x.s.reps) ?? 0))
        const pct = top > 0 ? Math.min(100, Math.round(((f.s.kg ?? 0) / top) * 100)) : 0
        return { label: String(i + 1), value: pct, tip: `${name(f.exId)} · ${pct}% del massimale` }
      })
      .filter((x): x is { label: string; value: number; tip: string } => !!x)
    // ritmo: volume accumulato nel tempo (serie con orario) oppure per numero di serie
    const timed = flat.filter((f) => f.s.at).sort((a, b) => a.s.at! - b.s.at!)
    let cum = 0
    const pace =
      timed.length >= 2
        ? timed.map((f) => {
            cum += setVolume(f.s)
            const min = Math.max(0, Math.round((f.s.at! - w.start) / 60000))
            return { label: `${min}'`, value: Math.round(cum), tip: `${min} min · ${fmtN(cum)} kg` }
          })
        : flat.map((f, i) => {
            cum += setVolume(f.s)
            return { label: String(i + 1), value: Math.round(cum), tip: `serie ${i + 1} · ${fmtN(cum)} kg` }
          })
    const mins = Math.max(1, ((w.end ?? w.start) - w.start) / 60000)
    return { vol, reps, eff, hasRpe, pace, counted: counted.length, timed: timed.length >= 2, perMin: wVolume(w) / mins, setsPerH: (wSets(w) / mins) * 60 }
  }, [w, byId, workouts])

  if (!w) return <Header title="Allenamento" />
  if (w.activity) return <ActivityDetail w={w} />
  const data = results!

  const photos = w.photos ?? []
  const store = useStore.getState
  const work = timedWork(w, weight)

  const repeat = () => {
    const st = store()
    if (st.active) return nav.push(<ActiveWorkout />)
    st.startWorkout(
      { id: w.routineId ?? '', name: w.name, color: '#4f8cff', icon: w.icon, exercises: asRoutine(w) },
      (exId) => lastSetsFor(st.workouts, exId),
    )
    nav.pop()
    nav.push(<ActiveWorkout />)
  }
  const saveRoutine = () => {
    store().saveRoutine({
      id: uid(),
      name: w.name,
      icon: w.icon,
      color: ['#ff6b5a', '#4f8cff', '#2fd27a', '#ffa53d', '#d65cff'][Math.floor(Math.random() * 5)],
      exercises: asRoutine(w),
    })
    setSaved(true)
    setAskRoutine(false)
    success()
  }

  const fxOf = (p: string) => w.photoFx?.[photoKey(p)]
  /** scrive le foto e, per ognuna, i risultati che devono comparirci sopra */
  const savePhotos = (list: { photo: string; fx: PhotoStat[] | null }[]) =>
    store().updateWorkout(w.id, {
      photos: list.map((p) => p.photo),
      photoFx: Object.fromEntries(list.flatMap((p) => (p.fx ? [[photoKey(p.photo), p.fx] as const] : []))),
    })
  const current = () => photos.map((photo) => ({ photo, fx: fxOf(photo) ?? null }))

  const tabs: { v: Tab; label: string }[] = [
    { v: 'vol', label: 'Volume' },
    { v: 'reps', label: 'Rip.' },
    { v: 'eff', label: 'Sforzo' },
    { v: 'pace', label: 'Ritmo' },
  ]

  return (
    <div className="min-h-full pb-10">
      <Header
        title={fresh ? 'Completato' : fmtDay(dayKey(w.start))}
        right={<IconBtn icon={Pencil} label="Modifica" onClick={() => nav.push(<WorkoutEditor id={w.id} />)} />}
      />
      <div className="px-5">
        {fresh && (
          <div className="anim-pop mt-2 flex justify-center">
            <BicepsFlexed size={52} strokeWidth={1.75} />
          </div>
        )}
        <h1 className="mt-2 text-[28px] font-bold tracking-tight">{w.name}</h1>
        <div className="text-[14px] text-mute">{fmtDay(dayKey(w.start))}</div>

        <div className="stagger">
          <div className="mt-5 grid grid-cols-2 gap-2">
            {[
              { l: 'Durata', v: fmtMin((w.end ?? w.start) - w.start) },
              // senza pesi il volume sarebbe zero: si mostrano la distanza o il tempo di lavoro
              wVolume(w) > 0 || !work.sec
                ? { l: 'Volume', v: `${fmtN(wVolume(w))} kg` }
                : work.km > 0
                  ? { l: 'Distanza', v: `${fmtN(work.km, 2)} km` }
                  : { l: 'Tempo attivo', v: fmtSec(work.sec) },
              { l: 'Serie', v: String(wSets(w)) },
              { l: w.kcal != null ? 'Calorie' : 'Calorie stimate', v: `${fmtN(workoutKcal(w, weight))} kcal`, on: () => setKcalOpen(true) },
            ].map((s) => (
              <Card key={s.l} className="relative !p-3.5" onClick={s.on}>
                <div className="num text-[18px] font-semibold">{s.v}</div>
                <div className="text-[12px] text-mute">{s.l}</div>
                {s.on && <Pencil size={13} className="absolute top-3.5 right-3.5 text-dim" />}
              </Card>
            ))}
          </div>

          {/* record */}
          {prs.size > 0 && (
            <div className="mt-3 flex gap-3 rounded-3xl bg-[#ffd60a]/12 p-4">
              <Trophy size={24} className="trophy-in shrink-0 text-[#ffd60a]" fill="currentColor" />
              <div className="min-w-0">
                <div className="text-[14.5px] font-semibold">
                  {prs.size} {prs.size === 1 ? 'nuovo record' : 'nuovi record'}
                </div>
                {events.map((e) => (
                  <div key={e.exId} className="truncate text-[12.5px] text-mute">
                    {exName(byId[e.exId])} · {e.kinds.map((k) => PR_LABEL[k][0].toLowerCase() + PR_LABEL[k].slice(1)).join(', ')}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* foto */}
          <div>
            {photos.length > 0 && (
              <div className="no-scrollbar -mx-5 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5">
                {photos.map((p, i) => (
                  <button
                    key={i}
                    onClick={() => setView(i)}
                    aria-label={`Foto ${i + 1} di ${photos.length}`}
                    className={cx('press shrink-0 snap-center self-start overflow-hidden rounded-3xl bg-s2', photos.length > 1 ? 'w-[86%]' : 'w-full')}
                  >
                    <Photo photo={p} data={data} show={fxOf(p)} className="max-h-[70vh] w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
            {photos.length < MAX_PHOTOS && (
              <button
                onClick={() => setAdding(true)}
                className="press mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line py-3.5 text-[13.5px] font-medium text-mute"
              >
                <Camera size={19} /> Aggiungi foto
                <span className="num text-dim">
                  {photos.length}/{MAX_PHOTOS}
                </span>
              </button>
            )}
            {adding && (
              <AddPhoto room={MAX_PHOTOS - photos.length} results={data} onClose={() => setAdding(false)} onAdd={(list) => savePhotos([...current(), ...list].slice(0, MAX_PHOTOS))} />
            )}
          </div>

          {/* grafici */}
          {charts && charts.counted > 0 && (
            <div>
              <SectionTitle>Analisi</SectionTitle>
              <Card>
                <Segmented value={tab} onChange={setTab} options={tabs} />
                <div className="mt-4">
                  {tab === 'vol' && (
                    <>
                      <div className="mb-1 text-[12.5px] text-mute">Volume per esercizio (kg)</div>
                      <Chart id="wd-vol" data={charts.vol} height={150} />
                    </>
                  )}
                  {tab === 'reps' && (
                    <>
                      <div className="mb-1 text-[12.5px] text-mute">Ripetizioni, serie per serie</div>
                      <Chart id="wd-reps" data={charts.reps} kinds={['bar', 'line']} height={150} />
                    </>
                  )}
                  {tab === 'eff' && (
                    <>
                      <div className="mb-1 text-[12.5px] text-mute">{charts.hasRpe ? 'Sforzo percepito (RPE)' : 'Intensità: % del massimale stimato'}</div>
                      {charts.eff.length ? <Chart id="wd-eff" data={charts.eff} kinds={['bar', 'line']} height={150} /> : <div className="py-8 text-center text-[13px] text-dim">Nessuna serie completata</div>}
                    </>
                  )}
                  {tab === 'pace' && (
                    <>
                      <div className="mb-1 flex items-baseline justify-between text-[12.5px] text-mute">
                        <span>{charts.timed ? 'Volume accumulato nel tempo (kg)' : 'Volume accumulato per serie (kg)'}</span>
                      </div>
                      <Chart id="wd-pace" data={charts.pace} kinds={['area', 'line']} def="area" height={150} />
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div className="rounded-2xl bg-s3 px-3 py-2">
                          <div className="num text-[17px] font-semibold">{fmtN(charts.perMin, 1)} kg/min</div>
                          <div className="text-[11.5px] text-mute">Ritmo di lavoro</div>
                        </div>
                        <div className="rounded-2xl bg-s3 px-3 py-2">
                          <div className="num text-[17px] font-semibold">{fmtN(charts.setsPerH, 1)}</div>
                          <div className="text-[11.5px] text-mute">Serie all’ora</div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </Card>
            </div>
          )}

          {/* muscoli coinvolti */}
          {heat && worked.length > 0 && (
            <Card className="mt-3">
              <MuscleMap data={heat} />
              <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
                {worked.map((m) => (
                  <span key={m} className="flex items-center gap-1.5 text-[12px] text-mute">
                    <span className="h-2 w-2 rounded-full" style={{ background: heat.muscles[m].fill }} />
                    {MUSCLE_IT[m]} {fmtN(heat.muscles[m].sets, 1)}
                  </span>
                ))}
              </div>
            </Card>
          )}

          <div className="mt-5 flex flex-col gap-2">
            {w.exercises.map((e) => {
              const ex = byId[e.exId]
              const b = bestSet(e)
              return (
                <Card key={e.id} onClick={() => nav.push(<ExerciseDetail id={e.exId} />)}>
                  <div className="flex items-center gap-3">
                    <ExThumb ex={ex} size={64} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 truncate text-[15px] font-semibold">
                        {exName(ex)}
                        {prs.has(e.exId) && <Trophy size={14} className="shrink-0 text-[#ffd60a]" fill="currentColor" />}
                      </div>
                      <div className="num text-[12px] text-mute">
                        {e.sets.length} serie{b ? ` · migliore ${fmtN(b.kg, 1)}×${b.reps}` : ''}
                        {trackOf(e.exId) === 'count' && ` · migliore ${Math.max(0, ...e.sets.map((s) => s.reps ?? 0))} rip.`}
                        {e.sets.some((s) => s.sec) && ` · ${fmtSec(e.sets.reduce((a, s) => a + (s.sec ?? 0), 0))} in tutto`}
                      </div>
                    </div>
                  </div>
                  <div className="num mt-2 flex flex-wrap gap-1.5">
                    {e.sets.map((s) => (
                      <span key={s.id} className="rounded-lg bg-s3 px-2 py-1 text-[12px]">
                        {trackOf(e.exId) === 'reps' ? `${fmtN(s.kg ?? 0, 1)}×${s.reps}` : setText(trackOf(e.exId), s)}
                      </span>
                    ))}
                  </div>
                </Card>
              )
            })}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          <Btn icon={Repeat} className="!gap-1.5 !px-2 !text-[14px]" onClick={repeat}>
            Ripeti
          </Btn>
          <Btn icon={saved ? Check : Bookmark} variant="dark" className="!gap-1.5 !px-2 !text-[14px]" onClick={() => setAskRoutine(true)} disabled={saved}>
            {saved ? 'Salvata' : 'Routine'}
          </Btn>
          <Btn icon={Share2} variant="dark" className="!gap-1.5 !px-2 !text-[14px]" onClick={() => { tap(); setShareOpen(true) }}>
            Condividi
          </Btn>
        </div>
        {fresh && (
          <Btn className="mt-3 w-full" onClick={nav.pop}>
            Fine
          </Btn>
        )}
      </div>

      <KcalSheet w={w} open={kcalOpen} onClose={() => setKcalOpen(false)} />

      {/* conferma routine */}
      <Sheet open={askRoutine} onClose={() => setAskRoutine(false)}>
        <div className="py-2 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-s2 text-white">
            <Bookmark size={28} />
          </span>
          <div className="mt-2 text-[20px] font-bold">Salvare come routine?</div>
          <div className="mt-1 text-[14px] text-mute">
            «{w.name}» con {w.exercises.length} {w.exercises.length === 1 ? 'esercizio' : 'esercizi'} comparirà tra i tuoi allenamenti.
          </div>
          <Btn className="mt-6 w-full" onClick={saveRoutine}>
            Salva routine
          </Btn>
          <Btn variant="dark" className="mt-2 w-full" onClick={() => setAskRoutine(false)}>
            Annulla
          </Btn>
        </div>
      </Sheet>

      {/* foto a tutto schermo */}
      {view != null && editing == null && photos[view] && (
        <Viewer
          photo={photos[view]}
          data={data}
          show={fxOf(photos[view])}
          onClose={() => setView(null)}
          onEdit={() => setEditing(view)}
          onDelete={() =>
            confirmDelete({
              title: 'Eliminare la foto?',
              onOk: () => {
                savePhotos(current().filter((_, i) => i !== view))
                setView(null)
              },
            })
          }
        />
      )}
      {editing != null && photos[editing] && (
        <PhotoStudio
          source={photos[editing]}
          results={data}
          initial={fxOf(photos[editing])}
          onClose={() => setEditing(null)}
          onSave={(p) => {
            savePhotos(current().map((x, i) => (i === editing ? p : x)))
            setEditing(null)
          }}
        />
      )}

      {shareOpen && <ShareSheet data={data} onClose={() => setShareOpen(false)} accent={accent} w={w} byId={byId} />}
    </div>
  )
}

/** un allenamento ripetuto o salvato come routine: stesse serie, con gli obiettivi della prima */
const asRoutine = (w: Workout) =>
  w.exercises.map((e) => ({ exId: e.exId, sets: e.sets.length, reps: e.sets[0]?.reps ?? 10, sec: e.sets[0]?.sec ?? undefined, km: e.sets[0]?.km ?? undefined, rest: e.rest }))

/** i risultati di un allenamento, per l'immagine da condividere e per le scritte sulle foto */
function buildShareData(w: Workout, prs: PREvent[], byId: Record<string, Exercise>, worked: string[]): ShareData {
  return {
    name: w.name,
    date: fmtDay(dayKey(w.start)),
    duration: fmtMin((w.end ?? w.start) - w.start),
    volume: workText(w),
    sets: wSets(w),
    exercises: w.exercises.map((e) => {
      const b = bestSet(e)
      const measure = kindOf(e.exId).measure
      const longest = [...e.sets].sort((a, c) => (c.km ?? 0) - (a.km ?? 0) || (c.sec ?? 0) - (a.sec ?? 0))[0]
      const most = Math.max(0, ...e.sets.map((s) => s.reps ?? 0))
      const best =
        measure !== 'reps' ? (longest ? setText(measure, longest) : '–') : b ? (b.kg ? `${fmtN(b.kg, 1)} kg × ${b.reps}` : `${b.reps} rip.`) : most ? `${most} rip.` : '–'
      return { name: exName(byId[e.exId]), best, sets: e.sets.length, pr: prs.some((p) => p.exId === e.exId) }
    }),
    records: prs.map((p) => ({ name: exName(byId[p.exId]), what: p.kinds.map((k) => PR_LABEL[k].toLowerCase()).join(', ') })),
    muscles: worked,
    photos: w.photos ?? [],
  }
}

/** una foto con sopra i risultati scelti, se ce ne sono */
function usePhoto(photo: string, data: ShareData, show?: PhotoStat[]) {
  const [url, setUrl] = useState(photo)
  useEffect(() => {
    let live = true
    setUrl(photo)
    if (show?.length) void composePhoto(photo, data, show).then((c) => live && setUrl(c.toDataURL('image/jpeg', 0.85))).catch(() => {})
    return () => {
      live = false
    }
  }, [photo, data, show])
  return url
}

function Photo({ photo, data, show, className }: { photo: string; data: ShareData; show?: PhotoStat[]; className: string }) {
  return <img src={usePhoto(photo, data, show)} alt="" className={className} />
}

/** foto a tutto schermo, con modifica, condivisione ed eliminazione */
function Viewer({ photo, data, show, onEdit, onDelete, onClose }: { photo: string; data: ShareData; show?: PhotoStat[]; onEdit: () => void; onDelete: () => void; onClose: () => void }) {
  const nav = useNav()
  const url = usePhoto(photo, data, show)
  useEffect(() => nav.onBack(() => (onClose(), true)), [nav, onClose])
  const share = async () => {
    try {
      const c = await composePhoto(photo, data, show ?? [])
      await saveCanvasImage(c, 'flex-foto.jpg')
    } catch {
      /* condivisione annullata */
    }
  }
  const action = 'press flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#fff]/15 py-3 text-[14px] font-semibold'
  return (
    <div className="anim-fade fixed inset-0 z-[80] mx-auto flex max-w-[480px] flex-col bg-[#000] text-[#fff]">
      <div className="pt-safe flex justify-end px-4 pt-3">
        <button aria-label="Chiudi" onClick={onClose} className="press flex h-10 w-10 items-center justify-center rounded-full bg-[#fff]/15">
          <X size={20} />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-3">
        <img src={url} alt="" className="max-h-full max-w-full rounded-2xl object-contain" />
      </div>
      <div className="pb-safe">
        <div className="flex gap-2 px-4 pb-4">
          <button onClick={onEdit} className={action}>
            <Pencil size={17} /> Modifica
          </button>
          <button onClick={share} className={action}>
            <Share2 size={17} /> Condividi
          </button>
          <button aria-label="Elimina foto" onClick={onDelete} className="press flex items-center justify-center rounded-2xl bg-down/25 px-4 text-down">
            <Trash2 size={18} />
          </button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------ condivisione come immagine ------------------------------ */

function ShareSheet({ onClose, accent, w, byId, data }: { onClose: () => void; accent: string; w: Workout; byId: Record<string, Exercise>; data: ShareData }) {
  const photos = w.photos ?? []
  const [o, setO] = useState<ShareOpts>({ format: 'story', bg: photos.length ? 'foto' : 'nero', photo: 0, showExercises: true, showRecords: true, showMuscles: true, accent })
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const cv = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    let live = true
    const t = setTimeout(() => {
      void renderWorkoutImage(data, o).then((c) => {
        if (!live) return
        cv.current = c
        setUrl(c.toDataURL('image/jpeg', 0.8))
      })
    }, 120)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [data, o])

  // riepilogo in puro testo per WhatsApp, Telegram, Note o Keep
  const [copied, setCopied] = useState(false)
  const sendText = async () => {
    const lines = [`${w.name} · ${data.date}`, `Durata ${data.duration} · ${data.volume} · ${data.sets} serie`]
    for (const e of w.exercises) {
      lines.push('', exName(byId[e.exId]))
      const measure = trackOf(e.exId)
      e.sets.forEach((s, i) => {
        const value = measure !== 'reps' ? setText(measure, s) : `${s.kg ? `${fmtN(s.kg, 1)} kg × ` : ''}${s.reps ?? 0}${s.kg ? '' : ' rip.'}`
        lines.push(`  ${s.type === 'w' ? 'R' : i + 1}. ${value}${s.side ? ` (${s.side === 'sx' ? 'sinistro' : 'destro'})` : ''}${s.rpe != null ? ` · RPE ${fmtN(s.rpe, 1)}` : ''}`)
      })
    }
    if (data.records.length) lines.push('', 'Record: ' + data.records.map((r) => `${r.name} (${r.what})`).join(', '))
    lines.push('', 'Flex')
    const r = await shareText(w.name, lines.join('\n'))
    if (r === 'copied') setCopied(true)
  }

  const send = async () => {
    if (!cv.current) return
    setBusy(true)
    try {
      await saveCanvasImage(cv.current, `flex-${dayKey(w.start)}.${o.bg === 'foto' ? 'jpg' : 'png'}`)
      success()
    } catch {
      /* condivisione annullata */
    }
    setBusy(false)
  }

  return (
    <Sheet open onClose={onClose} title="Condividi" full>
      <div className="flex justify-center">
        <div className="overflow-hidden rounded-2xl bg-s2" style={{ width: o.format === 'story' ? 190 : 260, aspectRatio: o.format === 'story' ? '9 / 16' : '1 / 1' }}>
          {url && <img src={url} alt="Anteprima" className="h-full w-full object-cover" />}
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-3">
        <Segmented
          value={o.format}
          onChange={(format) => setO({ ...o, format })}
          options={[
            { v: 'story', label: 'Storia 9:16' },
            { v: 'square', label: 'Quadrata' },
          ]}
        />
        <div>
          <div className="mb-1.5 text-[12.5px] font-medium text-mute">Sfondo</div>
          <Segmented
            value={o.bg}
            onChange={(bg) => setO({ ...o, bg })}
            options={[
              { v: 'nero', label: 'Nero' },
              { v: 'colore', label: 'Colore' },
              ...(photos.length ? [{ v: 'foto' as const, label: 'Foto' }] : []),
            ]}
          />
          {o.bg === 'foto' && photos.length > 1 && (
            <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
              {photos.map((p, i) => (
                <button key={i} onClick={() => setO({ ...o, photo: i })} className={cx('h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2', o.photo === i ? 'border-white' : 'border-transparent')}>
                  <img src={p} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
        {(
          [
            ['showExercises', 'Esercizi'],
            ['showRecords', 'Record'],
            ['showMuscles', 'Muscoli'],
          ] as const
        ).map(([k, label]) => (
          <div key={k} className="flex items-center justify-between">
            <span className="text-[15px] font-medium">{label}</span>
            <Toggle on={o[k]} onChange={(v) => setO({ ...o, [k]: v })} label={label} />
          </div>
        ))}
      </div>
      <Btn icon={Share2} className="mt-5 w-full" disabled={!url || busy} onClick={send}>
        Condividi immagine
      </Btn>
      <Btn variant="dark" icon={FileText} className="mt-2 w-full" onClick={sendText}>
        {copied ? 'Testo copiato' : 'Condividi come testo'}
      </Btn>
    </Sheet>
  )
}
