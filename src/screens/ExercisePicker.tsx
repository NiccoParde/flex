import { Check, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNav } from '../nav'
import { CATEGORIES, MUSCLE_COLOR, MUSCLE_GROUPS, MUSCLE_IT, exName, searchEx, useExDB } from '../lib/exercises'
import { MUSCLES as HEAT_MUSCLES, type PrimaryMuscle } from '../lib/muscles'
import { uid } from '../lib/calc'
import { Btn, Chips, cx, Header, Sheet } from '../ui/kit'
import { ExThumb } from '../ui/exercise'
import ExerciseDetail from './ExerciseDetail'

const MUSCLES: PrimaryMuscle[] = [...HEAT_MUSCLES, 'cardio']
const GROUP_COLOR: Record<string, string> = {
  petto: MUSCLE_COLOR.chest,
  schiena: MUSCLE_COLOR.lats,
  spalle: MUSCLE_COLOR['front-delt'],
  braccia: MUSCLE_COLOR.biceps,
  gambe: MUSCLE_COLOR.quadriceps,
  core: MUSCLE_COLOR.abs,
  cardio: MUSCLE_COLOR.cardio,
}

export default function ExercisePicker({ onPick, browse }: { onPick?: (ids: string[]) => void; browse?: boolean }) {
  const nav = useNav()
  const { list, loaded, addCustom } = useExDB()
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState<string | null>(null)
  const [equip, setEquip] = useState<string | null>(null)
  const [sel, setSel] = useState<string[]>([])
  const [limit, setLimit] = useState(60)
  const [newOpen, setNewOpen] = useState(false)

  const res = useMemo(() => searchEx(list, q, muscle ?? undefined, equip ?? undefined), [list, q, muscle, equip])

  return (
    <div className="min-h-full pb-28">
      <Header
        title={browse ? 'Esercizi' : 'Aggiungi esercizi'}
        sub={loaded ? `${list.length} esercizi` : 'Caricamento…'}
        right={
          <button onClick={() => setNewOpen(true)} className="press flex h-9 w-9 items-center justify-center rounded-full bg-s2">
            <Plus size={18} />
          </button>
        }
      />
      <div className="px-5">
        <div className="flex items-center gap-2 rounded-2xl bg-s2 px-4">
          <Search size={18} className="text-mute" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setLimit(60)
            }}
            placeholder="Cerca: panca, squat, dorsali…"
            className="h-12 flex-1 bg-transparent text-[15px] outline-none placeholder:text-dim"
          />
        </div>
        <div className="mt-3">
          <Chips
            value={muscle}
            onChange={setMuscle}
            options={MUSCLE_GROUPS.map((g) => ({ v: g.id, label: g.label, color: GROUP_COLOR[g.id] }))}
          />
        </div>
        <div className="mt-2">
          <Chips value={equip} onChange={setEquip} options={CATEGORIES.map((v) => ({ v, label: v }))} />
        </div>

        <div className="mt-3">
          {res.slice(0, limit).map((e) => {
            const on = sel.includes(e.id)
            return (
              <div key={e.id} className="flex items-center gap-3 py-2">
                <button onClick={() => nav.push(<ExerciseDetail id={e.id} />)} className="press">
                  <ExThumb ex={e} size={48} />
                </button>
                <button
                  className="min-w-0 flex-1 text-left"
                  onClick={() =>
                    browse ? nav.push(<ExerciseDetail id={e.id} />) : setSel((s) => (on ? s.filter((x) => x !== e.id) : [...s, e.id]))
                  }
                >
                  <div className="truncate text-[15px] font-medium">{exName(e)}</div>
                  <div className="truncate text-[12.5px] text-mute">
                    {e.primaryMuscles.map((m) => MUSCLE_IT[m as PrimaryMuscle] ?? m).join(', ')}
                    {e.equipment ? ` · ${e.equipment}` : ''}
                  </div>
                </button>
                {!browse && (
                  <button
                    onClick={() => setSel((s) => (on ? s.filter((x) => x !== e.id) : [...s, e.id]))}
                    className={cx(
                      'flex h-7 w-7 items-center justify-center rounded-full border transition-colors',
                      on ? 'border-accent bg-accent text-on-accent' : 'border-dim',
                    )}
                  >
                    {on && <Check size={16} strokeWidth={3} />}
                  </button>
                )}
              </div>
            )
          })}
          {res.length > limit && (
            <button onClick={() => setLimit((l) => l + 80)} className="press w-full py-4 text-[14px] font-medium text-mute">
              Mostra altri ({res.length - limit})
            </button>
          )}
          {loaded && !res.length && <div className="py-10 text-center text-mute">Nessun risultato</div>}
        </div>
      </div>

      {!browse && sel.length > 0 && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-10 mx-auto max-w-[480px] bg-gradient-to-t from-black via-black to-transparent px-5 pt-6 pb-4">
          <Btn
            className="w-full"
            onClick={() => {
              onPick?.(sel)
              nav.pop()
            }}
          >
            Aggiungi {sel.length}
          </Btn>
        </div>
      )}

      <NewExercise
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onSave={(name, muscle, equipment) => {
          const id = 'user:' + uid()
          addCustom({
            id,
            name,
            category: equipment,
            equipment,
            primaryMuscles: [muscle],
            secondaryMuscles: [],
            instructions: [],
            images: [],
            custom: true,
          })
          setSel((s) => [...s, id])
          setNewOpen(false)
        }}
      />
    </div>
  )
}

function NewExercise({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (n: string, m: string, e: string) => void }) {
  const [name, setName] = useState('')
  const [m, setM] = useState<string | null>('chest')
  const [e, setE] = useState<string | null>('Bilanciere')
  return (
    <Sheet open={open} onClose={onClose} title="Nuovo esercizio">
      <input
        value={name}
        onChange={(x) => setName(x.target.value)}
        placeholder="Nome"
        className="h-12 w-full rounded-2xl bg-s2 px-4 text-[16px] outline-none placeholder:text-dim"
      />
      <div className="mt-4 mb-2 text-[13px] text-mute">Muscolo</div>
      <Chips value={m} onChange={setM} options={MUSCLES.map((x) => ({ v: x, label: MUSCLE_IT[x], color: MUSCLE_COLOR[x] }))} />
      <div className="mt-4 mb-2 text-[13px] text-mute">Attrezzo</div>
      <Chips value={e} onChange={setE} options={CATEGORIES.map((v) => ({ v, label: v }))} />
      <Btn className="mt-6 w-full" disabled={!name.trim() || !m} onClick={() => onSave(name.trim(), m!, e ?? 'Altro')}>
        Crea
      </Btn>
    </Sheet>
  )
}
