import { ArrowRight, Camera, Dumbbell, Flame, Gauge, Minus, BicepsFlexed, Plus, TrendingDown, TrendingUp, Upload, Utensils } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { ACTIVITY, age, dayKey, fmtN, pal, sleepGoalOf, suggestTargets, tdee, targetEstimate } from '../lib/calc'
import type { Goal, Profile, Targets } from '../lib/types'
import Avatar, { toAvatar } from '../ui/Avatar'
import { AVOID, DIETS, EXPERIENCE, JOBS } from '../ui/profile-options'
import { Btn, cx, NumInput, Segmented, Tile } from '../ui/kit'
import { tap } from '../lib/native'
import { importBackup } from '../lib/backup'
import { readTextFile } from '../lib/files'
import { EMPTY_TASTES, TastesForm } from '../ui/Tastes'

const STEPS = 7

function Stepper({ label, value, unit, onChange, step = 1, min, max, color }: { label: string; value: number; unit: string; onChange: (v: number) => void; step?: number; min: number; max: number; color?: string }) {
  const digits = String(value).length
  return (
    <div className="flex items-center justify-between gap-2 rounded-3xl bg-s2 py-4 pr-4 pl-5">
      <div className="min-w-0 text-[15px] leading-tight text-mute">
        {color && <span className="mb-1.5 block h-1.5 w-6 rounded-full" style={{ background: color }} />}
        {label}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button aria-label={`${label}: meno`} className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-s3" onClick={() => onChange(Math.max(min, +(value - step).toFixed(1)))}>
          <Minus size={16} />
        </button>
        <div className="flex w-[92px] items-baseline justify-center gap-1 text-[22px] font-semibold">
          <NumInput value={value} onChange={(v) => v != null && onChange(v)} min={min} max={max} int={Number.isInteger(step)} className={cx('text-center font-semibold', digits <= 2 ? 'w-[2.5ch]' : digits === 3 ? 'w-[3.5ch]' : 'w-[4.5ch]')} />
          <span className="text-[13px] font-medium text-mute">{unit}</span>
        </div>
        <button aria-label={`${label}: più`} className="press flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-s3" onClick={() => onChange(Math.min(max, +(value + step).toFixed(1)))}>
          <Plus size={16} />
        </button>
      </div>
    </div>
  )
}

function Pills({ options, on, toggle }: { options: readonly { v: string; label: string }[]; on: (v: string) => boolean; toggle: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.v}
          aria-pressed={on(o.v)}
          onClick={() => {
            tap()
            toggle(o.v)
          }}
          className={cx('press rounded-full px-4 py-2.5 text-[13.5px] font-semibold', on(o.v) ? 'bg-accent text-on-accent' : 'bg-s2 text-mute')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

const Label = ({ children }: { children: ReactNode }) => <div className="mt-5 mb-2 px-1 text-[12.5px] text-mute">{children}</div>

/** una pagina di domande: titolo, contenuto che scorre e pulsante sempre in vista */
function Page({ title, sub, button, onNext, children }: { title: string; sub?: string; button?: string; onNext: () => void; children: ReactNode }) {
  return (
    <div className="anim-fade flex min-h-0 flex-1 flex-col">
      <h2 className="mt-8 text-[30px] font-bold tracking-tight">{title}</h2>
      {sub && <p className="mt-1 text-[13.5px] text-mute">{sub}</p>}
      <div className="no-scrollbar mt-5 min-h-0 flex-1 overflow-y-auto pb-4">{children}</div>
      <Btn onClick={onNext} className="mt-2 mb-6 shrink-0">
        {button ?? 'Continua'}
      </Btn>
    </div>
  )
}

export default function Onboarding() {
  const [step, setStep] = useState(0)
  const backup = useRef<HTMLInputElement>(null)
  const [restoreError, setRestoreError] = useState(false)
  const store = useStore()
  const [p, setP] = useState<Profile>(store.profile)
  const set = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }))
  const t = suggestTargets(p)
  // macro scritti a mano nell'ultima pagina; gli altri seguono il calcolo
  const [macros, setMacros] = useState<Partial<Pick<Targets, 'p' | 'c' | 'f'>>>({})
  const plan = { ...t, ...macros }
  const manual = Object.keys(macros).length > 0
  const macroKcal = plan.p * 4 + plan.c * 4 + plan.f * 9
  const estimate = tdee(p, p.weight)
  const [tastes, setTastes] = useState(store.tastes ?? EMPTY_TASTES)
  const pic = useRef<HTMLInputElement>(null)
  const avoid = p.avoid ?? []

  const finish = () => {
    store.setProfile({ ...p, sleep: sleepGoalOf(p) })
    store.setAuto(true)
    store.addBody({ date: dayKey(), weight: p.weight, m: {} })
    // con macro propri gli obiettivi diventano personalizzati (il calcolo automatico si riattiva dal profilo)
    if (manual) store.setTargets(macros)
    store.setTastes(tastes)
    store.finishOnboarding()
  }

  const next = () => {
    tap()
    setStep((s) => s + 1)
  }

  return (
    <div className="pt-safe pb-safe mx-auto flex h-full max-w-[480px] flex-col bg-black px-5">
      {step > 0 && (
        <div className="mt-3 flex gap-1.5">
          {Array.from({ length: STEPS }, (_, i) => (
            <div key={i} className={cx('h-1 flex-1 rounded-full transition-colors', i < step ? 'bg-accent' : 'bg-s3')} />
          ))}
        </div>
      )}

      {step === 0 && (
        <div className="anim-fade flex flex-1 flex-col">
          <div className="flex flex-1 flex-col justify-center">
            <div className="mb-8 flex gap-2">
              <Tile icon={Dumbbell} color="#ff6b5a" size={44} />
              <Tile icon={Utensils} color="#ffa53d" size={44} />
              <Tile icon={TrendingUp} color="#2fd27a" size={44} />
              <Tile icon={BicepsFlexed} color="#4f8cff" size={44} />
            </div>
            <h1 className="text-[44px] leading-[1.02] font-bold tracking-tight">
              Flex.
              <br />
              <span className="text-mute">Allenati. Nutriti. Evolvi.</span>
            </h1>
            <p className="mt-4 text-[16px] text-mute">Un’app, zero scuse: i tuoi progressi sempre in tasca.</p>
          </div>
          <div className="flex flex-col gap-3 pb-6">
            <Btn onClick={next} icon={ArrowRight}>
              Inizia ora
            </Btn>
            <Btn variant="dark" icon={Upload} onClick={() => backup.current?.click()}>
              Ripristina un backup
            </Btn>
            {restoreError && <div className="text-center text-[13px] text-down">Il file non è un backup di Flex.</div>}
            <input
              ref={backup}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                setRestoreError(false)
                try {
                  await importBackup(await readTextFile(f))
                } catch {
                  setRestoreError(true)
                }
              }}
            />
          </div>
        </div>
      )}

      {step === 1 && (
        <Page title="Dati personali" onNext={next}>
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <button onClick={() => pic.current?.click()} aria-label="Scegli la foto profilo" className="press relative shrink-0">
                {p.photo || p.name ? (
                  <Avatar p={p} size={56} />
                ) : (
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-s2">
                    <Camera size={20} />
                  </span>
                )}
              </button>
              <input
                value={p.name}
                onChange={(e) => set({ name: e.target.value })}
                placeholder="Nome"
                className="h-14 min-w-0 flex-1 rounded-3xl bg-s2 px-5 text-[17px] font-medium outline-none placeholder:text-dim"
              />
              <input
                ref={pic}
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) set({ photo: await toAvatar(f).catch(() => p.photo) })
                }}
              />
            </div>
            <Segmented
              value={p.sex}
              onChange={(sex) => set({ sex })}
              options={[
                { v: 'm', label: 'Uomo' },
                { v: 'f', label: 'Donna' },
              ]}
            />
            <Stepper label="Anno di nascita" value={p.birthYear} unit="" min={1930} max={2012} onChange={(birthYear) => set({ birthYear })} />
            <Stepper label="Altezza" value={p.height} unit="cm" min={120} max={230} onChange={(height) => set({ height })} />
            <Stepper label="Peso" value={p.weight} unit="kg" step={0.5} min={35} max={250} onChange={(weight) => set({ weight })} />
          </div>
        </Page>
      )}

      {step === 2 && (
        <Page title="Livello di attività" onNext={next}>
          <div className="flex flex-col gap-2">
            {ACTIVITY.map((a) => {
              const on = !p.precise && p.activity === a.v
              return (
                <button
                  key={a.v}
                  aria-pressed={on}
                  onClick={() => set({ activity: a.v, precise: false })}
                  className={cx('press flex items-center justify-between rounded-3xl px-5 py-4 text-left transition-colors', on ? 'bg-accent text-on-accent' : 'bg-s2')}
                >
                  <div>
                    <div className="text-[16px] font-semibold">{a.label}</div>
                    <div className={cx('text-[13px]', on ? 'text-on-accent/60' : 'text-mute')}>{a.sub}</div>
                  </div>
                  <div className="num text-[13px] font-medium opacity-60">×{a.v}</div>
                </button>
              )
            })}
            <button
              aria-pressed={!!p.precise}
              onClick={() => set({ precise: true })}
              className={cx('press flex items-center gap-4 rounded-3xl px-5 py-4 text-left transition-colors', p.precise ? 'bg-accent text-on-accent' : 'bg-s2')}
            >
              <Tile icon={Gauge} color="#4f8cff" size={34} />
              <div>
                <div className="text-[16px] font-semibold">Calcolo preciso</div>
                <div className={cx('text-[13px]', p.precise ? 'text-on-accent/60' : 'text-mute')}>Da lavoro, passi e allenamenti</div>
              </div>
            </button>
          </div>
        </Page>
      )}

      {step === 3 && (
        <Page title="Le tue abitudini" sub={p.precise ? `Livello di attività calcolato: ${fmtN(pal(p), 2)}` : undefined} onNext={next}>
          <div className="mb-2 px-1 text-[12.5px] text-mute">Lavoro</div>
          <Pills options={JOBS} on={(v) => (p.job ?? 'seduto') === v} toggle={(v) => set({ job: v as Profile['job'] })} />
          <div className="mt-4 flex flex-col gap-3">
            <Stepper label="Passi al giorno" value={p.steps ?? 6000} unit="" step={500} min={0} max={40000} onChange={(steps) => set({ steps })} />
            <Stepper label="Allenamenti / sett." value={p.trainDays ?? 3} unit="" min={0} max={7} onChange={(trainDays) => set({ trainDays })} />
            <Stepper label="Sonno medio" value={sleepGoalOf(p)} unit="ore" step={0.5} min={3} max={12} onChange={(sleep) => set({ sleep })} />
          </div>
          <Label>Esperienza in palestra</Label>
          <Pills options={EXPERIENCE} on={(v) => p.experience === v} toggle={(v) => set({ experience: p.experience === v ? undefined : (v as Profile['experience']) })} />
        </Page>
      )}

      {step === 4 && (
        <Page title="Obiettivo" onNext={next}>
          <div className="flex flex-col gap-2">
            {(
              [
                { v: 'cut', label: 'Definizione', icon: TrendingDown, color: '#ff6b5a' },
                { v: 'maintain', label: 'Mantenimento', icon: Flame, color: '#ffa53d' },
                { v: 'bulk', label: 'Massa', icon: TrendingUp, color: '#2fd27a' },
              ] as { v: Goal; label: string; icon: typeof Flame; color: string }[]
            ).map((g) => (
              <button
                key={g.v}
                aria-pressed={p.goal === g.v}
                onClick={() => set({ goal: g.v })}
                className={cx('press flex items-center gap-4 rounded-3xl px-5 py-4 text-left', p.goal === g.v ? 'bg-accent text-on-accent' : 'bg-s2')}
              >
                <Tile icon={g.icon} color={g.color} size={34} />
                <span className="text-[16px] font-semibold">{g.label}</span>
              </button>
            ))}
          </div>
          {p.goal !== 'maintain' && (
            <>
              <Label>Ritmo settimanale</Label>
              <Segmented
                value={String(p.rate)}
                onChange={(v) => set({ rate: Number(v) })}
                options={[
                  { v: '0.25', label: '0,25 kg' },
                  { v: '0.5', label: '0,5 kg' },
                  { v: '0.75', label: '0,75 kg' },
                ]}
              />
            </>
          )}
          <Label>Peso obiettivo (facoltativo)</Label>
          <div className="flex items-baseline gap-2 rounded-3xl bg-s2 px-5 py-4">
            <NumInput optional value={p.goalWeight ?? null} onChange={(v) => set({ goalWeight: v ?? undefined })} min={30} max={250} placeholder="Nessuno" className="min-w-0 flex-1 text-[20px] font-semibold" />
            <span className="text-[13px] font-medium text-mute">kg</span>
          </div>
        </Page>
      )}

      {step === 5 && (
        <Page title="Alimentazione" sub="Le ricette rispettano queste scelte." onNext={next}>
          <div className="mb-2 px-1 text-[12.5px] text-mute">Dieta</div>
          <Pills options={DIETS} on={(v) => (p.diet ?? 'onnivora') === v} toggle={(v) => set({ diet: v as Profile['diet'] })} />
          <Label>Intolleranze · da evitare</Label>
          <Pills options={AVOID} on={(v) => avoid.includes(v)} toggle={(v) => set({ avoid: avoid.includes(v) ? avoid.filter((x) => x !== v) : [...avoid, v] })} />
        </Page>
      )}

      {step === 6 && (
        <Page title="I tuoi gusti" sub="Le ricette che corrispondono compaiono per prime." onNext={next}>
          <TastesForm value={tastes} onChange={setTastes} />
        </Page>
      )}

      {step === 7 && (
        <Page title="Il tuo piano" button="Inizia a usare Flex" onNext={finish}>
          <div className="mt-3 text-center">
            <div className="num text-[72px] leading-none font-bold tracking-tighter">{fmtN(t.kcal)}</div>
            <div className="mt-2 text-[15px] text-mute">kcal al giorno · attività inclusa</div>
            {age(p) < 18 ? <p className="mt-2 text-sm text-warn">Formule per adulti. Per un piano durante la crescita rivolgiti al pediatra.</p>
              : targetEstimate(p).limited && <p className="mt-2 text-sm text-warn">Il deficit calcolato è troppo elevato per la stima automatica. Flex mostra il mantenimento.</p>}
          </div>
          <Label>Macronutrienti, modificabili</Label>
          <div className="flex flex-col gap-2">
            {(
              [
                { k: 'p', l: 'Proteine', c: 'var(--color-pro)' },
                { k: 'c', l: 'Carboidrati', c: 'var(--color-carb)' },
                { k: 'f', l: 'Grassi', c: 'var(--color-fat)' },
              ] as const
            ).map((m) => (
              <Stepper key={m.k} label={m.l} color={m.c} value={plan[m.k]} unit="g" step={5} min={0} max={1000} onChange={(v) => setMacros((x) => ({ ...x, [m.k]: Math.round(v) }))} />
            ))}
          </div>
          <div className={cx('num mt-2 px-1 text-[12px]', Math.abs(macroKcal - plan.kcal) > 60 ? 'text-warn' : 'text-dim')}>
            I macro equivalgono a {fmtN(macroKcal)} kcal
          </div>
          {manual && (
            <button onClick={() => setMacros({})} className="press mt-1 w-full py-2 text-[13px] font-semibold text-mute">
              Torna ai macro calcolati
            </button>
          )}
          <Label>Fabbisogno giornaliero stimato, modificabile</Label>
          <Stepper label="Fabbisogno" value={p.tdeeOverride ?? estimate} unit="kcal" step={50} min={800} max={7000} onChange={(v) => set({ tdeeOverride: Math.round(v), tdeeSource: 'manuale' })} />
          {p.tdeeOverride != null && (
            <button onClick={() => set({ tdeeOverride: undefined, tdeeSource: undefined })} className="press mt-2 w-full py-2 text-[13px] font-semibold text-mute">
              Torna alla stima di {fmtN(estimate)} kcal
            </button>
          )}
          <p className="mt-4 text-center text-[12.5px] text-dim">Mifflin-St Jeor · tutto modificabile dal profilo</p>
        </Page>
      )}
    </div>
  )
}
