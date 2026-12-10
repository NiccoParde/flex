import { HeartPulse, Minus, Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { useNav } from '../nav'
import { currentWeight, useStore } from '../store'
import { exName, useExDB } from '../lib/exercises'
import { fmtN, uid } from '../lib/calc'
import { defaultTarget, kindOf, routineEstimate } from '../lib/measure'
import TimeInput from '../ui/TimeInput'
import Sortable, { moved } from '../ui/Sortable'
import { ExerciseRest } from '../ui/RestPicker'
import type { Routine } from '../lib/types'
import { Btn, cx, Header, IconBtn, NumInput } from '../ui/kit'
import { iconOfRoutine, WorkoutIconPicker } from '../ui/workout-icons'
import { ExThumb } from '../ui/exercise'
import { confirmDelete } from '../ui/confirm'
import ExerciseDetail from './ExerciseDetail'
import ExercisePicker from './ExercisePicker'
import ActivityScreen from './Activity'

const COLORS = ['#ff6b5a', '#ffa53d', '#ffd23d', '#2fd27a', '#22c3a6', '#4f8cff', '#8f7bff', '#ff4fa0']

function Mini({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <button onClick={() => onChange(Math.max(1, value - 1))} className="press flex h-7 w-7 items-center justify-center rounded-full bg-s3">
        <Minus size={13} />
      </button>
      <div className="w-10 text-center text-[15px] font-semibold">
        <NumInput value={value} onChange={(v) => v != null && onChange(Math.max(1, Math.round(v)))} int min={1} max={99} className="w-full text-center font-semibold" />
        <div className="-mt-0.5 text-[9.5px] font-medium text-mute">{label}</div>
      </div>
      <button onClick={() => onChange(value + 1)} className="press flex h-7 w-7 items-center justify-center rounded-full bg-s3">
        <Plus size={13} />
      </button>
    </div>
  )
}

/** obiettivo di tempo: ± 15 secondi per le tenute, ± 1 minuto per la distanza */
function TimeMini({ value, onChange, unit, step }: { value: number; onChange: (v: number) => void; unit: 'sec' | 'min'; step: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <button aria-label="Meno tempo" onClick={() => onChange(Math.max(step, value - step))} className="press flex h-7 w-7 items-center justify-center rounded-full bg-s3">
        <Minus size={13} />
      </button>
      <div className="w-12 text-center">
        <TimeInput value={value} unit={unit} onChange={(v) => v && onChange(v)} className="num w-full bg-transparent text-center text-[15px] font-semibold outline-none" />
        <div className="-mt-0.5 text-[9.5px] font-medium text-mute">tempo</div>
      </div>
      <button aria-label="Più tempo" onClick={() => onChange(value + step)} className="press flex h-7 w-7 items-center justify-center rounded-full bg-s3">
        <Plus size={13} />
      </button>
    </div>
  )
}

export default function RoutineEditor({ routine }: { routine?: Routine }) {
  const nav = useNav()
  const byId = useExDB((s) => s.byId)
  const weight = useStore((s) => currentWeight(s.body, s.profile))
  const restSec = useStore((s) => s.restSec)
  const [r, setR] = useState<Routine>(routine ?? { id: uid(), name: '', color: COLORS[5], icon: 'dumbbell', exercises: [] })
  const up = (i: number, patch: Partial<Routine['exercises'][number]>) =>
    setR((x) => ({ ...x, exercises: x.exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)) }))
  // la chiave segue l'esercizio quando cambia posto (lo stesso può comparire due volte)
  const keyOf = (i: number) => `${r.exercises[i].exId}#${r.exercises.slice(0, i).filter((e) => e.exId === r.exercises[i].exId).length}`

  return (
    <div className="min-h-full pb-32">
      <Header
        title={routine ? 'Modifica allenamento' : 'Nuovo allenamento'}
        right={
          routine && (
            <IconBtn
              icon={Trash2}
              onClick={() =>
                confirmDelete({
                  title: `Eliminare «${routine.name}»?`,
                  sub: 'Lo storico delle sedute già svolte resta.',
                  onOk: () => {
                    useStore.getState().deleteRoutine(routine.id)
                    nav.pop()
                  },
                })
              }
            />
          )
        }
      />
      <div className="px-5">
        {!routine && !r.exercises.length && (
          <Btn
            variant="dark"
            icon={HeartPulse}
            className="mt-2 mb-3 w-full"
            onClick={() => {
              nav.pop()
              nav.push(<ActivityScreen routine />)
            }}
          >
            Cardio e sport
          </Btn>
        )}
        <input
          autoFocus={!routine}
          value={r.name}
          onChange={(e) => setR({ ...r, name: e.target.value })}
          placeholder="Nome (es. Push, Gambe…)"
          className="mt-2 w-full bg-transparent text-[28px] font-bold tracking-tight outline-none placeholder:text-dim"
        />
        <div className="mt-5 mb-2 text-[12px] font-semibold text-dim uppercase">Icona</div>
        <WorkoutIconPicker value={iconOfRoutine(r)} onChange={(icon) => setR({ ...r, icon })} />
        <div className="mt-5 mb-2 text-[12px] font-semibold text-dim uppercase">Colore</div>
        <div className="flex gap-2.5">
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setR({ ...r, color: c })}
              className={cx('h-7 w-7 rounded-full transition-transform', r.color === c && 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-black')}
              style={{ background: c }}
            />
          ))}
        </div>

        {r.exercises.length > 1 && <div className="mt-6 -mb-4 text-[12px] text-dim">Tenere premuto un esercizio per spostarlo</div>}
        <Sortable
          items={r.exercises}
          keyOf={(_, i) => keyOf(i)}
          onReorder={(from, to) => setR((x) => ({ ...x, exercises: moved(x.exercises, from, to) }))}
          className="mt-6 flex flex-col gap-2"
        >
          {(e, i, { compact, lifted, handle }) => (
            // due righe: il nome ha tutta la larghezza, i comandi stanno sotto
            <div className={cx('rounded-3xl bg-s2 p-3', lifted && 'shadow-2xl ring-1 ring-accent')}>
              <div className="flex items-center gap-3" {...handle()}>
                <button aria-label={`Scheda di ${exName(byId[e.exId])}`} onClick={() => nav.push(<ExerciseDetail id={e.exId} />)} className="press shrink-0">
                  <ExThumb ex={byId[e.exId]} size={40} />
                </button>
                <div onClick={() => nav.push(<ExerciseDetail id={e.exId} />)} className="min-w-0 flex-1 text-[14.5px] leading-snug font-semibold break-words">{exName(byId[e.exId])}</div>
                <button
                  aria-label="Rimuovi esercizio"
                  onClick={() =>
                    confirmDelete({ title: 'Rimuovere l’esercizio?', sub: exName(byId[e.exId]), action: 'Rimuovi', onOk: () => setR((x) => ({ ...x, exercises: x.exercises.filter((_, j) => j !== i) })) })
                  }
                  className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-dim"
                >
                  <X size={18} />
                </button>
              </div>
              {!compact && (
              <>
              <div className="mt-1">
                <ExerciseRest value={e.rest} fallback={restSec} onChange={(rest) => up(i, { rest })} />
              </div>
              {/* sugli schermi molto stretti serie e ripetizioni vanno a capo */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="ml-auto flex items-center gap-2">
                  {/* il cardio è una sola durata: le serie compaiono solo se ce n'è più di una */}
                  {!(kindOf(e.exId).cardio && e.sets === 1) && <Mini value={e.sets} label="serie" onChange={(v) => up(i, { sets: v })} />}
                  {kindOf(e.exId).measure === 'reps' ? (
                    <Mini value={e.reps} label="rip" onChange={(v) => up(i, { reps: v })} />
                  ) : (
                    <TimeMini
                      value={e.sec ?? defaultTarget(kindOf(e.exId)).sec!}
                      unit={kindOf(e.exId).measure === 'distance' ? 'min' : 'sec'}
                      step={kindOf(e.exId).measure === 'distance' ? 60 : 15}
                      onChange={(v) => up(i, { sec: v })}
                    />
                  )}
                </div>
                {kindOf(e.exId).measure === 'distance' && (
                  <label className="ml-auto flex items-center gap-1.5 rounded-full bg-s3 px-3 py-1">
                    <span className="text-[12px] text-mute">Distanza</span>
                    <NumInput optional value={e.km} placeholder="–" onChange={(v) => up(i, { km: v ?? undefined })} className="num w-10 bg-transparent text-center text-[15px] font-semibold outline-none" />
                    <span className="text-[12px] text-mute">km</span>
                  </label>
                )}
              </div>
              </>
              )}
            </div>
          )}
        </Sortable>

        <Btn
          variant="dark"
          icon={Plus}
          className="mt-3 w-full"
          onClick={() =>
            nav.push(
              <ExercisePicker
                onPick={(ids) => setR((x) => ({ ...x, exercises: [...x.exercises, ...ids.map((exId) => ({ exId, ...defaultTarget(kindOf(exId)) }))] }))}
              />,
            )
          }
        >
          Aggiungi esercizi
        </Btn>
        {r.exercises.length > 0 &&
          (() => {
            const est = routineEstimate(r.exercises, weight, restSec)
            return (
              <div className="num mt-3 text-center text-[12.5px] text-mute">
                Stima media: circa {est.minutes} min · {fmtN(est.kcal)} kcal
              </div>
            )
          })()}
      </div>

      <div className="pb-safe fixed inset-x-0 bottom-0 mx-auto max-w-[480px] bg-gradient-to-t from-black via-black to-transparent px-5 pt-6 pb-4">
        <Btn
          className="w-full"
          disabled={!r.name.trim() || !r.exercises.length}
          onClick={() => {
            useStore.getState().saveRoutine({ ...r, name: r.name.trim() })
            nav.pop()
          }}
        >
          Salva
        </Btn>
      </div>
    </div>
  )
}
