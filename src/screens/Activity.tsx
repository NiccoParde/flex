/** Cardio e sport: scelta della disciplina, registrazione (durata, distanza, intensità) e dettaglio. */
import { Flame, Gauge, MapPin, Pencil, Search, Timer, Trash2, Zap } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNav } from '../nav'
import { currentWeight, useStore } from '../store'
import { dayKey, fmtDay, fmtMin, fmtN, uid } from '../lib/calc'
import { success, tap } from '../lib/native'
import { activityKcal, EFFORT, fmtKm, minutesOf, paceText, SPORT_GROUP_COLOR, SPORT_GROUPS, sportOf, SPORTS, type Sport } from '../lib/sports'
import type { Activity, Workout } from '../lib/types'
import { confirmDelete } from '../ui/confirm'
import { Btn, Card, cx, Header, NumField, Segmented, SectionTitle, Tile } from '../ui/kit'
import { workoutIcon } from '../ui/workout-icons'

const QUICK = [15, 30, 45, 60, 90]
const field = 'h-12 w-full min-w-0 rounded-2xl bg-s2 px-3 text-[15px] outline-none [color-scheme:inherit]'
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function SportButton({ s, onPick }: { s: Sport; onPick: (id: string) => void }) {
  return (
    <button onClick={() => onPick(s.id)} className="press flex min-h-[92px] flex-col items-center justify-start gap-2 rounded-2xl bg-s2 px-1.5 py-3 text-center">
      <Tile icon={workoutIcon(s.icon)} color={SPORT_GROUP_COLOR[s.group]} size={34} />
      <span className="text-[12px] leading-tight font-semibold">{s.name}</span>
    </button>
  )
}

/** elenco delle discipline, con quelle usate di recente in cima */
function SportPicker({ onPick }: { onPick: (id: string) => void }) {
  const workouts = useStore((s) => s.workouts)
  const [q, setQ] = useState('')
  const recent = useMemo(() => {
    const ids: string[] = []
    for (let i = workouts.length - 1; i >= 0 && ids.length < 6; i--) {
      const id = workouts[i].activity?.sport
      if (id && !ids.includes(id)) ids.push(id)
    }
    return ids.map(sportOf)
  }, [workouts])
  const found = q.trim() ? SPORTS.filter((s) => plain(s.name).includes(plain(q.trim()))) : null

  const grid = (list: Sport[]) => (
    <div className="grid grid-cols-3 gap-2">
      {list.map((s) => (
        <SportButton key={s.id} s={s} onPick={onPick} />
      ))}
    </div>
  )

  return (
    <>
      <div className="mt-3 flex items-center gap-2 rounded-full bg-s2 px-4">
        <Search size={16} className="shrink-0 text-mute" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca una disciplina" aria-label="Cerca una disciplina" className="h-11 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-dim" />
      </div>
      {found ? (
        <div className="mt-4">{found.length ? grid(found) : <div className="py-6 text-center text-[14px] text-mute">Nessuna disciplina trovata. È disponibile «Altro sport».</div>}</div>
      ) : (
        <>
          {recent.length > 0 && (
            <>
              <SectionTitle>Recenti</SectionTitle>
              {grid(recent)}
            </>
          )}
          {SPORT_GROUPS.map((g) => (
            <div key={g}>
              <SectionTitle>{g}</SectionTitle>
              {grid(SPORTS.filter((s) => s.group === g))}
            </div>
          ))}
        </>
      )}
    </>
  )
}

function Form({ sportId, edit }: { sportId: string; edit?: Workout }) {
  const nav = useNav()
  const sport = sportOf(sportId)
  const weight = useStore((s) => currentWeight(s.body, s.profile))
  const workouts = useStore((s) => s.workouts)
  const last = useMemo(() => [...workouts].reverse().find((w) => w.activity?.sport === sportId), [workouts, sportId])
  const [now] = useState(() => Date.now())
  const [minutes, setMinutes] = useState<number | null>(edit ? minutesOf(edit) : last ? minutesOf(last) : 45)
  const [km, setKm] = useState<number | null>(edit?.activity?.km ?? null)
  const [effort, setEffort] = useState<Activity['effort']>(edit?.activity?.effort ?? last?.activity?.effort ?? 1)
  const [date, setDate] = useState(() => dayKey(edit?.start ?? now))
  // finché l'orario non viene toccato, la sessione si considera appena finita
  const [time, setTime] = useState<string | null>(edit ? hhmm(new Date(edit.start)) : null)

  const min = minutes ?? 0
  const auto = new Date(now - min * 60000)
  const clock = time ?? hhmm(auto)
  const day = time == null && date === dayKey(now) ? dayKey(auto) : date
  const start = new Date(`${day}T${clock}`).getTime()
  const kcal = min > 0 ? activityKcal(sportId, effort, min, weight, sport.km ? (km ?? undefined) : undefined) : 0
  const pace = sport.km ? paceText(sportId, km ?? undefined, min) : undefined
  const future = !Number.isNaN(start) && start > now + 60000
  const ok = min >= 1 && min <= 1440 && !Number.isNaN(start) && !future
  const bySpeed = (sportId === 'corsa' || sportId === 'camminata') && !!km

  const save = () => {
    if (!ok) return
    const w: Workout = {
      id: edit?.id ?? uid(),
      name: edit && edit.activity?.sport === sportId ? edit.name : sport.name,
      start,
      end: start + min * 60000,
      exercises: [],
      icon: sport.icon,
      photos: edit?.photos,
      activity: { sport: sportId, effort, km: sport.km && km ? km : undefined, kcal },
    }
    useStore.getState().saveActivity(w)
    success()
    nav.pop()
  }

  return (
    <>
      <div className="mt-3 mb-2 px-1 text-[12.5px] text-mute">Durata</div>
      <NumField value={minutes} onChange={setMinutes} optional int min={1} max={1440} suffix="min" placeholder="0" />
      <div className="mt-2 grid grid-cols-5 gap-1.5">
        {QUICK.map((m) => (
          <button
            key={m}
            aria-pressed={minutes === m}
            onClick={() => {
              tap()
              setMinutes(m)
            }}
            className={cx('press num rounded-full py-2 text-[13px] font-semibold whitespace-nowrap', minutes === m ? 'bg-accent text-on-accent' : 'bg-s2 text-mute')}
          >
            {m} min
          </button>
        ))}
      </div>

      {sport.km && (
        <>
          <div className="mt-5 mb-2 px-1 text-[12.5px] text-mute">Distanza (facoltativa)</div>
          <NumField value={km} onChange={setKm} optional min={0} max={1000} suffix="km" placeholder="Nessuna" />
        </>
      )}

      <div className="mt-5 mb-2 px-1 text-[12.5px] text-mute">Intensità</div>
      <Segmented
        value={String(effort)}
        onChange={(v) => setEffort(Number(v) as Activity['effort'])}
        options={EFFORT.map((label, i) => ({ v: String(i), label }))}
      />

      <div className="mt-5 grid grid-cols-2 gap-2">
        <label className="block">
          <span className="mb-1 block px-1 text-[12px] text-mute">Giorno</span>
          <input
            type="date"
            value={day}
            max={dayKey(now)}
            onChange={(e) => {
              if (!e.target.value) return
              setDate(e.target.value)
              setTime(clock)
            }}
            className={field}
          />
        </label>
        <label className="block">
          <span className="mb-1 block px-1 text-[12px] text-mute">Inizio</span>
          <input type="time" value={clock} onChange={(e) => e.target.value && setTime(e.target.value)} className={field} />
        </label>
      </div>
      {future && <div className="mt-2 px-1 text-[12px] text-warn">L’inizio non può essere nel futuro.</div>}

      <Card className="mt-5">
        <div className="flex items-center gap-3">
          <Tile icon={Flame} color="#ff6b5a" size={34} />
          <div className="min-w-0 flex-1">
            <div className="num text-[24px] leading-none font-bold tracking-tight">{fmtN(kcal)} kcal</div>
            <div className="num mt-1 text-[12.5px] text-mute">{pace ?? 'Stima da durata, intensità e peso'}</div>
          </div>
        </div>
        {bySpeed && <div className="mt-2 text-[12px] text-dim">Con la distanza le calorie si calcolano dalla velocità.</div>}
      </Card>

      <Btn className="mt-5 w-full" disabled={!ok} onClick={save}>
        Salva
      </Btn>
    </>
  )
}

/** nuova attività (si sceglie la disciplina) oppure modifica di una già registrata */
export default function ActivityScreen({ id }: { id?: string }) {
  const nav = useNav()
  const edit = useStore((s) => (id ? s.workouts.find((w) => w.id === id) : undefined))
  const [sportId, setSportId] = useState<string | null>(edit?.activity?.sport ?? null)
  const step = !!sportId && !edit
  // anche il tasto indietro del telefono torna all'elenco delle discipline
  useEffect(() => {
    if (!step) return
    return nav.onBack(() => (setSportId(null), true))
  }, [step, nav.onBack])
  return (
    <div className="min-h-full pb-12">
      <Header
        title={sportId ? sportOf(sportId).name : 'Cardio e sport'}
        onBack={step ? () => setSportId(null) : nav.pop}
      />
      <div className="px-5">
        {sportId ? (
          <Form sportId={sportId} edit={edit} />
        ) : (
          <SportPicker
            onPick={(s) => {
              tap()
              setSportId(s)
            }}
          />
        )}
      </div>
    </div>
  )
}

/** scheda di una sessione di cardio o sport */
export function ActivityDetail({ w }: { w: Workout }) {
  const nav = useNav()
  const a = w.activity!
  const sport = sportOf(a.sport)
  const min = minutesOf(w)
  const pace = paceText(a.sport, a.km, min)
  const tiles = [
    { icon: Timer, color: '#4f8cff', v: fmtMin((w.end ?? w.start) - w.start), l: 'Durata' },
    { icon: Flame, color: '#ff6b5a', v: `${fmtN(a.kcal)} kcal`, l: 'Calorie stimate' },
    ...(a.km ? [{ icon: MapPin, color: '#2fd27a', v: fmtKm(a.km), l: 'Distanza' }] : []),
    ...(pace ? [{ icon: Gauge, color: '#8f7bff', v: pace, l: pace.includes('km/h') ? 'Velocità media' : 'Passo medio' }] : []),
    { icon: Zap, color: '#ffa53d', v: EFFORT[a.effort], l: 'Intensità' },
  ]
  return (
    <div className="min-h-full pb-12">
      <Header title={w.name} sub={`${fmtDay(dayKey(w.start))} · ${hhmm(new Date(w.start))}`} />
      <div className="px-5">
        <div className="mt-3 flex justify-center">
          <Tile icon={workoutIcon(sport.icon)} color={SPORT_GROUP_COLOR[sport.group]} size={64} />
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          {tiles.map((t) => (
            <Card key={t.l} className="!p-3.5">
              <Tile icon={t.icon} color={t.color} size={24} />
              <div className="num mt-2 text-[18px] font-semibold">{t.v}</div>
              <div className="text-[11.5px] text-mute">{t.l}</div>
            </Card>
          ))}
        </div>
        <Btn variant="dark" icon={Pencil} className="mt-5 w-full" onClick={() => nav.push(<ActivityScreen id={w.id} />)}>
          Modifica
        </Btn>
        <Btn
          variant="danger"
          icon={Trash2}
          className="mt-2 w-full"
          onClick={() =>
            confirmDelete({
              title: 'Eliminare l’attività?',
              sub: `${w.name} · ${fmtDay(dayKey(w.start))}`,
              onOk: () => {
                nav.pop()
                useStore.getState().deleteWorkout(w.id)
              },
            })
          }
        >
          Elimina
        </Btn>
      </div>
    </div>
  )
}
