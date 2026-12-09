/** Riepiloghi di settimana, mese e anno: si scelgono le parti, poi PDF, immagine PNG, testo o CSV. */
import { useShallow } from 'zustand/react/shallow'
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText, Image as ImageIcon, Share2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { exName, useExDB } from '../lib/exercises'
import { saveBinaryFile, saveCanvasImage, saveTextFile, shareText } from '../lib/files'
import { HEAT_GRADIENT } from '../lib/heatmap'
import { renderReportImage } from '../lib/reportImage'
import { success, tap } from '../lib/native'
import { buildPdf } from '../lib/pdf'
import { buildReport, periodRange, reportCsv, reportText, SECTIONS, type Period, type Range, type Section } from '../lib/report'
import { APP_NAME } from '../lib/version'
import MuscleMap from '../ui/heatmap/MuscleMap'
import PeriodPicker, { newSpan, spanDays, spanFile, spanText, type Span } from '../ui/PeriodPicker'
import { Btn, Card, cx, Header, Segmented, SectionTitle, Sheet } from '../ui/kit'

const NAMES: Record<Period, string> = { week: 'Riepilogo settimanale', month: 'Riepilogo mensile', year: 'Riepilogo annuale' }
const SLUG: Record<Period, string> = { week: 'settimana', month: 'mese', year: 'anno' }
const STORE = 'flex-report-sections'

const savedSections = (): Section[] => {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? '') as Section[]
    return SECTIONS.map((s) => s.id).filter((id) => v.includes(id))
  } catch {
    // la figura del corpo si aggiunge quando la si vuole
    return SECTIONS.map((s) => s.id).filter((id) => id !== 'figura')
  }
}

export default function Summaries({ start = 'week', previous }: { start?: Period; /** apre il periodo appena concluso */ previous?: boolean }) {
  const { profile, targets, workouts, log, body, water, steps, sleep, bump } = useStore(useShallow((x) => ({ profile: x.profile, targets: x.targets, workouts: x.workouts, log: x.log, body: x.body, water: x.water, steps: x.steps, sleep: x.sleep, bump: x.bump })))
  const byId = useExDB((s) => s.byId)
  const [period, setPeriod] = useState<Period>(start)
  const [offset, setOffset] = useState(previous ? -1 : 0)
  const [sections, setSections] = useState<Section[]>(savedSections)
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState('')
  const [csvOpen, setCsvOpen] = useState(false)
  const [span, setSpan] = useState<Span>(() => ({ ...newSpan('30'), kind: 'shown' }))

  const range = periodRange(period, offset)
  const data = { profile, targets, workouts, log, body, water, steps, sleep }
  const blocks = useMemo(
    () => buildReport({ profile, targets, workouts, log, body, water, steps, sleep }, range, sections, byId, (id) => exName(byId[id])),
    [profile, targets, workouts, log, body, water, steps, sleep, range.from, range.to, sections, byId],
  )
  const title = `${NAMES[period]}${profile.name ? ` di ${profile.name}` : ''}`
  const file = `flex-${SLUG[period]}-${range.from}`

  // CSV: il periodo mostrato oppure gli ultimi giorni (fino a 365) o date a scelta
  const csvRange: Range = { ...spanDays(span, range), label: spanText(span, range) }
  const csvFile = span.kind === 'shown' ? `${file}.csv` : `flex-riepilogo-${spanFile(span, range)}.csv`
  const csvDays = useMemo(() => (csvOpen ? Math.max(0, reportCsv(data, csvRange, sections).split('\r\n').length - 1) : 0), [csvOpen, profile, targets, workouts, log, body, water, steps, sleep, csvRange.from, csvRange.to, sections])

  const toggle = (id: Section) => {
    tap()
    const next = sections.includes(id) ? sections.filter((x) => x !== id) : SECTIONS.map((s) => s.id).filter((x) => x === id || sections.includes(x))
    setSections(next)
    localStorage.setItem(STORE, JSON.stringify(next))
  }

  const run = async (task: () => Promise<unknown>, done: string) => {
    setMsg('')
    try {
      const r = await task()
      if (r === 'cancelled') return
      bump('export')
      success()
      setMsg(r === 'copied' ? 'Testo copiato negli appunti' : done)
    } catch {
      // chiudere il pannello di condivisione non è un errore da segnalare
      setMsg('')
    }
  }

  const withNote = () => (note.trim() ? [...blocks, { title: 'Note', note: note.trim() }] : blocks)
  const footer = `Creato con ${APP_NAME} · dati inseriti dall’utente, valori indicativi`
  const pdf = () => run(() => saveBinaryFile(`${file}.pdf`, buildPdf(title, range.label, withNote(), footer), 'application/pdf'), 'PDF pronto')
  const png = () => run(async () => saveCanvasImage(await renderReportImage(title, range.label, withNote(), footer), `${file}.png`), 'Immagine pronta')

  return (
    <div className="min-h-full pb-12">
      <Header title="Riepiloghi" />
      <div className="px-5">
        <Segmented
          value={period}
          onChange={(v) => {
            setPeriod(v)
            setOffset(0)
          }}
          options={[
            { v: 'week', label: 'Settimana' },
            { v: 'month', label: 'Mese' },
            { v: 'year', label: 'Anno' },
          ]}
        />
        <div className="mt-3 flex items-center justify-between gap-2">
          <button aria-label="Periodo precedente" onClick={() => setOffset(offset - 1)} className="press flex h-10 w-10 items-center justify-center rounded-full bg-s2">
            <ChevronLeft size={20} />
          </button>
          <span className="num text-center text-[15px] font-semibold">{range.label}</span>
          <button aria-label="Periodo successivo" disabled={offset >= 0} onClick={() => setOffset(offset + 1)} className="press flex h-10 w-10 items-center justify-center rounded-full bg-s2 disabled:opacity-30">
            <ChevronRight size={20} />
          </button>
        </div>

        <SectionTitle>Contenuto</SectionTitle>
        <div className="flex flex-wrap gap-1.5">
          {SECTIONS.map((s) => (
            <button key={s.id} aria-pressed={sections.includes(s.id)} onClick={() => toggle(s.id)} className={cx('press rounded-full px-3.5 py-2 text-[13px] font-semibold', sections.includes(s.id) ? 'bg-accent text-on-accent' : 'bg-s2 text-mute')}>
              {s.label}
            </button>
          ))}
        </div>

        {blocks.map((b) => (
          <Card key={b.title} className="mt-2.5">
            <div className="mb-1 text-[15px] font-semibold">{b.title}</div>
            {(b.rows ?? []).map(([k, v]) => (
              <div key={k} className="num flex items-start justify-between gap-4 border-t border-line py-2 text-[13px] first:border-t-0">
                <span className="shrink-0 text-mute">{k}</span>
                <span className="text-right font-medium">{v}</span>
              </div>
            ))}
            {b.figure && (
              <div className="mt-2">
                <MuscleMap fills={b.figure.fills} />
                <div className="mt-3 h-1.5 rounded-full" style={{ background: HEAT_GRADIENT }} />
                <div className="mt-1 flex justify-between text-[11px] text-dim">
                  <span>Poche serie</span>
                  <span>20 o più a settimana</span>
                </div>
              </div>
            )}
          </Card>
        ))}
        {!blocks.length && <div className="py-8 text-center text-[13.5px] text-mute">Scegli almeno una parte da includere</div>}

        <SectionTitle>Note (facoltative)</SectionTitle>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          placeholder="Domande o informazioni per nutrizionista, fisioterapista o coach"
          className="w-full resize-none rounded-2xl bg-s2 px-4 py-3 text-[14px] outline-none placeholder:text-dim"
        />

        <Btn icon={FileText} className="mt-4 w-full" disabled={!blocks.length} onClick={pdf}>
          Condividi PDF
        </Btn>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <Btn variant="dark" icon={ImageIcon} className="!px-3" disabled={!blocks.length} onClick={png}>
            PNG
          </Btn>
          <Btn variant="dark" icon={Share2} className="!px-3" disabled={!blocks.length} onClick={() => run(() => shareText(title, reportText(title, range.label, blocks, note)), 'Testo condiviso')}>
            Testo
          </Btn>
          <Btn variant="dark" icon={FileSpreadsheet} className="!px-3" disabled={!blocks.length} onClick={() => setCsvOpen(true)}>
            CSV
          </Btn>
        </div>
        {msg && <div className="mt-2 text-center text-[12.5px] text-mute">{msg}</div>}
        <div className="mt-3 px-1 text-[12px] leading-relaxed text-dim">Il file contiene i tuoi dati personali: condividilo solo con chi deve leggerlo.</div>
      </div>

      <Sheet open={csvOpen} onClose={() => setCsvOpen(false)} title="Esporta CSV">
        <PeriodPicker value={span} onChange={setSpan} kinds={['shown', '7', '30', '90', '180', '365', 'custom']} shown={range} />
        <div className="mt-1 px-1 text-[12.5px] text-mute">
          {SECTIONS.filter((s) => sections.includes(s.id) && s.id !== 'profilo' && s.id !== 'figura').map((s) => s.label).join(', ') || 'Nessuna parte con dati giornalieri'} · {csvDays} {csvDays === 1 ? 'riga' : 'righe'}
        </div>
        <Btn
          icon={FileSpreadsheet}
          className="mt-4 w-full"
          disabled={!csvDays}
          onClick={async () => {
            await run(() => saveTextFile(csvFile, reportCsv(data, csvRange, sections)), 'CSV pronto')
            setCsvOpen(false)
          }}
        >
          Esporta CSV
        </Btn>
        <div className="mt-3 px-1 text-[12px] leading-snug text-dim">Si può risalire fino a 365 giorni. Con «Periodo mostrato» si esporta quello aperto con le frecce, anche più vecchio. Una riga per giorno.</div>
      </Sheet>
    </div>
  )
}
