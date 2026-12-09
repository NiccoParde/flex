import { useShallow } from 'zustand/react/shallow'
import { CheckCircle2, ChevronRight, FileSpreadsheet, FileUp, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { dayKey } from '../lib/calc'
import { useExDB } from '../lib/exercises'
import { bodyToCSV, diaryReady, diaryToCSV, DIARY_FIELDS, parseDiaryMapped, parseImport, workoutsToCSV, type DiaryField, type DiaryMap, type ImportResult } from '../lib/csv'
import { readTextFile, saveTextFile } from '../lib/files'
import { success } from '../lib/native'
import type { IncomingFile } from '../lib/incoming'
import PeriodPicker, { newSpan, spanDays, spanFile, type Span } from '../ui/PeriodPicker'
import { Btn, Card, cx, Segmented, Sheet, Tile, Toggle } from '../ui/kit'

const day = () => new Date().toISOString().slice(0, 10)

/** Esporta / importa CSV (diario, allenamenti, corpo); riceve anche i file condivisi con l'app */
export default function DataSheet({ open, onClose, incoming }: { open: boolean; onClose: () => void; /** file arrivato da un'altra app */ incoming?: IncomingFile | null }) {
  const [tab, setTab] = useState<'export' | 'import'>(incoming ? 'import' : 'export')
  const { log, workouts, body, appendData } = useStore(useShallow((x) => ({ log: x.log, workouts: x.workouts, body: x.body, appendData: x.appendData })))
  const exs = useExDB()
  const [res, setRes] = useState<ImportResult | null>(null)
  const [err, setErr] = useState('')
  const [lbs, setLbs] = useState(false)
  const [mdy, setMdy] = useState<boolean | undefined>(undefined)
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState('')
  // colonne del file, quando il formato non è riconosciuto
  const [cols, setCols] = useState<string[] | null>(null)
  const [map, setMap] = useState<DiaryMap>({})
  const [done, setDone] = useState('')
  const [span, setSpan] = useState<Span>(() => newSpan('all'))
  const file = useRef<HTMLInputElement>(null)

  const ctx = (o: { lbs?: boolean; mdy?: boolean; name?: string } = {}) => ({
    exercises: exs.list,
    existing: { workouts, log },
    lbs: o.lbs ?? lbs,
    mdy: o.mdy ?? mdy,
    fileName: o.name ?? fileName,
  })

  const run = (t: string, o: { lbs?: boolean; mdy?: boolean; name?: string } = {}) => {
    const r = parseImport(t, ctx(o))
    if ('error' in r) {
      setRes(null)
      setErr(r.error)
      setCols(r.columns ?? null)
      setMap(r.guess ?? {})
    } else {
      setErr('')
      setCols(null)
      setRes(r)
    }
  }

  const load = (t: string, name: string) => {
    setDone('')
    setLbs(false)
    setMdy(undefined)
    setText(t)
    setFileName(name)
    run(t, { lbs: false, mdy: undefined, name })
  }

  const pick = async (f: File) => load(await readTextFile(f), f.name)

  // un file condiviso con l'app si apre direttamente in "Importa"
  useEffect(() => {
    if (!incoming) return
    setTab('import')
    if (incoming.error) {
      setRes(null)
      setCols(null)
      setErr(incoming.error)
    } else load(incoming.text.replace(/^﻿/, ''), incoming.name)
  }, [incoming])

  /** rilegge il file con le colonne scelte */
  const remap = (next: DiaryMap, o: { mdy?: boolean } = {}) => {
    setMap(next)
    if (!diaryReady(next)) {
      setRes(null)
      return
    }
    const r = parseDiaryMapped(text, next, ctx(o))
    setRes('error' in r ? null : r)
  }

  const setField = (f: DiaryField, i: number) => {
    const next = { ...map }
    if (i < 0) delete next[f]
    else next[f] = i
    remap(next)
  }

  const apply = () => {
    if (!res) return
    for (const e of res.newExercises) exs.addCustom(e)
    appendData({ log: res.log, workouts: res.workouts, body: res.body })
    success()
    setDone(res.lines.join(' · '))
    setRes(null)
    setErr('')
    setCols(null)
    setText('')
  }

  const range = spanDays(span)
  const inRange = (d: string) => d >= range.from && d <= range.to
  const logR = useMemo(() => log.filter((l) => inRange(l.date)), [log, range.from, range.to])
  const workoutsR = useMemo(() => workouts.filter((w) => inRange(dayKey(w.start))), [workouts, range.from, range.to])
  const bodyR = useMemo(() => body.filter((b) => inRange(b.date)), [body, range.from, range.to])
  const suffix = span.kind === 'all' ? day() : spanFile(span)

  const items: { id: string; icon: typeof FileSpreadsheet; color: string; label: string; sub: string; n: number; make: () => string }[] = [
    { id: 'diario', icon: FileSpreadsheet, color: '#2fd27a', label: 'Diario alimentare', sub: `${logR.length} voci`, n: logR.length, make: () => diaryToCSV(logR) },
    { id: 'allenamenti', icon: FileSpreadsheet, color: '#338ced', label: 'Allenamenti', sub: `${workoutsR.length} sessioni`, n: workoutsR.length, make: () => workoutsToCSV(workoutsR, exs.byId) },
    { id: 'corpo', icon: FileSpreadsheet, color: '#e24d8b', label: 'Corpo', sub: `${bodyR.length} misurazioni`, n: bodyR.length, make: () => bodyToCSV(bodyR) },
  ]

  const needed = DIARY_FIELDS.filter((f) => f.need && map[f.id] == null).map((f) => f.label.toLowerCase())

  return (
    <Sheet open={open} onClose={onClose} title="Dati CSV" full>
      <Segmented
        value={tab}
        onChange={(t) => {
          setTab(t)
          setDone('')
        }}
        options={[
          { v: 'export', label: 'Esporta' },
          { v: 'import', label: 'Importa' },
        ]}
      />

      {tab === 'export' ? (
        <div className="mt-4">
          <div className="mb-2 px-1 text-[12px] text-mute">Periodo</div>
          <PeriodPicker value={span} onChange={setSpan} kinds={['7', '30', '90', '180', '365', 'all', 'custom']} beyond />
          <div className="mt-4 space-y-2">
            {items.map((it) => (
              <button
                key={it.id}
                disabled={!it.n}
                onClick={() => saveTextFile(`flex-${it.id}-${suffix}.csv`, it.make())}
                className="press flex w-full items-center gap-3 rounded-2xl bg-s2 p-3.5 text-left disabled:opacity-40"
              >
                <Tile icon={it.icon} color={it.color} size={34} />
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-semibold">{it.label}</div>
                  <div className="truncate text-[12.5px] text-mute">{it.sub}</div>
                </div>
                <ChevronRight size={18} className="text-dim" />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <button onClick={() => file.current?.click()} className="press flex w-full items-center gap-3 rounded-2xl border border-dashed border-line p-4 text-left">
            <Tile icon={FileUp} color="#8f7bff" size={34} />
            <div className="flex-1">
              <div className="text-[15px] font-semibold">Scegli un file CSV</div>
              <div className="text-[12.5px] text-mute">Hevy · Strong · Samsung Health · SnapCalorie · Diario cibo · Misure</div>
            </div>
          </button>
          <input ref={file} type="file" accept=".csv,text/csv,text/comma-separated-values,application/vnd.ms-excel,text/plain" hidden onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} />

          {err && !res && (
            <div className="mt-3 flex gap-2 rounded-2xl bg-down/10 p-3.5 text-[13px] text-down">
              <TriangleAlert size={16} className="mt-0.5 shrink-0" />
              <span>{err}</span>
            </div>
          )}

          {cols && (
            <Card className="mt-3">
              <div className="text-[15px] font-semibold">Associa le colonne</div>
              <div className="mt-0.5 text-[12.5px] text-mute">Per ogni dato scegli la colonna del file. Data, alimento e calorie sono indispensabili.</div>
              <div className="mt-3 space-y-2">
                {DIARY_FIELDS.map((f) => (
                  <label key={f.id} className="flex items-center gap-3">
                    <span className="w-[104px] shrink-0 text-[14px]">
                      {f.label}
                      {f.need && <span className="text-down"> *</span>}
                    </span>
                    <select
                      value={map[f.id] ?? -1}
                      onChange={(e) => setField(f.id, Number(e.target.value))}
                      className="h-11 min-w-0 flex-1 rounded-xl bg-s3 px-3 text-[14px] outline-none [color-scheme:inherit]"
                    >
                      <option value={-1}>{f.need ? 'Scegli…' : 'Nessuna'}</option>
                      {cols.map((c, i) => (
                        <option key={i} value={i}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              {needed.length > 0 && <div className="mt-3 text-[12.5px] text-warn">Manca: {needed.join(', ')}</div>}
            </Card>
          )}

          {res && (
            <Card className="mt-3">
              <div className="text-[12px] text-mute">Riconosciuto</div>
              <div className="text-[18px] font-bold">{res.label}</div>
              <div className="mt-2 space-y-0.5">
                {res.lines.map((l) => (
                  <div key={l} className="text-[14px]">
                    {l}
                  </div>
                ))}
                {res.warnings.map((l) => (
                  <div key={l} className="text-[12.5px] text-warn">
                    {l}
                  </div>
                ))}
              </div>
              {res.kind === 'strong' && (
                <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                  <span className="text-[14px]">Pesi in libbre (lb)</span>
                  <Toggle
                    on={lbs}
                    onChange={(v) => {
                      setLbs(v)
                      run(text, { lbs: v })
                    }}
                  />
                </div>
              )}
              {res.ambiguousDates && (
                <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
                  <div className="min-w-0">
                    <div className="text-[14px]">Date come mese/giorno</div>
                    <div className="text-[12px] text-mute">Formato americano: 12/09 = 9 dicembre</div>
                  </div>
                  <Toggle
                    on={!!mdy}
                    onChange={(v) => {
                      setMdy(v)
                      if (cols) remap(map, { mdy: v })
                      else run(text, { mdy: v })
                    }}
                    label="Date come mese/giorno"
                  />
                </div>
              )}
              <Btn className={cx('mt-4 w-full')} disabled={!res.workouts.length && !res.log.length && !res.body.length} onClick={apply}>
                Importa
              </Btn>
            </Card>
          )}

          {done && (
            <div className="mt-3 flex items-start gap-2 rounded-2xl bg-up/10 p-3.5 text-[13.5px] text-up">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
              <span>Importato: {done}</span>
            </div>
          )}

          <div className="mt-4 px-1 text-[12px] leading-snug text-dim">
            Il formato viene riconosciuto dalle intestazioni. Un file CSV si può anche condividere direttamente con Flex da un’altra app o dai file del telefono. Se non viene riconosciuto, le colonne si associano a mano.
          </div>
        </div>
      )}
    </Sheet>
  )
}
