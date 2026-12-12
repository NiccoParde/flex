import { isIOS } from '../lib/flex'
import { Award, Bell, BookOpen, BellRing, CalendarCheck, ChevronRight, Database, Download, Droplets, FileJson, FileSpreadsheet, HeartPulse, Info, LayoutGrid, PhoneCall, Palette, Scale, GraduationCap, ShieldCheck, Smartphone, Music, Heart, FileText, CalendarRange, CalendarDays, Share2, Timer, Trash2, Upload, Utensils, Vibrate, Volume2, Dumbbell, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { useExDB } from '../lib/exercises'
import { muscleHeatmap } from '../lib/heatmap'
import { exportBackup, importBackup } from '../lib/backup'
import { readTextFile, saveTextFile } from '../lib/files'
import { connectHealth, healthAvailable, openHealthSettings, openHealthStore, showHealthPrivacy, syncHealth, type HealthAvail } from '../lib/health'
import { pushHealth, requestHealthWrite } from '../lib/healthWrite'
import { canNotify, notifStatus, requestNotif, type NotifStatus } from '../lib/notify'
import { canExactAlarms, NOTIF_LEVEL_LABEL, notifLevel, openExactAlarmSettings, openNotificationSettings, previewNotifSound } from '../lib/flex'
import { ICON_COLORS, ICON_GLYPHS } from '../lib/appIcon'
import type { PlanMode } from '../lib/types'
import { TastesSheet } from '../ui/Tastes'
import AppIcon from './AppIcon'
import Privacy from './Privacy'
import Widgets from './Widgets'
import Summaries from './Summaries'
import { startTour } from '../ui/Tour'
import { playSound } from '../lib/sound'
import { success, tap } from '../lib/native'
import { App as CapApp } from '@capacitor/app'
import { TimeField } from '../ui/extras'
import { BG_TONES, MC, type NotifSettings, type Volumes } from '../lib/theme'
import { useNav } from '../nav'
import Colors from './Colors'
import Guide from './Guide'
import { APP_NAME, APP_VERSION } from '../lib/version'
import { RestRow } from '../ui/RestPicker'
import { Btn, Card, ConfirmSheet, cx, Header, Segmented, SectionTitle, Slider, Tile, Toggle } from '../ui/kit'
import DataSheet from './DataTransfer'
import Changelog from './Changelog'
import PresetsCard from '../ui/PresetsCard'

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

const MODES: Record<PlanMode, string> = {
  standard: 'Obiettivi secondo il tuo profilo: dimagrimento, mantenimento o massa.',
  viaggio: 'Calorie di mantenimento e proteine più flessibili. Promemoria di allenamento sospesi.',
  infortunio: 'Calorie di mantenimento leggermente ridotte e più proteine. Promemoria di allenamento sospesi.',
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
  const [tastes, setTastes] = useState(false)
  const mode = useStore((x) => x.profile.mode ?? 'standard')
  const setMode = useStore((x) => x.setMode)
  const locked = useStore((x) => x.lock.on)
  const glyph = ICON_GLYPHS.find((g) => g.id === s.icon.glyph) ?? ICON_GLYPHS[0]
  const iconColor = ICON_COLORS.find((c) => c.id === s.icon.color) ?? ICON_COLORS[0]
  const [exact, setExact] = useState(true)
  const file = useRef<HTMLInputElement>(null)
  const [restore, setRestore] = useState(false)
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
      if (r.sleepAvg && !useStore.getState().profile.sleep) p.sleep = r.sleepAvg
      if (Object.keys(p).length) setProfile(p)
      success()
      setHmsg(`Sincronizzato: ${r.body.length} misure${r.stepsAvg ? ` · ${r.stepsAvg} passi/giorno` : ''}${r.sleepAvg ? ` · ${r.sleepAvg} h di sonno` : ''}`)
    } catch {
      setHmsg('Sincronizzazione non riuscita')
    }
    setBusy(false)
  }
  const toggleWrite = async (on: boolean) => {
    if (busy) return
    if (!on) return set({ healthWrite: false })
    setBusy(true)
    setHmsg('')
    try {
      if (!(await requestHealthWrite())) setHmsg('Permesso di scrittura non concesso')
      else {
        // prima si legge: ciò che arriva da altre app non va riscritto
        if (s.health) {
          const r = await syncHealth(30)
          appendData({ body: r.body, steps: r.stepsByDay, sleep: r.sleepByDay })
        }
        set({ healthWrite: true })
        const n = await pushHealth(useStore.getState())
        success()
        setHmsg(n ? `Dati inviati: ${n}` : 'Scrittura attiva')
      }
    } catch {
      setHmsg('Scrittura non riuscita')
    }
    setBusy(false)
  }
  const healthTap = () => {
    if (busy) return
    if (!hv?.ok) void refreshHealth()
    else if (!s.health) void connect()
    else void sync()
  }

  const exportHeat = () => {
    const out = Object.fromEntries(([7, 30, 90] as const).map((d) => [d, muscleHeatmap(workouts, byId, d)]))
    return saveTextFile(`flex-muscoli-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(out, null, 2), 'application/json')
  }

  return (
    <div className="pb-16">
      <Header title="Impostazioni" />
      <div className="px-5">
        {/* profilo d'uso */}
        <SectionTitle>Profilo d’uso</SectionTitle>
        <Card>
          <Segmented
            value={mode}
            onChange={(v) => {
              tap()
              setMode(v)
            }}
            options={[
              { v: 'standard', label: 'Standard' },
              { v: 'viaggio', label: 'Viaggio' },
              { v: 'infortunio', label: 'Infortunio' },
            ]}
          />
          <div className="mt-2.5 text-[12.5px] leading-snug text-mute">{MODES[mode]} Lo storico resta invariato.</div>
        </Card>

        {/* preset */}
        <SectionTitle>Preset</SectionTitle>
        <PresetsCard />

        {/* aspetto */}
        <SectionTitle>Aspetto</SectionTitle>
        <Card className="!py-1.5">
          <Line
            icon={Palette}
            color="#8f7bff"
            label="Colore"
            sub={`${s.autoTone ? 'Tema del sistema' : `Sfondo ${BG_TONES[s.bg]?.label.toLowerCase() ?? 'nero'}`}, testi e nutrienti`}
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
          {!isIOS && <>
          <div className="border-t border-line" />
          <Line
            icon={Smartphone}
            color="#4f8cff"
            label="Icona dell’app"
            sub={`${glyph.label} · ${iconColor.label.toLowerCase()}`}
            onClick={() => nav.push(<AppIcon />)}
            right={
              <span className="flex items-center gap-1">
                <span className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-line" style={{ background: iconColor.bg, color: iconColor.ink }}>
                  <glyph.icon size={17} />
                </span>
                <ChevronRight size={18} className="text-dim" />
              </span>
            }
          />
          </>}
          <div className="border-t border-line" />
          <Line icon={LayoutGrid} color="#2fd27a" label="Widget" sub="Cinque formati per la schermata Home" onClick={() => nav.push(<Widgets />)} right={<ChevronRight size={18} className="text-dim" />} />
        </Card>
        {isIOS && <p className="px-2 pt-3 text-sm text-mute">Prova Siri o Comandi Rapidi. Di’ “Apri allenamento in Flex”, “Aggiungi un pasto in Flex” o “Registra il peso in Flex”.</p>}

        {/* preferenze e riservatezza */}
        <SectionTitle>Preferenze e privacy</SectionTitle>
        <Card className="!py-1.5">
          <Line icon={Heart} color="#ff4fa0" label="Gusti alimentari" sub="Cucine, alimenti preferiti e non graditi: ordinano le ricette" onClick={() => setTastes(true)} right={<ChevronRight size={18} className="text-dim" />} />
          <div className="border-t border-line" />
          <Line icon={ShieldCheck} color="#2fd27a" label="Blocco privacy" sub={locked ? 'Attivo' : isIOS ? 'PIN, Face ID o Touch ID' : 'PIN, impronta o volto'} onClick={() => nav.push(<Privacy />)} right={<ChevronRight size={18} className="text-dim" />} />
        </Card>

        {/* allenamento */}
        <SectionTitle>Allenamento</SectionTitle>
        <Card className="!py-2">
          <div className="py-1.5">
            <RestRow value={restSec} onChange={setRest} />
          </div>
          <Line icon={Vibrate} color="#22c3a6" label="Vibrazione" right={<Toggle on={s.haptics} onChange={(haptics) => set({ haptics })} label="Vibrazione" />} />
          {!isIOS && <>
          <div className="border-t border-line" />
          <Line
            icon={PhoneCall}
            color="#4f8cff"
            label="Pausa durante le chiamate"
            sub="Ferma il tempo da solo e riparte a fine chiamata"
            right={<Toggle on={s.autoPause} onChange={(autoPause) => set({ autoPause })} label="Pausa durante le chiamate" />}
          />
          </>}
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
            <>
              <div className="border-t border-line" />
              <Line
                icon={Music}
                color="#22c3a6"
                label="Suono di apertura"
                sub="Un breve accordo dopo il caricamento"
                right={
                  <Toggle
                    on={s.introSound}
                    label="Suono di apertura"
                    onChange={(introSound) => {
                      set({ introSound })
                      if (introSound) playSound('enter')
                    }}
                  />
                }
              />
            </>
          )}
          {s.sounds && (
            <div className="anim-fade flex flex-col gap-3 border-t border-line pt-3 pb-2">
              {(
                [
                  ['master', 'Generale', null],
                  ['fx', 'Animazioni', 'set'],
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

        {/* notifiche */}
        <SectionTitle>Notifiche</SectionTitle>
        {!canNotify && <div className="mb-2 px-1 text-[12.5px] text-dim">Le notifiche funzionano nell’app Android. Le scelte restano salvate.</div>}
        <Card className="!py-2">
          {!isIOS && <>
          <div className="pt-2 pb-3">
            <div className="mb-1 flex items-center justify-between text-[15px]">
              <span className="font-medium">Volume delle notifiche</span>
              <span className="num text-[13.5px] text-mute">
                {Math.round(s.vol.notif * 100)}% · {NOTIF_LEVEL_LABEL[notifLevel(s.vol.master * s.vol.notif)]}
              </span>
            </div>
            <Slider
              value={s.vol.notif}
              label="Volume delle notifiche"
              onChange={(v) => setVol({ notif: v })}
              onRelease={() => {
                // si legge il valore appena scelto: lo stato di questa schermata può essere indietro
                const v = useStore.getState().settings.vol
                if (canNotify) previewNotifSound(notifLevel(v.master * v.notif))
                else playSound('rest')
              }}
            />
            <div className="mt-1 text-[12px] leading-snug text-dim">Fine recupero, obiettivi e promemoria. Contano anche il volume «Generale» e quello delle notifiche del telefono.</div>
          </div>
          <div className="border-t border-line" />
          </>}
          {canNotify && ns !== 'granted' && (
            <div className="mb-1 flex items-center gap-3 rounded-2xl bg-warn/12 p-3">
              <BellRing size={20} className="shrink-0 text-warn" />
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold">Notifiche disattivate</div>
                <div className="text-[12.5px] leading-snug text-mute">Attivale per ricevere gli avvisi qui sotto.</div>
              </div>
              <Btn className="!h-9 !px-4 !text-[13px]" onClick={askNotif}>
                Attiva
              </Btn>
            </div>
          )}
          <Line icon={Dumbbell} color="#ff6b5a" label="Allenamento in corso" sub={isIOS ? (locked ? "Attività in tempo reale sospese per privacy" : "Schermata di blocco e Dynamic Island") : "Notifica fissa con tempo e serie"} right={<Toggle on={n.workout} onChange={(v) => toggleN({ workout: v })} label="Allenamento in corso" />} />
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
                  { v: '1', label: 'Ogni 1 h' },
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
          <Line icon={FileText} color="#d65cff" label="Riepilogo settimanale" sub={`Ogni ${DAYS_FULL[n.summaryDay].toLowerCase()}`} right={<Toggle on={n.summary} onChange={(v) => toggleN({ summary: v })} label="Riepilogo settimanale" />} />
          {n.summary && (
            <div className="anim-fade flex gap-1 pb-2">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <button
                  key={d}
                  aria-label={DAYS_FULL[d]}
                  aria-pressed={n.summaryDay === d}
                  onClick={() => setN({ summaryDay: d })}
                  className={cx('h-9 flex-1 rounded-full text-[13px] font-semibold', n.summaryDay === d ? 'bg-accent text-on-accent' : 'bg-s3 text-mute')}
                >
                  {DAYS[d]}
                </button>
              ))}
            </div>
          )}
          <div className="border-t border-line" />
          <Line icon={CalendarRange} color="#8f7bff" label="Riepilogo mensile" sub="Il primo giorno del mese" right={<Toggle on={n.summaryMonth} onChange={(v) => toggleN({ summaryMonth: v })} label="Riepilogo mensile" />} />
          <div className="border-t border-line" />
          <Line icon={CalendarDays} color="#4f8cff" label="Riepilogo annuale" sub="Il 31 dicembre" right={<Toggle on={n.summaryYear} onChange={(v) => toggleN({ summaryYear: v })} label="Riepilogo annuale" />} />
          {(n.summary || n.summaryMonth || n.summaryYear) && (
            <div className="anim-fade flex items-center justify-between pb-2">
              <span className="text-[13px] text-mute">Orario dei riepiloghi</span>
              <TimeField value={n.summaryTime} title="Orario riepiloghi" onChange={(v) => setN({ summaryTime: v })} />
            </div>
          )}
          <div className="border-t border-line" />
          <Line icon={Share2} color="#22c3a6" label="Apri i riepiloghi" sub="PDF, PNG, testo o CSV da condividere" onClick={() => nav.push(<Summaries />)} right={<ChevronRight size={18} className="text-dim" />} />
          {canNotify && (
            <>
              <div className="border-t border-line" />
              <Line icon={Bell} color="#8f8f8f" label="Categorie di notifica" sub="Apri le impostazioni di sistema" onClick={openNotificationSettings} right={<ChevronRight size={18} className="text-dim" />} />
              {!exact && (
                <>
                  <div className="border-t border-line" />
                  <Line icon={Timer} color="#ffa53d" label="Orari precisi" sub="Android li nega: i promemoria possono arrivare in ritardo" onClick={openExactAlarmSettings} right={<span className="rounded-full bg-s3 px-3 py-1 text-[12.5px] font-semibold">Consenti</span>} />
                </>
              )}
            </>
          )}
        </Card>

        {/* salute */}
        <SectionTitle>Salute</SectionTitle>
        <Card className="!py-2">
          <Line
            icon={HeartPulse}
            color="#ff5a5f"
            label={isIOS ? "Salute di Apple" : "Health Connect"}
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
                {isIOS ? <span className="flex-1 text-xs text-mute">Gestisci i permessi in Salute → Profilo → App → Flex</span> : <Btn variant="dark" className="!h-10 flex-1" onClick={openHealthSettings}>
                  Permessi
                </Btn>}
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
          {hv?.ok && (
            <div className="flex items-center gap-3 border-t border-line py-3">
              <div className="min-w-0 flex-1">
                <div className="text-[14.5px] font-semibold">{isIOS ? "Scrivi su Salute" : "Scrivi su Health Connect"}</div>
                <div className="text-[12px] text-mute">Peso, grasso, sonno, acqua, allenamenti e pasti degli ultimi 30 giorni</div>
              </div>
              <Toggle on={!!s.healthWrite} onChange={toggleWrite} label="Condividi dati con Salute" />
            </div>
          )}
          {hmsg && <div className="pb-2 text-[12.5px] text-warn">{hmsg}</div>}
          {hv?.ok && !isIOS && (
            <button onClick={showHealthPrivacy} className="press pb-2 text-[12.5px] font-medium text-mute underline-offset-2">
              Come usiamo i dati di salute
            </button>
          )}
        </Card>

        {/* dati */}
        <SectionTitle>Dati</SectionTitle>
        <Card className="!py-1.5">
          <Line icon={FileSpreadsheet} color="#2fd27a" label="Importa / esporta CSV" sub="Hevy, Strong, Samsung Health, SnapCalorie, Diario" onClick={() => setCsv(true)} />
          <Line icon={Download} color="#338ced" label="Esporta backup" sub="Per conservare i dati o passare a un altro telefono" onClick={() => exportBackup()} />
          <Line icon={Upload} color="#4f8cff" label="Importa backup" sub="Prende il posto dei dati presenti" onClick={() => setRestore(true)} />
          <Line icon={FileJson} color="#a78bfa" label="Esporta mappa muscoli" sub="JSON" onClick={exportHeat} />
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

        <SectionTitle>Info</SectionTitle>
        <Card className="!py-1.5">
          <Line icon={GraduationCap} color="#2fd27a" label="Tutorial interattivo" sub="Un giro guidato tra le sezioni" onClick={startTour} right={<ChevronRight size={18} className="text-dim" />} />
          <Line icon={BookOpen} color="#4f8cff" label="Guida di Flex" sub="Descrizione di sezioni e funzioni" onClick={() => nav.push(<Guide />)} right={<ChevronRight size={18} className="text-dim" />} />
          <Line icon={Database} color="#ff9f2f" label="Ricette" sub="Cinque siti italiani" right={<span className="text-[13.5px] text-mute">Online</span>} />
          <Line icon={Database} color="#22c3a6" label="Alimenti generici" right={<span className="text-[13.5px] text-mute">CREA · USDA · Cucina Europea</span>} />
          <Line icon={Database} color="#ff8a3d" label="Prodotti confezionati" right={<span className="text-[13.5px] text-mute">Open Food Facts · Italia ed Europa</span>} />
          <Line icon={Database} color="#d65cff" label="Esercizi" right={<span className="text-[13.5px] text-mute">Free Exercise DB</span>} />
          <Line icon={Database} color="#338ced" label="Modello 3D" right={<span className="text-[13.5px] text-mute">BodyParts3D</span>} />
          <Line
            icon={Info}
            color="#8a8a8a"
            label="Versione"
            onClick={() => nav.push(<Changelog />)}
            right={
              <span className="num flex items-center gap-1 text-[13.5px] text-mute">
                {APP_NAME} {APP_VERSION}
                <ChevronRight size={18} className="text-dim" />
              </span>
            }
          />
        </Card>
        <div className="mt-4 px-1 text-[11.5px] leading-relaxed text-dim">I valori nutrizionali sono indicativi. {APP_NAME} non sostituisce il parere di un medico o di un nutrizionista.</div>
        <div className="mt-2 px-1 text-[11.5px] leading-relaxed text-dim">Modello anatomico: BodyParts3D, © The Database Center for Life Science, licenza CC Attribution-Share Alike 2.1 Japan.</div>
        <div className="mt-2 px-1 text-[11.5px] leading-relaxed text-dim">Ricette consultate online su Giallo Zafferano, Fatto in casa da Benedetta, Tavolartegusto, Il Cucchiaio d’Argento e Buonissimo per uso personale: testi e foto appartengono agli editori.</div>
        <div className="mt-6 text-center text-[11.5px] leading-relaxed text-mute">
          © 2026 NiccoParde · Tutti i diritti riservati
          <br />
          <span className="text-dim">I contenuti di terze parti restano soggetti alle rispettive licenze.</span>
        </div>
      </div>

      <DataSheet open={csv} onClose={() => setCsv(false)} />
      <TastesSheet open={tastes} onClose={() => setTastes(false)} />
      <ConfirmSheet
        open={restore}
        onClose={() => setRestore(false)}
        onConfirm={() => file.current?.click()}
        icon={Upload}
        title="Importare un backup?"
        sub="Pasti, allenamenti, routine e impostazioni del file prenderanno il posto di quelli presenti."
        action="Scegli il file"
      />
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
