import { useShallow } from 'zustand/react/shallow'
import { CheckCircle2, ChevronRight, FileSpreadsheet, FileUp, TriangleAlert } from 'lucide-react'
import { useRef, useState } from 'react'
import { useStore } from '../store'
import { useExDB } from '../lib/exercises'
import { bodyToCSV, diaryToCSV, parseImport, workoutsToCSV, type ImportResult } from '../lib/csv'
import { readTextFile, saveTextFile } from '../lib/files'
import { success } from '../lib/native'
import { Btn, Card, cx, Segmented, Sheet, Tile, Toggle } from '../ui/kit'

const day = () => new Date().toISOString().slice(0, 10)

/** Esporta / importa CSV (diario, allenamenti, corpo) */
export default function DataSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<'export' | 'import'>('export')
  const { log, workouts, body, appendData } = useStore(useShallow((x) => ({ log: x.log, workouts: x.workouts, body: x.body, appendData: x.appendData })))
  const exs = useExDB()
  const [res, setRes] = useState<ImportResult | null>(null)
  const [err, setErr] = useState('')
  const [lbs, setLbs] = useState(false)
  const [text, setText] = useState('')
  const [done, setDone] = useState('')
  const file = useRef<HTMLInputElement>(null)

  const run = (t: string, l = lbs) => {
    const r = parseImport(t, { exercises: exs.list, existing: { workouts, log }, lbs: l })
    if ('error' in r) {
      setRes(null)
      setErr(r.error)
    } else {
      setErr('')
      setRes(r)
    }
  }

  const pick = async (f: File) => {
    setDone('')
    const t = await readTextFile(f)
    setText(t)
    run(t)
  }

  const apply = () => {
    if (!res) return
    for (const e of res.newExercises) exs.addCustom(e)
    appendData({ log: res.log, workouts: res.workouts, body: res.body })
    success()
    setDone(res.lines.join(' · '))
    setRes(null)
    setText('')
  }

  const items: { id: string; icon: typeof FileSpreadsheet; color: string; label: string; sub: string; n: number; make: () => string }[] = [
    { id: 'diario', icon: FileSpreadsheet, color: '#2fd27a', label: 'Diario alimentare', sub: `${log.length} voci`, n: log.length, make: () => diaryToCSV(log) },
    { id: 'allenamenti', icon: FileSpreadsheet, color: '#338ced', label: 'Allenamenti', sub: `${workouts.length} sessioni`, n: workouts.length, make: () => workoutsToCSV(workouts, exs.byId) },
    { id: 'corpo', icon: FileSpreadsheet, color: '#e24d8b', label: 'Corpo', sub: `${body.length} misurazioni`, n: body.length, make: () => bodyToCSV(body) },
  ]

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
        <div className="mt-4 space-y-2">
          {items.map((it) => (
            <button
              key={it.id}
              disabled={!it.n}
              onClick={() => saveTextFile(`flex-${it.id}-${day()}.csv`, it.make())}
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
      ) : (
        <div className="mt-4">
          <button onClick={() => file.current?.click()} className="press flex w-full items-center gap-3 rounded-2xl border border-dashed border-line p-4 text-left">
            <Tile icon={FileUp} color="#8f7bff" size={34} />
            <div className="flex-1">
              <div className="text-[15px] font-semibold">Scegli un file CSV</div>
              <div className="text-[12.5px] text-mute">Hevy · Strong · Samsung Health · Diario cibo · Misure</div>
            </div>
          </button>
          <input ref={file} type="file" accept=".csv,text/csv,text/comma-separated-values,application/vnd.ms-excel,text/plain" hidden onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} />

          {err && (
            <div className="mt-3 flex gap-2 rounded-2xl bg-down/10 p-3.5 text-[13px] text-down">
              <TriangleAlert size={16} className="mt-0.5 shrink-0" />
              <span>{err}</span>
            </div>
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
                      run(text, v)
                    }}
                  />
                </div>
              )}
              <Btn
                className={cx('mt-4 w-full')}
                disabled={!res.workouts.length && !res.log.length && !res.body.length}
                onClick={apply}
              >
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
            Il formato viene riconosciuto dalle intestazioni. Per SnapCalorie e altre app di diario, esporta in CSV con colonne data, alimento e calorie (opzionali: pasto, grammi, proteine, carboidrati, grassi).
          </div>
        </div>
      )}
    </Sheet>
  )
}
