import { Camera, CalendarDays, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNav } from '../nav'
import { makeSet, useStore } from '../store'
import { exName, useExDB } from '../lib/exercises'
import { kindOf, startingSets, type Measure } from '../lib/measure'
import TimeInput from '../ui/TimeInput'
import { dayKey, fmtDay, uid, fmtFrom } from '../lib/calc'
import { photoToJpeg } from '../lib/files'
import { SET_TYPE_UI } from '../lib/training'
import { success, tap } from '../lib/native'
import type { SetType, WExercise, Workout, WSet } from '../lib/types'
import { ExThumb } from '../ui/exercise'
import ExerciseDetail from './ExerciseDetail'
import Sortable, { moved } from '../ui/Sortable'
import { TimeField } from '../ui/extras'
import { iconOfWorkout, WorkoutIconPicker } from '../ui/workout-icons'
import { Btn, ConfirmSheet, cx, Header, NumField, NumInput, SectionTitle } from '../ui/kit'
import { confirmDelete } from '../ui/confirm'
import ExercisePicker from './ExercisePicker'

export const MAX_PHOTOS = 5
const TYPES: SetType[] = ['n', 'w', 'd', 'f']
const hhmm = (t: number) => {
  const d = new Date(t)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** colonne delle serie: numero, valori, lato (non per le distanze), elimina */
const COLS: Record<Measure, string> = {
  reps: 'grid-cols-[40px_1fr_1fr_40px_36px]',
  time: 'grid-cols-[40px_1fr_40px_36px]',
  load: 'grid-cols-[40px_1fr_1fr_40px_36px]',
  distance: 'grid-cols-[40px_1fr_1fr_36px]',
}
const FIELD = 'h-9 w-full min-w-0 rounded-lg !bg-s3 text-center text-[15px] font-semibold'

/** una serie si salva se ha il suo valore: ripetizioni (anche quelle di prima), oppure tempo o distanza */
const filled = (measure: Measure, s: WSet) => (s.reps ?? 0) > 0 || (measure !== 'reps' && ((s.sec ?? 0) > 0 || (measure === 'distance' && (s.km ?? 0) > 0)))

/** Modifica di un allenamento già salvato: nome, data, foto, esercizi e serie */
export default function WorkoutEditor({ id }: { id: string }) {
  const nav = useNav()
  const original = useStore((s) => s.workouts.find((w) => w.id === id))
  const routines = useStore((s) => s.routines)
  const byId = useExDB((s) => s.byId)
  const [w, setW] = useState<Workout | undefined>(() => original && structuredClone(original))
  const [dirty, setDirty] = useState(false)
  const [ask, setAsk] = useState<'delete' | 'leave' | null>(null)
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  const edit = (fn: (x: Workout) => Workout) => {
    setDirty(true)
    setW((x) => x && fn(x))
  }

  // il tasto indietro di Android chiede conferma se ci sono modifiche (solo se questa schermata è in primo piano)
  const myDepth = useRef(nav.depth)
  const depth = useRef(nav.depth)
  depth.current = nav.depth
  useEffect(() => {
    if (!dirty) return
    return nav.onBack(() => {
      if (depth.current !== myDepth.current) return false
      setAsk('leave')
      return true
    })
  }, [dirty, nav.onBack])

  if (!w) return <Header title="Modifica" />

  const photos = w.photos ?? []
  const minutes = Math.max(1, Math.round(((w.end ?? w.start) - w.start) / 60000))
  const upEx = (exId: string, fn: (e: WExercise) => WExercise) => edit((x) => ({ ...x, exercises: x.exercises.map((e) => (e.id === exId ? fn(e) : e)) }))
  const upSet = (exId: string, setId: string, patch: Partial<WSet>) => upEx(exId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }))
  const move = (date: string, time: string) => {
    const start = new Date(`${date}T${time}:00`).getTime()
    if (!Number.isFinite(start) || start > Date.now()) return
    edit((x) => {
      const shift = start - x.start
      return {
        ...x,
        start,
        end: (x.end ?? x.start) + shift,
        exercises: x.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => (s.at ? { ...s, at: s.at + shift } : s)) })),
      }
    })
  }

  const addExercises = (ids: string[]) =>
    edit((x) => ({ ...x, exercises: [...x.exercises, ...ids.map((exId) => ({ id: uid(), exId, sets: Array.from({ length: startingSets(kindOf(exId)) }, () => makeSet()) }))] }))

  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    try {
      const added: string[] = []
      for (const f of Array.from(files).slice(0, MAX_PHOTOS - photos.length)) added.push(await photoToJpeg(f))
      if (added.length) edit((x) => ({ ...x, photos: [...(x.photos ?? []), ...added].slice(0, MAX_PHOTOS) }))
    } catch {
      /* foto non leggibile: si ignora */
    }
    setBusy(false)
  }

  // si salvano solo le serie compilate
  const cleaned = w.exercises
    .map((e) => {
      const measure = kindOf(e.exId).measure
      return { ...e, sets: e.sets.filter((s) => filled(measure, s)).map((s) => ({ ...s, kg: measure === 'reps' || measure === 'load' || s.reps ? (s.kg ?? 0) : null, done: true })) }
    })
    .filter((e) => e.sets.length)

  const save = () => {
    useStore.getState().editWorkout({ ...w, name: w.name.trim() || 'Allenamento', exercises: cleaned })
    success()
    nav.pop()
  }
  const remove = () => {
    useStore.getState().deleteWorkout(w.id)
    nav.pop() // editor
    nav.pop() // dettaglio
  }

  return (
    <div className="min-h-full pb-12">
      <Header
        title="Modifica"
        onBack={() => (dirty ? setAsk('leave') : nav.pop())}
        right={
          <div className="flex items-center gap-1.5">
            <button aria-label="Elimina allenamento" onClick={() => setAsk('delete')} className="press flex h-9 w-9 items-center justify-center rounded-full bg-down/15 text-down">
              <Trash2 size={17} />
            </button>
            <button onClick={save} disabled={!cleaned.length} className="press h-9 rounded-full bg-accent px-4 text-[14px] font-semibold text-on-accent disabled:opacity-40">
              Salva
            </button>
          </div>
        }
      />
      <div className="px-5">
        <input
          value={w.name}
          onChange={(e) => edit((x) => ({ ...x, name: e.target.value }))}
          placeholder="Nome"
          className="mt-2 w-full bg-transparent text-[26px] font-bold tracking-tight outline-none placeholder:text-dim"
        />

        <div className="mt-3 flex items-center gap-2">
          <label className="relative flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-2xl bg-s2 px-4">
            <CalendarDays size={17} className="text-mute" />
            <span className="truncate text-[15px] font-semibold">{fmtDay(dayKey(w.start))}</span>
            <input
              type="date"
              aria-label="Data"
              max={dayKey()}
              value={dayKey(w.start)}
              onChange={(e) => e.target.value && move(e.target.value, hhmm(w.start))}
              onClick={(e) => e.currentTarget.showPicker?.()}
              className="absolute inset-0 h-full w-full opacity-0"
            />
          </label>
          <TimeField value={hhmm(w.start)} title="Ora di inizio" onChange={(t) => move(dayKey(w.start), t)} className="!h-12 !rounded-2xl !bg-s2 !px-4 !text-[15px]" />
        </div>
        <div className="mt-2">
          <div className="mb-1 px-1 text-[12px] text-mute">Durata</div>
          <NumField int min={1} max={600} value={minutes} onChange={(v) => v && edit((x) => ({ ...x, end: x.start + v * 60000 }))} suffix="min" />
        </div>

        <SectionTitle>Icona</SectionTitle>
        <WorkoutIconPicker value={iconOfWorkout(w, routines)} onChange={(icon) => edit((x) => ({ ...x, icon }))} />

        <SectionTitle>Foto</SectionTitle>
        <div className="grid grid-cols-2 gap-2.5">
          {photos.map((p, i) => (
            <div key={i} className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-s2">
              <img src={p} alt="" className="h-full w-full object-cover" />
              <button
                aria-label="Rimuovi foto"
                onClick={() => confirmDelete({ title: 'Eliminare la foto?', onOk: () => edit((x) => ({ ...x, photos: (x.photos ?? []).filter((_, j) => j !== i) })) })}
                className="press absolute top-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#000]/70 text-[#fff]"
              >
                <X size={17} />
              </button>
            </div>
          ))}
          {photos.length < MAX_PHOTOS && (
            <button
              onClick={() => file.current?.click()}
              disabled={busy}
              className={cx('press flex flex-col items-center justify-center gap-1.5 rounded-3xl border border-dashed border-line text-mute disabled:opacity-40', photos.length ? 'aspect-[4/5]' : 'col-span-2 h-28')}
            >
              <Camera size={22} />
              <span className="text-[12.5px] font-medium">Aggiungi foto</span>
            </button>
          )}
        </div>
        <input
          ref={file}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => void addPhotos(e.target.files).then(() => { if (file.current) file.current.value = '' })}
        />

        <SectionTitle>Esercizi</SectionTitle>
        <Sortable
          items={w.exercises}
          keyOf={(e) => e.id}
          onReorder={(from, to) => edit((x) => ({ ...x, exercises: moved(x.exercises, from, to) }))}
          className="mb-3 flex flex-col gap-3"
        >
        {(e, _, { compact, lifted, handle }) => {
          const measure = kindOf(e.exId).measure
          let n = 0
          return (
            <div className={cx('rounded-3xl bg-s2 p-3', lifted && 'shadow-2xl ring-1 ring-accent')}>
              <div className="flex items-center gap-3" {...handle()}>
                <button aria-label={`Scheda di ${exName(byId[e.exId])}`} onClick={() => nav.push(<ExerciseDetail id={e.exId} />)} className="press">
                  <ExThumb ex={byId[e.exId]} size={44} />
                </button>
                <div onClick={() => nav.push(<ExerciseDetail id={e.exId} />)} className="min-w-0 flex-1 text-[15.5px] leading-snug font-semibold break-words">{exName(byId[e.exId])}</div>
                <button
                  aria-label="Rimuovi esercizio"
                  onClick={() => confirmDelete({ title: 'Rimuovere l’esercizio?', sub: exName(byId[e.exId]), action: 'Rimuovi', onOk: () => edit((x) => ({ ...x, exercises: x.exercises.filter((y) => y.id !== e.id) })) })}
                  className="press flex h-9 w-9 items-center justify-center rounded-full text-mute"
                >
                  <X size={18} />
                </button>
              </div>
              {!compact && (
              <>
              <div className={cx('mt-2 grid items-center gap-x-2 text-[11px] font-medium text-dim uppercase', COLS[measure])}>
                <span className="text-center">Serie</span>
                {(measure === 'reps' || measure === 'load') && <span className="text-center">kg</span>}
                {measure === 'distance' && <span className="text-center">km</span>}
                <span className="text-center">{measure === 'reps' ? 'Rip' : 'Tempo'}</span>
                {measure !== 'distance' && <span className="text-center">Lato</span>}
                <span />
              </div>
              {e.sets.map((s) => {
                const ui = SET_TYPE_UI[s.type]
                const label = s.type === 'n' ? String(++n) : ui.short
                return (
                  <div key={s.id} className={cx('mt-1.5 grid items-center gap-x-2', COLS[measure])}>
                    <button
                      aria-label={`Tipo di serie: ${ui.long}. Tocca per cambiare`}
                      onClick={() => {
                        tap()
                        upSet(e.id, s.id, { type: TYPES[(TYPES.indexOf(s.type) + 1) % TYPES.length] })
                      }}
                      className="num h-9 rounded-lg bg-s3 text-[14px] font-bold"
                      style={{ color: ui.color }}
                    >
                      {label}
                    </button>
                    {(measure === 'reps' || measure === 'load') && <NumInput optional value={s.kg} onChange={(kg) => upSet(e.id, s.id, { kg })} placeholder="0" className={FIELD} />}
                    {measure === 'distance' && <NumInput optional value={s.km} onChange={(km) => upSet(e.id, s.id, { km })} placeholder="0" className={FIELD} />}
                    {measure === 'reps' ? (
                      <NumInput optional int value={s.reps} onChange={(reps) => upSet(e.id, s.id, { reps })} placeholder="0" className={FIELD} />
                    ) : (
                      <TimeInput value={s.sec} unit={measure === 'distance' ? 'min' : 'sec'} placeholder={s.reps ? `${s.reps} rip.` : '0:00'} onChange={(sec) => upSet(e.id, s.id, { sec })} className={cx(FIELD, 'num outline-none')} />
                    )}
                    {measure !== 'distance' && <button
                      aria-label={`Lato: ${s.side === 'sx' ? 'sinistro' : s.side === 'dx' ? 'destro' : 'entrambi'}. Tocca per cambiare`}
                      onClick={() => {
                        tap()
                        upSet(e.id, s.id, { side: s.side === 'sx' ? 'dx' : s.side === 'dx' ? undefined : 'sx' })
                      }}
                      className={cx('h-9 rounded-lg bg-s3 text-[13px] font-semibold', !s.side && 'text-dim')}
                    >
                      {s.side === 'sx' ? 'Sx' : s.side === 'dx' ? 'Dx' : '–'}
                    </button>}
                    <button
                      aria-label="Elimina serie"
                      onClick={() => confirmDelete({ title: 'Eliminare la serie?', onOk: () => upEx(e.id, (x) => ({ ...x, sets: x.sets.filter((y) => y.id !== s.id) })) })}
                      className="press flex h-9 w-9 items-center justify-center rounded-lg text-dim"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )
              })}
              <button
                onClick={() => {
                  tap()
                  const last = e.sets[e.sets.length - 1]
                  upEx(e.id, (x) => ({ ...x, sets: [...x.sets, { ...makeSet(last?.kg ?? null, last?.reps ?? null), sec: last?.sec ?? null, km: last?.km ?? null, done: true }] }))
                }}
                className="press mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-s3 py-2.5 text-[13px] font-semibold"
              >
                <Plus size={16} /> Serie
              </button>
              </>
              )}
            </div>
          )
        }}
        </Sortable>
        <div className="mb-2 px-1 text-[11.5px] text-dim">Tocca il numero della serie per cambiarne il tipo (R riscaldamento, D drop set, C cedimento) e «Lato» per gli esercizi con un arto alla volta. Le serie vuote non vengono salvate.</div>
        <Btn variant="dark" icon={Plus} className="w-full" onClick={() => nav.push(<ExercisePicker onPick={addExercises} />)}>
          Aggiungi esercizio
        </Btn>
        <Btn className="mt-3 w-full" disabled={!cleaned.length} onClick={save}>
          Salva modifiche
        </Btn>
        {!cleaned.length && <div className="mt-2 text-center text-[12.5px] text-mute">Serve almeno una serie. Per togliere tutto, elimina l’allenamento.</div>}
      </div>

      <ConfirmSheet
        open={ask === 'delete'}
        onClose={() => setAsk(null)}
        onConfirm={remove}
        icon={Trash2}
        title="Eliminare l’allenamento?"
        sub={`«${w.name}» ${fmtFrom('del', dayKey(w.start))} verrà eliminato. L’operazione non è reversibile.`}
        action="Elimina"
      />
      <ConfirmSheet
        open={ask === 'leave'}
        onClose={() => setAsk(null)}
        onConfirm={nav.pop}
        icon={X}
        title="Uscire senza salvare?"
        sub="Le modifiche andranno perse."
        action="Esci"
      />
    </div>
  )
}
