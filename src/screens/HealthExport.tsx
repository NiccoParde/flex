import { registerPlugin } from '@capacitor/core'
import { useState } from 'react'
import { dayKey, dayTotals } from '../lib/calc'
import { exportRows, type ExportRow } from '../lib/healthExport'
import { useStore } from '../store'
import { Btn, Sheet, Toggle } from '../ui/kit'

const writer = registerPlugin<{
      save(options: { records: Omit<ExportRow, 'label'>[] }): Promise<{ saved: number; unverified: number }>
}>('HealthExport')

export default function HealthExport() {
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(dayKey())
  const [wake, setWake] = useState('')
  const [selected, select] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [message, report] = useState('')
  const log = useStore(s => s.log)
  const body = useStore(s => s.body.find(b => b.date === date))
  const water = useStore(s => s.water[date])
  const sleep = useStore(s => s.sleepAuto[date] ? 0 : s.sleep[date])
  const workouts = useStore(s => s.workouts)
  const rows = open ? exportRows({ date, body, water, sleep, workouts, meals: dayTotals(log, date), wake }) : []
  const key = (r: ExportRow) => r.kind + '.' + r.id
  const chosen = rows.filter(r => selected.includes(key(r)))
  function reset() {
    report('')
    select([])
    setWake('')
  }
  async function send() {
    if (busy || !chosen.length) return
    setBusy(true)
    report('')
    try {
      const result = await writer.save({ records: chosen.map(({ label: _label, ...sample }) => sample) })
      report('Richiesta di salvataggio completata per ' + result.saved + ' valori. iOS non comunica a Flex se hai negato l’accesso. Controlla Salute → Profilo → App → Flex per confermare quali categorie consentire.')
      select([])
    } catch (e) {
      report(e instanceof Error ? e.message : 'Invio non riuscito. Riprova con iPhone sbloccato.')
    } finally {
      setBusy(false)
    }
  }
  return <>
    <Btn className="mb-2 w-full" variant="dark" onClick={() => { reset(); setDate(dayKey()); setOpen(true) }}>Scrivi su Salute</Btn>
    <Sheet open={open} title="Scrivi su Salute" onClose={() => { if (!busy) setOpen(false) }}>
      <label className="flex items-center justify-between gap-2 py-2 font-semibold">Giorno
        <input type="date" disabled={busy} className="rounded-xl bg-s3 p-2" max={dayKey()} value={date}
          onChange={e => { reset(); setDate(e.target.value) }} />
      </label>
      <p className="py-2 text-sm text-mute">Scegli cosa inviare. Acqua e nutrienti sono totali giornalieri. I valori senza orario vengono registrati a mezzogiorno o, se precedente, all’ora attuale.</p>
      {sleep > 0 && <label className="flex items-center justify-between py-2">Risveglio per {sleep} h di sonno
        <input className="rounded-xl bg-s3 p-2" type="time" value={wake} disabled={busy}
          onChange={e => { setWake(e.target.value); select(selected.filter(k => !k.startsWith('sleep.'))); report('') }} />
      </label>}
      {sleep > 0 && wake && !rows.some(r => r.kind === 'sleep') && <p className="text-sm text-warn">Verifica che il risveglio sia già avvenuto.</p>}
      {!rows.length && <p className="py-3 text-sm text-mute">Nessun valore esportabile per questo giorno.</p>}
      {rows.map(r => <div key={key(r)} className="flex items-center justify-between gap-3 border-b border-line py-3">
        <span>{r.label}</span>
        <Toggle label={r.label} on={selected.includes(key(r))} onChange={on => {
          if (!busy) { report(''); select(on ? [...selected, key(r)] : selected.filter(k => k !== key(r))) }
        }} />
      </div>)}
      <p className="mt-4 text-xs text-mute">Se reinvii un valore, Flex aggiorna la propria voce. Evita di inviare dati già presenti da altre app. Le eliminazioni in Flex non cancellano i dati in Salute.</p>
      <div role="status" className="my-3 text-sm">{message}</div>
      <Btn className="w-full" disabled={busy || !chosen.length} onClick={() => void send()}>{busy ? 'Invio…' : 'Invia a Salute (' + chosen.length + ')'}</Btn>
    </Sheet>
  </>
}
