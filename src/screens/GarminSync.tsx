import { ChevronRight, FileUp, Watch } from 'lucide-react'
import { useRef, useState } from 'react'
import { useStore } from '../store'
import { isGarminWorkout } from '../lib/workoutImport'
import { syncWorkouts, useWorkoutSync } from '../lib/workoutSync'
import { success } from '../lib/native'
import { Btn, Card, Sheet, Tile, Toggle } from '../ui/kit'

const date = (ms: number) => new Date(ms).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })

export default function GarminSync({ connected, disabled }: { connected: boolean; disabled: boolean }) {
  const [open, setOpen] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const { busy, report, error } = useWorkoutSync()
  const auto = useStore(s => s.settings.garminAuto)
  const set = useStore(s => s.setSettings)
  const latest = useStore(s => s.workouts.findLast(isGarminWorkout))
  const hidden = useStore(s => s.settings.garminHidden?.length)
  const run = async (input: 'garmin' | File) => {
    const result = await syncWorkouts(input)
    if (result?.added) success()
  }
  const summary = busy ? 'Controllo allenamenti…' : error ? 'Verifica l’importazione'
    : report ? `${report.garmin} attività Garmin · ${report.mode === 'auto' ? 'ultimi 30 giorni' : report.mode === 'tcx' ? 'file TCX' : 'in Salute'}`
    : 'Storico, permessi e file TCX'

  return <>
    <button className="press mb-2 flex w-full items-center gap-3 border-t border-line py-3 text-left" onClick={() => setOpen(true)}>
      <Tile icon={Watch} color="#338ced" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium">Garmin Connect</span>
        <span className="block text-[12.5px] text-mute">{summary}</span>
      </span>
      <ChevronRight className="text-dim" size={18} />
    </button>
    <Sheet open={open} title="Garmin Connect" onClose={() => setOpen(false)}>
      {connected ? <>
        <div className="flex items-center gap-3 py-3">
          <div className="flex-1">
            <div className="text-[15px] font-medium">Aggiorna all’apertura</div>
            <p className="text-[12.5px] text-mute">Quando torni in Flex, cerca in Salute le attività Garmin degli ultimi 30 giorni.</p>
          </div>
          <Toggle label="Aggiorna Garmin all’apertura" on={auto} onChange={garminAuto => set({ garminAuto })} />
        </div>
        <Btn className="w-full" disabled={busy || disabled} onClick={() => void run('garmin')}>
          {busy ? 'Controllo in corso…' : 'Importa storico Garmin'}
        </Btn>
        {!!hidden && <p className="mt-2 text-xs text-mute">L’importazione manuale recupera anche le attività eliminate da Flex e ancora presenti in Salute.</p>}
      </> : <p className="py-2 text-sm text-mute">Per la sincronizzazione automatica collega Salute nelle impostazioni di Flex.</p>}
      <div role="status" className="mt-3">
        {error && <p className="text-sm text-warn">{error}</p>}
        {!busy && report && <Card className="text-sm">
          <div className="mb-2 flex flex-wrap justify-between gap-1">
            <strong>{report.mode === 'auto' ? 'Ultimi 30 giorni' : report.mode === 'tcx' ? 'File TCX' : 'Storico Salute'}</strong>
            <span className="text-xs text-mute">{date(report.at)}</span>
          </div>
          <div className="num grid grid-cols-3 gap-1 text-center">
            {[[report.garmin, 'Garmin'], [report.added, report.mode === 'all' ? 'Nuovi totali' : 'Nuovi'], [report.duplicates, 'Già salvati']].map(([n, label]) =>
              <div key={label} className="rounded-xl bg-s3 py-2">
                <div className="text-xl font-semibold">{n}</div><div className="text-xs text-mute">{label}</div>
              </div>)}
          </div>
          {report.mode !== 'tcx' && <div className="mt-3 text-[12.5px] text-mute">
            {report.found ? <><div>Fonti visibili in Salute</div>
              {report.sources.map(([name, count]) => <div key={name} className="flex justify-between gap-2"><span>{name}</span><span>{count}</span></div>)}
            </> : 'Nessun allenamento esterno visibile. Salute restituisce lo stesso risultato se manca il permesso di lettura.'}
            {!!report.own && <p>Esportati da Flex ed esclusi · {report.own}</p>}
            {!!report.skipped && <p>Eliminati in Flex · {report.skipped}</p>}
          </div>}
          {!!report.invalid && <p className="mt-2 text-xs text-warn">Data o durata non valida · {report.invalid}</p>}
        </Card>}
      </div>
      {latest && <p className="mt-3 text-sm">Ultima attività in Allena → Storico<br />
        <span className="text-mute">{latest.name} · {date(latest.start)}</span></p>}
      <details className="my-4 text-sm" open={!!error || report?.garmin === 0}>
        <summary className="font-semibold">Manca un allenamento?</summary>
        <ol className="mt-2 list-decimal space-y-2 pl-5 text-mute">
          <li>In Salute → profilo → App e servizi, abilita Allenamenti in scrittura per Connect e in lettura per Flex.</li>
          <li>Apri Garmin Connect e tienila in primo piano mentre sincronizzi l’orologio.</li>
          <li>Cerca Allenamenti in Salute e controlla la fonte della sessione. Se compare Connect, riprova qui con “Importa storico Garmin”.</li>
        </ol>
      </details>
      <div className="border-t border-line pt-3">
        <p className="mb-3 text-[13px] text-mute">Per le attività assenti da Salute, apri l’attività su Garmin Connect dal browser, esporta in TCX e salva il file su iPhone. Flex importa il riepilogo senza il percorso GPS.</p>
        <input ref={file} type="file" hidden onChange={e => {
          const chosen = e.target.files?.[0]
          e.target.value = ''
          if (chosen) void run(chosen)
        }} />
        <Btn className="w-full" variant="dark" icon={FileUp} disabled={busy || disabled} onClick={() => file.current?.click()}>Importa file TCX</Btn>
      </div>
    </Sheet>
  </>
}
