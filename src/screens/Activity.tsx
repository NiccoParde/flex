/** Cardio e sport: scelta della disciplina, registrazione (durata, distanza, intensità, calorie), routine e dettaglio. */
import { Bookmark, Check, Flame, Gauge, MapPin, Pencil, Search, Timer, Trash2, Zap } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNav } from '../nav'
import { currentWeight, useStore } from '../store'
import { dayKey, fmtDay, fmtDur, fmtMin, fmtN, uid } from '../lib/calc'
import { success, tap } from '../lib/native'
import { activityKcal, EFFORT, fmtKm, minutesOf, paceText, SPORT_GROUP_COLOR, SPORT_GROUPS, sportOf, SPORTS, workoutKcal, type Sport } from '../lib/sports'
import type { Activity, Routine, RoutineActivity, Workout } from '../lib/types'
import { confirmDelete } from '../ui/confirm'
import KcalSheet from '../ui/KcalSheet'
import { Btn, Card, cx, Header, NumField, Segmented, SectionTitle, Tile, Toggle } from '../ui/kit'
import { workoutIcon } from '../ui/workout-icons'

const QUICK = [15, 30, 45, 60, 90]
const field = 'h-12 w-full min-w-0 rounded-2xl bg-s2 px-3 text-[15px] outline-none [color-scheme:inherit]'
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** routine di cardio o sport: nome, icona e valori proposti */
const routineFor = (a: RoutineActivity, name?: string, id = uid()): Routine => {
  const s = sportOf(a.sport)
  return { id, name: name?.trim() || s.name, color: SPORT_GROUP_COLOR[s.group], icon: s.icon, exercises: [], activity: a }
}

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

/**
 * Registrazione di una sessione (nuova, modificata o da una routine) oppure, con `asRoutine`,
 * preparazione di una routine: stessi dati, senza giorno e ora.
 */
function Form({ sportId, edit, source, asRoutine }: { sportId: string; edit?: Workout; source?: Routine; asRoutine?: boolean }) {
  const nav = useNav()
  const sport = sportOf(sportId)
  const weight = useStore((s) => currentWeight(s.body, s.profile))
  const workouts = useStore((s) => s.workouts)
  const last = useMemo(() => [...workouts].reverse().find((w) => w.activity?.sport === sportId), [workouts, sportId])
  const preset = source?.activity
  const [now] = useState(() => Date.now())
  const [name, setName] = useState(source?.name ?? '')
  const [minutes, setMinutes] = useState<number | null>(edit ? minutesOf(edit) : (preset?.minutes ?? (last ? minutesOf(last) : 45)))
  const [km, setKm] = useState<number | null>(edit?.activity?.km ?? preset?.km ?? null)
  const [effort, setEffort] = useState<Activity['effort']>(edit?.activity?.effort ?? preset?.effort ?? last?.activity?.effort ?? 1)
  // calorie scritte a mano; null = stima
  const [own, setOwn] = useState<number | null>(edit?.kcal ?? preset?.kcal ?? null)
  const [keep, setKeep] = useState(false)
  const [date, setDate] = useState(() => dayKey(edit?.start ?? now))
  // finché l'orario non viene toccato, la sessione si considera appena finita
  const [time, setTime] = useState<string | null>(edit ? hhmm(new Date(edit.start)) : null)

  const min = minutes ?? 0
  const auto = new Date(now - min * 60000)
  const clock = time ?? hhmm(auto)
  const day = time == null && date === dayKey(now) ? dayKey(auto) : date
  const start = new Date(`${day}T${clock}`).getTime()
  const distance = sport.km && km ? km : undefined
  const estimate = min > 0 ? activityKcal(sportId, effort, min, weight, distance) : 0
  const pace = paceText(sportId, distance, min)
  const future = !asRoutine && !Number.isNaN(start) && start > now + 60000
  const ok = min >= 1 && min <= 1440 && (asRoutine || (!Number.isNaN(start) && !future))
  const bySpeed = (sportId === 'corsa' || sportId === 'camminata') && !!distance
  const values: RoutineActivity = { sport: sportId, effort, minutes: min, km: distance, kcal: own ?? undefined }

  const save = () => {
    if (!ok) return
    const store = useStore.getState()
    if (asRoutine) {
      store.saveRoutine(routineFor(values, name, source?.id))
    } else {
      let routineId = edit?.routineId ?? source?.id
      if (keep) {
        const r = routineFor(values)
        store.saveRoutine(r)
        routineId = r.id
      }
      store.saveActivity({
        id: edit?.id ?? uid(),
        name: edit && edit.activity?.sport === sportId ? edit.name : (source?.name ?? sport.name),
        start,
        end: start + min * 60000,
        exercises: [],
        routineId,
        icon: source?.icon ?? sport.icon,
        photos: edit?.photos,
        activity: { sport: sportId, effort, km: distance, kcal: estimate },
        kcal: own ?? undefined,
      })
    }
    success()
    nav.pop()
  }

  return (
    <>
      {asRoutine && (
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={`Nome (es. ${sport.name} del martedì)`}
          aria-label="Nome della routine"
          className="mt-2 w-full bg-transparent text-[24px] font-bold tracking-tight outline-none placeholder:text-dim"
        />
      )}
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

      {!asRoutine && (
        <>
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
        </>
      )}

      <div className="mt-5 mb-2 flex items-baseline justify-between gap-2 px-1">
        <span className="text-[12.5px] text-mute">Calorie</span>
        {own != null && (
          <button onClick={() => setOwn(null)} className="press num text-[12.5px] font-semibold">
            Torna alla stima di {fmtN(estimate)}
          </button>
        )}
      </div>
      <NumField value={own ?? estimate} onChange={setOwn} optional int min={0} max={20000} suffix="kcal" />
      <div className="num mt-2 px-1 text-[12px] leading-snug text-dim">
        {own != null ? 'Valore inserito a mano.' : bySpeed ? 'Stima dalla velocità e dal peso: si può modificare.' : 'Stima da durata, intensità e peso: si può modificare.'}
        {pace ? ` ${pace.includes('km/h') ? 'Velocità media' : 'Passo medio'}: ${pace}.` : ''}
      </div>

      {!asRoutine && !edit && !source && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-s2 px-4 py-3.5">
          <div className="min-w-0">
            <div className="text-[14.5px] font-semibold">Salva tra i miei allenamenti</div>
            <div className="text-[12px] text-mute">Per registrarla di nuovo con un tocco</div>
          </div>
          <Toggle on={keep} onChange={setKeep} label="Salva tra i miei allenamenti" />
        </div>
      )}

      <Btn className="mt-5 w-full" disabled={!ok} onClick={save}>
        {asRoutine ? 'Salva routine' : 'Salva'}
      </Btn>
      {asRoutine && source && (
        <Btn
          variant="danger"
          icon={Trash2}
          className="mt-2 w-full"
          onClick={() =>
            confirmDelete({
              title: `Eliminare «${source.name}»?`,
              sub: 'Lo storico delle sedute già svolte resta.',
              onOk: () => {
                nav.pop()
                useStore.getState().deleteRoutine(source.id)
              },
            })
          }
        >
          Elimina routine
        </Btn>
      )}
    </>
  )
}

/**
 * Nuova attività (si sceglie la disciplina), modifica di una registrata (`id`), registrazione da una
 * routine (`from`) oppure creazione o modifica di una routine (`routine`: true o il suo id).
 */
export default function ActivityScreen({ id, from, routine }: { id?: string; from?: string; routine?: string | boolean }) {
  const nav = useNav()
  const edit = useStore((s) => (id ? s.workouts.find((w) => w.id === id) : undefined))
  const wanted = from ?? (typeof routine === 'string' ? routine : undefined)
  const source = useStore((s) => (wanted ? s.routines.find((r) => r.id === wanted) : undefined))
  const [sportId, setSportId] = useState<string | null>(edit?.activity?.sport ?? source?.activity?.sport ?? null)
  const step = !!sportId && !edit && !source
  // anche il tasto indietro del telefono torna all'elenco delle discipline
  useEffect(() => {
    if (!step) return
    return nav.onBack(() => (setSportId(null), true))
  }, [step, nav.onBack])
  return (
    <div className="min-h-full pb-12">
      <Header
        title={sportId ? sportOf(sportId).name : 'Cardio e sport'}
        sub={routine ? 'Routine' : undefined}
        onBack={step ? () => setSportId(null) : nav.pop}
      />
      <div className="px-5">
        {sportId ? (
          <Form sportId={sportId} edit={edit} source={source} asRoutine={!!routine} />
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
  const weight = useStore((s) => currentWeight(s.body, s.profile))
  const [kcalOpen, setKcalOpen] = useState(false)
  const [saved, setSaved] = useState(false)
  const inRoutines = useStore((s) => !!w.routineId && s.routines.some((r) => r.id === w.routineId))
  const a = w.activity!
  const sport = sportOf(a.sport)
  const min = minutesOf(w)
  const seconds = a.origin?.seconds
  const pace = paceText(a.sport, a.km, seconds ? seconds / 60 : min)
  const energy = workoutKcal(w, weight)
  const tiles = [
    { icon: Timer, color: '#4f8cff', v: seconds ? fmtDur(seconds * 1000) : fmtMin((w.end ?? w.start) - w.start), l: 'Durata' },
    { icon: Flame, color: '#ff6b5a', v: a.origin && !energy ? 'N/D' : `${fmtN(energy)} kcal`, l: w.kcal != null || a.origin ? 'Calorie' : 'Calorie stimate', on: () => setKcalOpen(true) },
    ...(a.km ? [{ icon: MapPin, color: '#2fd27a', v: fmtKm(a.km), l: 'Distanza' }] : []),
    ...(pace ? [{ icon: Gauge, color: '#8f7bff', v: pace, l: pace.includes('km/h') ? 'Velocità media' : 'Passo medio' }] : []),
    ...(!a.origin ? [{ icon: Zap, color: '#ffa53d', v: EFFORT[a.effort], l: 'Intensità' }] : []),
  ]
  return (
    <div className="min-h-full pb-12">
      <Header title={w.name} sub={`${fmtDay(dayKey(w.start))} · ${hhmm(new Date(w.start))}`} />
      <div className="px-5">
        <div className="mt-3 flex justify-center">
          <Tile icon={workoutIcon(sport.icon)} color={SPORT_GROUP_COLOR[sport.group]} size={64} />
        </div>
        {a.origin && <p className="mt-2 text-center text-sm text-mute">{a.origin.name} · {a.origin.sourceId === 'garmin.tcx' ? 'File TCX' : 'Apple Salute'}</p>}
        <div className="mt-5 grid grid-cols-2 gap-2">
          {tiles.map((t) => (
            <Card key={t.l} className="relative !p-3.5" onClick={'on' in t ? t.on : undefined}>
              <Tile icon={t.icon} color={t.color} size={24} />
              <div className="num mt-2 text-[18px] font-semibold">{t.v}</div>
              <div className="text-[11.5px] text-mute">{t.l}</div>
              {'on' in t && <Pencil size={13} className="absolute top-3.5 right-3.5 text-dim" />}
            </Card>
          ))}
        </div>
        <Btn variant="dark" icon={Pencil} className="mt-5 w-full" onClick={() => nav.push(<ActivityScreen id={w.id} />)}>
          Modifica
        </Btn>
        {!inRoutines && (
          <Btn
            variant="dark"
            icon={saved ? Check : Bookmark}
            disabled={saved}
            className="mt-2 w-full"
            onClick={() => {
              useStore.getState().saveRoutine(routineFor({ sport: a.sport, effort: a.effort, minutes: min, km: a.km, kcal: w.kcal }, w.name))
              setSaved(true)
              success()
            }}
          >
            {saved ? 'Salvata tra i miei allenamenti' : 'Salva come routine'}
          </Btn>
        )}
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
      <KcalSheet w={w} open={kcalOpen} onClose={() => setKcalOpen(false)} />
    </div>
  )
}
