import { HeartPulse, Play, Plus, Zap } from 'lucide-react'
import { useNav } from '../nav'
import { lastSetsFor, useStore } from '../store'
import { fmtAgo, fmtMin } from '../lib/calc'
import type { Routine } from '../lib/types'
import { Sheet } from '../ui/kit'
import { IconDot } from '../ui/kit'
import { WorkoutDot, iconOfRoutine } from '../ui/workout-icons'
import ActiveWorkout from './ActiveWorkout'
import ActivityScreen from './Activity'
import { routineSummary } from '../lib/sports'
import RoutineEditor from './RoutineEditor'

/** Avvia un allenamento (da una routine oppure libero) e apre la schermata di registrazione */
export function useStartWorkout() {
  const nav = useNav()
  return (r?: Routine) => {
    if (r?.activity) return nav.push(<ActivityScreen from={r.id} />)
    const st = useStore.getState()
    if (!st.active) st.startWorkout(r, (exId) => lastSetsFor(st.workouts, exId))
    nav.push(<ActiveWorkout />)
  }
}

/** Scelta: uno dei miei allenamenti, uno nuovo oppure libero */
export default function StartWorkoutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNav()
  const routines = useStore((s) => s.routines)
  const workouts = useStore((s) => s.workouts)
  const start = useStartWorkout()

  return (
    <Sheet open={open} onClose={onClose} title="Allenamento">
      {routines.length > 0 && (
        <>
          <div className="mb-1 text-[12px] font-semibold text-dim uppercase">I miei allenamenti</div>
          <div className="flex flex-col">
            {routines.map((r) => {
              const last = [...workouts].reverse().find((w) => w.routineId === r.id)
              return (
                <button
                  key={r.id}
                  onClick={() => {
                    onClose()
                    start(r)
                  }}
                  className="press flex items-center gap-3 py-2.5 text-left"
                >
                  <WorkoutDot id={iconOfRoutine(r)} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15.5px] font-semibold">{r.name}</div>
                    <div className="truncate text-[12.5px] text-mute">
                      {r.activity ? routineSummary(r.activity) : `${r.exercises.length} esercizi`}{last ? ` · ${fmtAgo(last.start)} · ${fmtMin((last.end ?? last.start) - last.start)}` : ''}
                    </div>
                  </div>
                  <Play size={18} className="text-mute" />
                </button>
              )
            })}
          </div>
        </>
      )}
      <div className="mt-3 flex flex-col gap-2">
        <button
          onClick={() => {
            onClose()
            nav.push(<ActivityScreen />)
          }}
          className="press flex items-center gap-3 rounded-2xl bg-s2 px-3 py-3 text-left"
        >
          <IconDot icon={HeartPulse} />
          <div className="flex-1">
            <div className="text-[15px] font-semibold">Cardio e sport</div>
            <div className="text-[12.5px] text-mute">Corsa, judo, nuoto e altre discipline</div>
          </div>
        </button>
        <button
          onClick={() => {
            onClose()
            nav.push(<RoutineEditor />)
          }}
          className="press flex items-center gap-3 rounded-2xl bg-s2 px-3 py-3 text-left"
        >
          <IconDot icon={Plus} />
          <div className="flex-1">
            <div className="text-[15px] font-semibold">Crea nuovo allenamento</div>
            <div className="text-[12.5px] text-mute">Scegli nome, icona ed esercizi</div>
          </div>
        </button>
        <button
          onClick={() => {
            onClose()
            start()
          }}
          className="press flex items-center gap-3 rounded-2xl bg-s2 px-3 py-3 text-left"
        >
          <IconDot icon={Zap} />
          <div className="flex-1">
            <div className="text-[15px] font-semibold">Allenamento libero</div>
            <div className="text-[12.5px] text-mute">Aggiungi gli esercizi mentre ti alleni</div>
          </div>
        </button>
      </div>
    </Sheet>
  )
}
