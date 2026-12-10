import { Check, HeartPulse, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNav } from '../nav'
import { CATEGORIES, EX_CATS, EX_CAT_COLOR, EX_ZONES, MUSCLE_COLOR, MUSCLE_IT, exCategory, exName, exZone, searchEx, useExDB, type ExCat } from '../lib/exercises'
import { MUSCLES as HEAT_MUSCLES, type PrimaryMuscle } from '../lib/muscles'
import { uid } from '../lib/calc'
import { kindFor, MEASURE_LABEL, TRACKS, type Track } from '../lib/measure'
import { Btn, Chips, cx, Header, MultiChips, Sheet } from '../ui/kit'
import { ExThumb } from '../ui/exercise'
import { CAT_ICON, EQUIPMENT_ICON } from '../ui/exercise-icons'
import type { Exercise } from '../lib/types'
import ExerciseDetail from './ExerciseDetail'

/** cardio per primo: non ha un muscolo */
const MUSCLES: PrimaryMuscle[] = ['cardio', ...HEAT_MUSCLES]
/** il cardio si sceglie tra le zone: non si ripete tra gli attrezzi */
const TOOLS = ['Corpo libero', ...CATEGORIES.filter((c) => c !== 'Corpo libero' && c !== 'Cardio')]
const TRACK_HINT: Record<Track, string> = {
  reps: 'In ogni serie si segnano chili e ripetizioni.',
  count: 'In ogni serie si segnano solo le ripetizioni.',
  time: 'In ogni serie si segna la durata, anche con il cronometro.',
  load: 'In ogni serie si segnano chili e durata, anche con il cronometro.',
  distance: 'In ogni serie si segnano chilometri e durata, anche con il cronometro.',
}
/** quanti esercizi mostra ogni categoria quando si sfoglia senza filtri */
const PREVIEW = 4

export default function ExercisePicker({ onPick, browse }: { onPick?: (ids: string[]) => void; browse?: boolean }) {
  const nav = useNav()
  const { list, loaded, addCustom } = useExDB()
  const [q, setQ] = useState('')
  const [zones, setZones] = useState<ExCat[]>([])
  const [tools, setTools] = useState<string[]>([])
  const filtered = zones.length + tools.length > 0
  const [sel, setSel] = useState<string[]>([])
  const [limit, setLimit] = useState(60)
  const [newOpen, setNewOpen] = useState(false)

  const res = useMemo(() => searchEx(list, q, zones, tools), [list, q, zones, tools])
  // senza ricerca né filtri l'elenco è diviso per categoria
  const groups = useMemo(() => {
    if (q.trim() || zones.length || tools.length) return null
    return EX_CATS.map((c) => ({ c, items: res.filter((e) => exCategory(e) === c) })).filter((g) => g.items.length)
  }, [res, q, zones, tools])
  /** apre per intero una categoria dell'elenco diviso: diventa il filtro corrispondente */
  const showAll = (c: ExCat) => {
    if (c === 'Corpo libero') setTools([c])
    else setZones([c])
    setLimit(60)
  }
  /** quanti ne mostrerà quel filtro (le zone comprendono anche il corpo libero) */
  const countFor = (c: ExCat) => (c === 'Corpo libero' ? list.filter((e) => e.category === c).length : list.filter((e) => exZone(e) === c).length)

  const row = (e: Exercise) => {
    const on = sel.includes(e.id)
    const toggle = () => setSel((s) => (on ? s.filter((x) => x !== e.id) : [...s, e.id]))
    return (
      <div key={e.id} className="flex items-center gap-3 py-2">
        <button aria-label={`Scheda di ${exName(e)}`} onClick={() => nav.push(<ExerciseDetail id={e.id} />)} className="press">
          <ExThumb ex={e} size={48} />
        </button>
        <button className="min-w-0 flex-1 text-left" onClick={() => (browse ? nav.push(<ExerciseDetail id={e.id} />) : toggle())}>
          <div className="truncate text-[15px] font-medium">{exName(e)}</div>
          <div className="truncate text-[12.5px] text-mute">
            {e.primaryMuscles.map((m) => MUSCLE_IT[m as PrimaryMuscle] ?? m).join(', ')}
            {e.equipment && e.equipment !== 'Cardio' ? ` · ${e.equipment}` : ''}
          </div>
        </button>
        {!browse && (
          <button
            aria-label={`Seleziona ${exName(e)}`}
            aria-pressed={on}
            onClick={toggle}
            className={cx('flex h-7 w-7 items-center justify-center rounded-full border transition-colors', on ? 'border-accent bg-accent text-on-accent' : 'border-dim')}
          >
            {on && <Check size={16} strokeWidth={3} />}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="min-h-full pb-28">
      <Header
        title={browse ? 'Esercizi' : 'Aggiungi esercizi'}
        sub={loaded ? `${list.length} esercizi` : 'Caricamento…'}
        right={
          <button onClick={() => setNewOpen(true)} className="press flex h-9 items-center gap-1 rounded-full bg-s2 pr-3.5 pl-2.5 text-[13px] font-semibold">
            <Plus size={17} /> Nuovo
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
          <MultiChips
            values={zones}
            onChange={(v) => {
              setZones(v)
              setLimit(60)
            }}
            options={EX_ZONES.map((c) => {
              const Icon = CAT_ICON[c]
              return { v: c, label: c, color: EX_CAT_COLOR[c], icon: <Icon size={15} /> }
            })}
          />
        </div>
        <div className="mt-2">
          <MultiChips
            values={tools}
            onChange={(v) => {
              setTools(v)
              setLimit(60)
            }}
            options={TOOLS.map((v) => {
              const Icon = EQUIPMENT_ICON[v]
              return { v, label: v, icon: <Icon size={14} /> }
            })}
          />
        </div>
        {filtered && (
          <div className="mt-2 flex items-center justify-between text-[12.5px] text-mute">
            <span className="num">{res.length === 1 ? '1 esercizio' : `${res.length} esercizi`}</span>
            <button
              onClick={() => {
                setZones([])
                setTools([])
              }}
              className="press font-semibold text-white"
            >
              Azzera filtri
            </button>
          </div>
        )}

        <div className="mt-3">
          {groups
            ? groups.map(({ c, items }) => {
                const Icon = CAT_ICON[c]
                return (
                  <div key={c} className="mb-3">
                    <div className="flex items-center gap-2 pt-2 pb-1">
                      <span style={{ color: EX_CAT_COLOR[c] }}>
                        <Icon size={18} />
                      </span>
                      <h2 className="text-[17px] font-semibold">{c}</h2>
                      <span className="num text-[12.5px] text-dim">{items.length}</span>
                    </div>
                    {items.slice(0, PREVIEW).map(row)}
                    {items.length > PREVIEW && (
                      <button onClick={() => showAll(c)} className="press w-full rounded-2xl bg-s2 py-2.5 text-[13px] font-semibold">
                        Mostra tutti ({countFor(c)})
                      </button>
                    )}
                  </div>
                )
              })
            : res.slice(0, limit).map(row)}
          {!groups && res.length > limit && (
            <button onClick={() => setLimit((l) => l + 80)} className="press w-full py-4 text-[14px] font-medium text-mute">
              Mostra altri ({res.length - limit})
            </button>
          )}
          {loaded && !res.length && (
            <div className="py-10 text-center text-mute">
              Nessun risultato
              <Btn variant="dark" icon={Plus} className="mt-4 w-full" onClick={() => setNewOpen(true)}>
                Crea un nuovo esercizio
              </Btn>
            </div>
          )}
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

      {newOpen && (
        <NewExercise
          open
          initialName={res.length ? '' : q.trim()}
          onClose={() => setNewOpen(false)}
          onSave={(e) => {
            addCustom(e)
            setSel((s) => [...s, e.id])
            setNewOpen(false)
          }}
        />
      )}
    </div>
  )
}

/** crea un esercizio personale, o ne modifica uno (`edit`) */
export function NewExercise({ open, edit, initialName = '', onClose, onSave }: { open: boolean; edit?: Exercise; initialName?: string; onClose: () => void; onSave: (e: Exercise) => void }) {
  const [name, setName] = useState(edit?.name ?? initialName)
  const [picked, setM] = useState<string | null>(edit?.primaryMuscles[0] ?? null)
  const [tool, setE] = useState<string | null>(edit?.category ?? null)
  const [chosen, setChosen] = useState<Track | null>(edit?.measure ?? null)
  // finché non si sceglie, muscolo e misura seguono il nome ("box" → cardio, a tempo)
  const guess = kindFor({ name, category: tool ?? 'Altro', primaryMuscles: [picked ?? ''] })
  const m = picked ?? (guess.cardio ? 'cardio' : null)
  const track: Track = chosen ?? guess.measure
  const e = tool ?? (m === 'cardio' ? 'Cardio' : track === 'time' || track === 'count' ? 'Corpo libero' : 'Bilanciere')
  return (
    <Sheet open={open} onClose={onClose} title={edit ? 'Modifica esercizio' : 'Nuovo esercizio'}>
      <input
        value={name}
        onChange={(x) => setName(x.target.value)}
        placeholder="Nome"
        className="h-12 w-full rounded-2xl bg-s2 px-4 text-[16px] outline-none placeholder:text-dim"
      />
      <div className="mt-4 mb-2 text-[13px] text-mute">Muscolo o cardio</div>
      <Chips
        value={m}
        onChange={setM}
        options={MUSCLES.map((x) => ({ v: x, label: MUSCLE_IT[x], color: MUSCLE_COLOR[x], icon: x === 'cardio' ? <HeartPulse size={14} /> : undefined }))}
      />
      <div className="mt-4 mb-2 text-[13px] text-mute">Cosa registrare</div>
      <Chips value={track} onChange={(v) => v && setChosen(v)} options={TRACKS.map((v) => ({ v, label: MEASURE_LABEL[v] }))} />
      <div className="mt-2 text-[12.5px] text-dim">{TRACK_HINT[track]}</div>
      <div className="mt-4 mb-2 text-[13px] text-mute">Attrezzo</div>
      <Chips value={e} onChange={setE} options={CATEGORIES.map((v) => ({ v, label: v }))} />
      <Btn
        className="mt-6 w-full"
        disabled={!name.trim() || !m}
        onClick={() =>
          onSave({
            id: edit?.id ?? 'user:' + uid(),
            name: name.trim(),
            category: e,
            equipment: e,
            primaryMuscles: [m!],
            secondaryMuscles: [],
            instructions: edit?.instructions ?? [],
            images: edit?.images ?? [],
            custom: true,
            measure: track,
          })
        }
      >
        {edit ? 'Salva' : 'Crea'}
      </Btn>
    </Sheet>
  )
}
