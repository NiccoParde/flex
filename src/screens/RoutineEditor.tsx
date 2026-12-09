import { HeartPulse, Minus, Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { useNav } from '../nav'
import { useStore } from '../store'
import { exName, useExDB } from '../lib/exercises'
import { uid } from '../lib/calc'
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

export default function RoutineEditor({ routine }: { routine?: Routine }) {
  const nav = useNav()
  const byId = useExDB((s) => s.byId)
  const [r, setR] = useState<Routine>(routine ?? { id: uid(), name: '', color: COLORS[5], icon: 'dumbbell', exercises: [] })
  const up = (i: number, patch: Partial<Routine['exercises'][number]>) =>
    setR((x) => ({ ...x, exercises: x.exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)) }))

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

        <div className="mt-6 flex flex-col gap-2">
          {r.exercises.map((e, i) => (
            <div key={i} className="flex items-center gap-3 rounded-3xl bg-s2 p-3">
              <button aria-label={`Scheda di ${exName(byId[e.exId])}`} onClick={() => nav.push(<ExerciseDetail id={e.exId} />)} className="press">
                <ExThumb ex={byId[e.exId]} size={40} />
              </button>
              <div className="min-w-0 flex-1 truncate text-[14.5px] font-semibold">{exName(byId[e.exId])}</div>
              <Mini value={e.sets} label="serie" onChange={(v) => up(i, { sets: v })} />
              <Mini value={e.reps} label="rip" onChange={(v) => up(i, { reps: v })} />
              <button
                aria-label="Rimuovi esercizio"
                onClick={() =>
                  confirmDelete({ title: 'Rimuovere l’esercizio?', sub: exName(byId[e.exId]), action: 'Rimuovi', onOk: () => setR((x) => ({ ...x, exercises: x.exercises.filter((_, j) => j !== i) })) })
                }
                className="press text-dim"
              >
                <X size={18} />
              </button>
            </div>
          ))}
        </div>

        <Btn
          variant="dark"
          icon={Plus}
          className="mt-3 w-full"
          onClick={() =>
            nav.push(
              <ExercisePicker
                onPick={(ids) => setR((x) => ({ ...x, exercises: [...x.exercises, ...ids.map((exId) => ({ exId, sets: 3, reps: 10 }))] }))}
              />,
            )
          }
        >
          Aggiungi esercizi
        </Btn>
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
