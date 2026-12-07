import { Award, Bell, BookOpen, BellRing, CalendarCheck, ChevronRight, Database, Download, Droplets, FileJson, GlassWater, FileSpreadsheet, HeartPulse, Info, LayoutGrid, PhoneCall, Palette, Scale, Sparkles, Timer, Trash2, Upload, Utensils, Vibrate, Volume2, Dumbbell, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { useExDB } from '../lib/exercises'
import { muscleHeatmap } from '../lib/heatmap'
import { demoState } from '../lib/demo'
import { exportBackup, importBackup } from '../lib/backup'
import { readTextFile, saveTextFile } from '../lib/files'
import { connectHealth, healthAvailable, openHealthSettings, openHealthStore, showHealthPrivacy, syncHealth, type HealthAvail } from '../lib/health'
import { canNotify, notifStatus, requestNotif, testNotification, type NotifStatus } from '../lib/notify'
import { canExactAlarms, openExactAlarmSettings, openNotificationSettings, pinWidget } from '../lib/flex'
import { playSound } from '../lib/sound'
import { success, tap } from '../lib/native'
import { App as CapApp } from '@capacitor/app'
import { TimeField } from '../ui/extras'
import { BG_TONES, MC, type NotifSettings, type Volumes } from '../lib/theme'
import { useNav } from '../nav'
import Colors from './Colors'
import Guide from './Guide'
import { APP_BUILD, APP_NAME, APP_VERSION } from '../lib/version'
import OfflinePack from '../ui/OfflinePack'
import { RestRow } from '../ui/RestPicker'
import { Btn, Card, ConfirmSheet, cx, Header, Segmented, SectionTitle, Stepper, Tile, Toggle } from '../ui/kit'
import DataSheet from './DataTransfer'

function Line({ icon, color, label, sub, right, onClick }: { icon?: LucideIcon; color?: string; label: ReactNode; sub?: ReactNode; right?: ReactNode; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={cx('flex items-center gap-3 py-2.5', onClick && 'press cursor-pointer')}>
      {icon && <Tile icon={icon} color={color ?? '#8f8f8f'} size={30} />}
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-medium">{label}</div>
        {sub && <div className="text-[12.5px] leading-snug text-mute">{sub}</div>}
      </div>
      {right}
    </div>
  )
}

function Slider({ value, onChange, onRelease, label }: { value: number; onChange: (v: number) => void; onRelease?: () => void; label: string }) {
  return (
    <input
      type="range"
      min={0}
      max={100}
      step={5}
      aria-label={label}
      value={Math.round(value * 100)}
      onChange={(e) => onChange(Number(e.target.value) / 100)}
      onPointerUp={onRelease}
      onKeyUp={onRelease}
      className="h-2 w-full cursor-pointer accent-[var(--color-accent)]"
    />
  )
}

/** giorni della settimana come pulsanti (lunedì → domenica) */
function DayChips({ value, onToggle }: { value: number[]; onToggle: (d: number) => void }) {
  return (
    <div className="flex flex-1 gap-1">
      {[1, 2, 3, 4, 5, 6, 0].map((d) => {
        const on = value.includes(d)
        return (
          <button
            key={d}
            aria-label={DAYS_FULL[d]}
            aria-pressed={on}
            onClick={() => onToggle(d)}
            className={cx('h-9 flex-1 rounded-full text-[13px] font-semibold', on ? 'bg-accent text-on-accent' : 'bg-s3 text-mute')}
          >
            {DAYS[d]}
          </button>
        )
      })}
    </div>
  )
}

const DAYS = ['D', 'L', 'M', 'M', 'G', 'V', 'S']
const DAYS_FULL = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato']

export default function Settings() {
  const nav = useNav()
  const s = useStore((x) => x.settings)
  const set = useStore((x) => x.setSettings)
  const restSec = useStore((x) => x.restSec)
  const setRest = useStore((x) => x.setRest)
  const reset = useStore((x) => x.reset)
  const importData = useStore((x) => x.importData)
  const workouts = useStore((x) => x.workouts)
  const appendData = useStore((x) => x.appendData)
  const setProfile = useStore((x) => x.setProfile)
  const byId = useExDB((x) => x.byId)

  const [csv, setCsv] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [msg, setMsg] = useState('')
  const [hv, setHv] = useState<HealthAvail | null>(null)
  const [busy, setBusy] = useState(false)
  const [ns, setNs] = useState<NotifStatus>('unsupported')
  const [hmsg, setHmsg] = useState('')
  const [wmsg, setWmsg] = useState('')
  const [tmsg, setTmsg] = useState('')
  const [exact, setExact] = useState(true)
  const file = useRef<HTMLInputElement>(null)
  const n = s.notif
  const setN = (p: Partial<NotifSettings>) => set({ notif: { ...n, ...p } })
  const setVol = (p: Partial<Volumes>) => set({ vol: { ...s.vol, ...p } })

  const refreshHealth = () => healthAvailable().then(setHv)
  const refreshNotif = () => {
    void canExactAlarms().then(setExact)
    return notifStatus().then(setNs)
  }
  useEffect(() => {
    void refreshHealth()
    void refreshNotif()
    // al ritorno dalle impostazioni di Android rilegge i permessi
    const sub = CapApp.addListener('appStateChange', (st) => {
      if (st.isActive) {
        void refreshHealth()
        void refreshNotif()
      }
    })
    return () => {
      void sub.then((x) => x.remove())
    }
  }, [])

  /** gli interruttori cambiano sempre subito; il permesso di sistema si chiede la prima volta che se ne attiva uno */
  const toggleN = async (p: Partial<NotifSettings>) => {
    setN(p)
    tap()
    if (Object.values(p).some((v) => v === true) && ns !== 'granted' && canNotify) setNs(await requestNotif())
  }

  const askNotif = async () => {
    const r = await requestNotif()
    setNs(r)
    // se Android non mostra più la richiesta, porta alle impostazioni di sistema
    if (r !== 'granted') await openNotificationSettings()
  }

  const testNotif = async () => {
    setTmsg('')
    const r = await testNotification()
    setTmsg(r.msg)
    if (!r.ok) void refreshNotif()
  }

  const connect = async () => {
    setBusy(true)
    setHmsg('')
    const r = await connectHealth()
    if (r.ok) set({ health: true })
    setHmsg(r.msg)
    await refreshHealth()
    setBusy(false)
  }
  const sync = async () => {
    setBusy(true)
    setHmsg('')
    try {
      const r = await syncHealth(30)
      appendData({ body: r.body, steps: r.stepsByDay, sleep: r.sleepByDay })
      const p: Parameters<typeof setProfile>[0] = {}
      if (r.stepsAvg) p.steps = r.stepsAvg
      if (r.sleepAvg) p.sleep = r.sleepAvg
      if (Object.keys(p).length) setProfile(p)
      success()
      setHmsg(`Sincronizzato: ${r.body.length} misure${r.stepsAvg ? ` · ${r.stepsAvg} passi/giorno` : ''}${r.sleepAvg ? ` · ${r.sleepAvg} h di sonno` : ''}`)
    } catch {
      setHmsg('Sincronizzazione non riuscita')
    }
    setBusy(false)
  }
  const healthTap = () => {
    if (busy) return
    if (!hv?.ok) void refreshHealth()
    else if (!s.health) void connect()
    else void sync()
  }

  const addWidget = async () => {
    const ok = await pinWidget()
    setWmsg(ok ? 'Conferma l’aggiunta nella schermata che si è aperta' : 'Tieni premuto sulla Home → Widget → Flex')
  }

  const exportHeat = () => {
    const out = Object.fromEntries(([7, 30, 90] as const).map((d) => [d, muscleHeatmap(workouts, byId, d)]))
    return saveTextFile(`flex-muscoli-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(out, null, 2), 'application/json')
  }

  return (
    <div className="pb-16">
      <Header title="Impostazioni" />
      <div className="px-5">
        {/* aspetto */}
        <SectionTitle>Aspetto</SectionTitle>
        <Card className="!py-1.5">
          <Line
            icon={Palette}
            color="#8f7bff"
            label="Colore"
            sub={`Sfondo ${BG_TONES[s.bg]?.label.toLowerCase() ?? 'nero'}, testi e nutrienti`}
            onClick={() => nav.push(<Colors />)}
            right={
              <span className="flex items-center gap-1">
                {[MC.p, MC.c, MC.f, 'var(--color-accent)'].map((c) => (
                  <span key={c} className="h-3.5 w-3.5 rounded-full border border-line" style={{ background: c }} />
                ))}
                <ChevronRight size={18} className="ml-1 text-dim" />
              </span>
            }
          />
        </Card>

        {/* allenamento */}
        <SectionTitle>Allenamento</SectionTitle>
        <Card className="!py-2">
          <div className="py-1.5">
            <RestRow value={restSec} onChange={setRest} />
          </div>
          <Line icon={Vibrate} color="#22c3a6" label="Vibrazione" right={<Toggle on={s.haptics} onChange={(haptics) => set({ haptics })} label="Vibrazione" />} />
          <div className="border-t border-line" />
          <Line
            icon={PhoneCall}
            color="#4f8cff"
            label="Pausa durante le chiamate"
            sub="Ferma il tempo da solo e riparte a fine chiamata"
            right={<Toggle on={s.autoPause} onChange={(autoPause) => set({ autoPause })} label="Pausa durante le chiamate" />}
          />
          <div className="border-t border-line py-3">
            <div className="mb-2 text-[15px] font-medium">La settimana inizia di</div>
            <Segmented
              value={String(s.weekStart)}
              onChange={(v) => set({ weekStart: Number(v) as 0 | 1 })}
              options={[
                { v: '1', label: 'Lunedì' },
                { v: '0', label: 'Domenica' },
              ]}
            />
          </div>
        </Card>

        {/* suoni e volumi */}
        <SectionTitle>Suoni e volumi</SectionTitle>
        <Card className="!py-2">
          <Line icon={Volume2} color="#a78bfa" label="Suoni" sub="Fine serie, record e fine recupero" right={<Toggle on={s.sounds} onChange={(sounds) => set({ sounds })} label="Suoni" />} />
          {s.sounds && (
            <div className="anim-fade flex flex-col gap-3 border-t border-line pt-3 pb-2">
              {(
                [
                  ['master', 'Generale', null],
                  ['fx', 'Animazioni', 'set'],
                  ['notif', 'Notifiche', 'rest'],
                ] as const
              ).map(([k, label, test]) => (
                <div key={k}>
                  <div className="mb-1 flex items-center justify-between text-[13.5px]">
                    <span className="font-medium">{label}</span>
                    <span className="num text-mute">{Math.round(s.vol[k] * 100)}%</span>
                  </div>
                  <Slider value={s.vol[k]} label={label} onChange={(v) => setVol({ [k]: v })} onRelease={() => playSound(test ?? 'pr')} />
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* acqua */}
        <SectionTitle>Acqua</SectionTitle>
        <Card className="!py-2">
          <Line icon={GlassWater} color="#22b8f0" label="Dimensione del bicchiere" sub="Quanto aggiunge ogni bicchiere" />
          <div className="pb-2">
            <Stepper value={s.glassMl} step={50} min={50} max={1000} int unit="ml" onChange={(glassMl) => set({ glassMl })} />
          </div>
        </Card>

        {/* notifiche */}
        <SectionTitle>Notifiche</SectionTitle>
        {!canNotify && <div className="mb-2 px-1 text-[12.5px] text-dim">Le notifiche funzionano nell’app Android. Le scelte restano salvate.</div>}
        <Card className="!py-2">
          {canNotify && ns !== 'granted' && (
            <div className="mb-1 flex items-center gap-3 rounded-2xl bg-warn/12 p-3">
              <BellRing size={20} className="shrink-0 text-warn" />
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold">Notifiche disattivate in Android</div>
                <div className="text-[12.5px] leading-snug text-mute">Attivale per ricevere gli avvisi qui sotto.</div>
              </div>
              <Btn className="!h-9 !px-4 !text-[13px]" onClick={askNotif}>
                Attiva
              </Btn>
            </div>
          )}
          <Line icon={Dumbbell} color="#ff6b5a" label="Allenamento in corso" sub="Notifica fissa con tempo e serie" right={<Toggle on={n.workout} onChange={(v) => toggleN({ workout: v })} label="Allenamento in corso" />} />
          <div className="border-t border-line" />
          <Line icon={Timer} color="#22c3a6" label="Fine recupero" sub="Avviso quando si riparte" right={<Toggle on={n.rest} onChange={(v) => toggleN({ rest: v })} label="Fine recupero" />} />
          <div className="border-t border-line" />
          <Line icon={Utensils} color="#ffa53d" label="Pasti" sub="Promemoria per registrare" right={<Toggle on={n.meals} onChange={(v) => toggleN({ meals: v })} label="Pasti" />} />
          {n.meals && (
            <div className="anim-fade grid grid-cols-2 gap-2 pb-2">
              {(['colazione', 'pranzo', 'spuntino', 'cena'] as const).map((m) => (
                <div key={m} className="flex items-center justify-between rounded-xl bg-s1 px-3 py-1.5">
                  <span className="text-[13px] text-mute capitalize">{m}</span>
                  <TimeField value={n.mealTimes[m]} title={m[0].toUpperCase() + m.slice(1)} onChange={(v) => setN({ mealTimes: { ...n.mealTimes, [m]: v } })} />
                </div>
              ))}
            </div>
          )}
          <div className="border-t border-line" />
          <Line icon={Droplets} color="#22b8f0" label="Acqua" sub="Tra le 09 e le 21" right={<Toggle on={n.water} onChange={(v) => toggleN({ water: v })} label="Acqua" />} />
          {n.water && (
            <div className="anim-fade pb-2">
              <Segmented
                value={String(n.waterEvery)}
                onChange={(v) => setN({ waterEvery: Number(v) })}
                options={[
                  { v: '1', label: 'ogni 1 h' },
                  { v: '2', label: '2 h' },
                  { v: '3', label: '3 h' },
                  { v: '4', label: '4 h' },
                ]}
              />
            </div>
          )}
          <div className="border-t border-line" />
          <Line icon={Scale} color="#4f8cff" label="Pesata settimanale" right={<Toggle on={n.weigh} onChange={(v) => toggleN({ weigh: v })} label="Pesata settimanale" />} />
          {n.weigh && (
            <div className="anim-fade flex items-center gap-2 pb-2">
              <div className="flex flex-1 gap-1">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <button
                    key={d}
                    aria-label={DAYS_FULL[d]}
                    aria-pressed={n.weighDay === d}
                    onClick={() => setN({ weighDay: d })}
                    className={cx('h-9 flex-1 rounded-full text-[13px] font-semibold', n.weighDay === d ? 'bg-accent text-on-accent' : 'bg-s3 text-mute')}
                  >
                    {DAYS[d]}
                  </button>
                ))}
              </div>
              <TimeField value={n.weighTime} title="Orario pesata" onChange={(v) => setN({ weighTime: v })} />
            </div>
          )}
          <div className="border-t border-line" />
          <Line icon={CalendarCheck} color="#2fd27a" label="Giorni di allenamento" right={<Toggle on={n.train} onChange={(v) => toggleN({ train: v })} label="Giorni di allenamento" />} />
          {n.train && (
            <div className="anim-fade flex items-center gap-2 pb-2">
              <DayChips value={n.trainDays} onToggle={(d) => setN({ trainDays: n.trainDays.includes(d) ? n.trainDays.filter((x) => x !== d) : [...n.trainDays, d] })} />
              <TimeField value={n.trainTime} title="Orario allenamento" onChange={(v) => setN({ trainTime: v })} />
            </div>
          )}
          <div className="border-t border-line" />
          <Line icon={Award} color="#ffd60a" label="Obiettivi e record" sub="Quando ne raggiungi uno" right={<Toggle on={n.medals} onChange={(v) => toggleN({ medals: v })} label="Obiettivi e record" />} />
          <div className="border-t border-line" />
          <Line icon={LayoutGrid} color="#d65cff" label="Riepilogo settimanale" sub="La domenica sera" right={<Toggle on={n.summary} onChange={(v) => toggleN({ summary: v })} label="Riepilogo settimanale" />} />
          {n.summary && (
            <div className="anim-fade flex items-center justify-between pb-2">
              <span className="text-[13px] text-mute">Orario</span>
              <TimeField value={n.summaryTime} title="Orario riepilogo" onChange={(v) => setN({ summaryTime: v })} />
            </div>
          )}
          {canNotify && (
            <>
              <div className="border-t border-line" />
              <Line icon={Bell} color="#8f8f8f" label="Categorie di notifica" sub="Suono, vibrazione e importanza di ognuna, in Android" onClick={openNotificationSettings} right={<ChevronRight size={18} className="text-dim" />} />
              {!exact && (
                <>
                  <div className="border-t border-line" />
                  <Line icon={Timer} color="#ffa53d" label="Orari precisi" sub="Android li nega: i promemoria possono arrivare in ritardo" onClick={openExactAlarmSettings} right={<span className="rounded-full bg-s3 px-3 py-1 text-[12.5px] font-semibold">Consenti</span>} />
                </>
              )}
              <div className="border-t border-line" />
              <Line icon={BellRing} color="#4f8cff" label="Notifica di prova" sub="Controlla che arrivino" onClick={testNotif} />
              {tmsg && <div className="pb-2 pl-[42px] text-[12.5px] text-warn">{tmsg}</div>}
            </>
          )}
        </Card>

        {/* widget */}
        <SectionTitle>Widget</SectionTitle>
        <Card className="!py-2">
          <Line icon={LayoutGrid} color="#2fd27a" label="Widget per la Home" sub="Calorie, allenamenti e acqua di oggi" onClick={addWidget} right={<span className="rounded-full bg-s3 px-3 py-1 text-[12.5px] font-semibold">Aggiungi</span>} />
          {wmsg && <div className="pb-2 pl-[42px] text-[12.5px] text-warn">{wmsg}</div>}
        </Card>

        {/* salute */}
        <SectionTitle>Salute</SectionTitle>
        <Card className="!py-2">
          <Line
            icon={HeartPulse}
            color="#ff5a5f"
            label="Health Connect"
            onClick={healthTap}
            sub={hv == null ? 'Controllo…' : hv.ok ? (s.health ? 'Collegato · peso, grasso, passi e sonno' : 'Disponibile: tocca Collega') : (hv.reason ?? 'Non disponibile')}
            right={s.health && hv?.ok ? <span className="rounded-full bg-up/15 px-2.5 py-0.5 text-[11.5px] font-semibold text-up">Attivo</span> : undefined}
          />
          <div className="flex gap-2 pb-2">
            {hv?.ok && !s.health && (
              <Btn className="!h-10 flex-1" disabled={busy} onClick={connect}>
                Collega
              </Btn>
            )}
            {hv?.ok && s.health && (
              <>
                <Btn className="!h-10 flex-1" disabled={busy} onClick={sync}>
                  Sincronizza
                </Btn>
                <Btn variant="dark" className="!h-10 flex-1" onClick={openHealthSettings}>
                  Permessi
                </Btn>
              </>
            )}
            {!hv?.ok && (
              <>
                {hv?.store && (
                  <Btn className="!h-10 flex-1" onClick={openHealthStore}>
                    Installa / aggiorna
                  </Btn>
                )}
                <Btn variant="dark" className="!h-10 flex-1" disabled={busy} onClick={refreshHealth}>
                  Riprova
                </Btn>
              </>
            )}
          </div>
          {hmsg && <div className="pb-2 text-[12.5px] text-warn">{hmsg}</div>}
          {hv?.ok && (
            <button onClick={showHealthPrivacy} className="press pb-2 text-[12.5px] font-medium text-mute underline-offset-2">
              Come usiamo i dati di salute
            </button>
          )}
        </Card>

        {/* dati */}
        <SectionTitle>Dati</SectionTitle>
        <Card className="!py-1.5">
          <Line icon={FileSpreadsheet} color="#2fd27a" label="Importa / esporta CSV" sub="Hevy, Strong, Samsung Health, diario" onClick={() => setCsv(true)} />
          <Line icon={Download} color="#338ced" label="Esporta backup" onClick={() => exportBackup()} />
          <Line icon={Upload} color="#4f8cff" label="Importa backup" onClick={() => file.current?.click()} />
          <Line icon={FileJson} color="#a78bfa" label="Esporta mappa muscoli" sub="JSON · 7, 30 e 90 giorni" onClick={exportHeat} />
          <Line icon={Sparkles} color="#ffa53d" label="Carica dati demo" onClick={() => importData(demoState())} />
          <Line icon={Trash2} color="#ff5a5f" label="Cancella tutto" onClick={() => setConfirm(true)} />
        </Card>
        {msg && <div className="mt-2 px-1 text-[12.5px] text-warn">{msg}</div>}
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try {
              await importBackup(await readTextFile(f))
              setMsg('Backup ripristinato')
            } catch {
              setMsg('File non valido')
            }
          }}
        />

        <SectionTitle>Offline</SectionTitle>
        <OfflinePack />

        <SectionTitle>Info</SectionTitle>
        <Card className="!py-1.5">
          <Line icon={BookOpen} color="#4f8cff" label="Guida di Flex" sub="Sezioni, voti, ricette e funzioni" onClick={() => nav.push(<Guide />)} right={<ChevronRight size={18} className="text-dim" />} />
          <Line icon={Database} color="#ff9f2f" label="Ricette" right={<span className="text-[13.5px] text-mute">TheMealDB</span>} />
          <Line icon={Database} color="#22c3a6" label="Alimenti generici" right={<span className="text-[13.5px] text-mute">CREA · USDA · cucina europea</span>} />
          <Line icon={Database} color="#ff8a3d" label="Prodotti confezionati" right={<span className="text-[13.5px] text-mute">Open Food Facts · Europa</span>} />
          <Line icon={Database} color="#d65cff" label="Esercizi" right={<span className="text-[13.5px] text-mute">free-exercise-db</span>} />
          <Line icon={Database} color="#338ced" label="Modello 3D" right={<span className="text-[13.5px] text-mute">BodyParts3D</span>} />
          <Line icon={Info} color="#8a8a8a" label="Versione" right={<span className="num text-[13.5px] text-mute">{APP_NAME} {APP_VERSION} ({APP_BUILD})</span>} />
        </Card>
        <div className="mt-4 px-1 text-[11.5px] leading-relaxed text-dim">I valori nutrizionali sono indicativi. {APP_NAME} non sostituisce il parere di un medico o di un nutrizionista.</div>
        <div className="mt-2 px-1 text-[11.5px] leading-relaxed text-dim">Modello anatomico: BodyParts3D, © The Database Center for Life Science, licenza CC Attribution-Share Alike 2.1 Japan.</div>
      </div>

      <DataSheet open={csv} onClose={() => setCsv(false)} />
      <ConfirmSheet
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={reset}
        icon={Trash2}
        title="Cancellare tutti i dati?"
        sub="Allenamenti, pasti e misure verranno eliminati da questo dispositivo."
        action="Cancella"
      />
    </div>
  )
}
