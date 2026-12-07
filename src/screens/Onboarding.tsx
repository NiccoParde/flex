import { ArrowRight, Dumbbell, Flame, Minus, BicepsFlexed, Plus, Sparkles, TrendingDown, TrendingUp, Utensils } from 'lucide-react'
import { useState } from 'react'
import { useStore } from '../store'
import { ACTIVITY, dayKey, fmtN, suggestTargets } from '../lib/calc'
import { demoState } from '../lib/demo'
import type { Goal, Profile } from '../lib/types'
import { Btn, cx, NumInput, Segmented, Tile } from '../ui/kit'
import { tap } from '../lib/native'
import { EMPTY_TASTES, TastesForm } from '../ui/Tastes'

function Stepper({ label, value, unit, onChange, step = 1, min, max }: { label: string; value: number; unit: string; onChange: (v: number) => void; step?: number; min: number; max: number }) {
  return (
    <div className="flex items-center justify-between rounded-3xl bg-s2 px-5 py-4">
      <div className="text-[15px] text-mute">{label}</div>
      <div className="flex items-center gap-4">
        <button className="press flex h-9 w-9 items-center justify-center rounded-full bg-s3" onClick={() => onChange(Math.max(min, +(value - step).toFixed(1)))}>
          <Minus size={16} />
        </button>
        <div className="flex w-24 items-baseline justify-center gap-0.5 text-[22px] font-semibold">
          <NumInput
            value={value}
            onChange={(v) => v != null && onChange(v)}
            min={min}
            max={max}
            int={step >= 1}
            className="w-[4.5ch] text-center font-semibold"
          />
          <span className="text-[13px] font-medium text-mute">{unit}</span>
        </div>
        <button className="press flex h-9 w-9 items-center justify-center rounded-full bg-s3" onClick={() => onChange(Math.min(max, +(value + step).toFixed(1)))}>
          <Plus size={16} />
        </button>
      </div>
    </div>
  )
}

export default function Onboarding() {
  const [step, setStep] = useState(0)
  const store = useStore()
  const [p, setP] = useState<Profile>(store.profile)
  const set = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }))
  const t = suggestTargets(p)
  const [tastes, setTastes] = useState(store.tastes ?? EMPTY_TASTES)

  const finish = () => {
    store.setProfile(p)
    store.setAuto(true)
    store.addBody({ date: dayKey(), weight: p.weight, m: {} })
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
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className={cx('h-1 flex-1 rounded-full transition-colors', i <= step ? 'bg-accent' : 'bg-s3')} />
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
              <span className="text-mute">Allenamento, cibo, corpo.</span>
            </h1>
            <p className="mt-4 text-[16px] text-mute">Tutto in un posto. Pensato per l'Italia.</p>
          </div>
          <div className="flex flex-col gap-3 pb-6">
            <Btn onClick={next} icon={ArrowRight}>
              Inizia
            </Btn>
            <Btn variant="dark" icon={Sparkles} onClick={() => store.importData(demoState())}>
              Prova con dati dimostrativi
            </Btn>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="anim-fade flex flex-1 flex-col">
          <h2 className="mt-8 mb-6 text-[30px] font-bold tracking-tight">Dati personali</h2>
          <div className="flex flex-col gap-3">
            <input
              value={p.name}
              onChange={(e) => set({ name: e.target.value })}
              placeholder="Nome"
              className="h-14 rounded-3xl bg-s2 px-5 text-[17px] font-medium outline-none placeholder:text-dim"
            />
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
          <div className="flex-1" />
          <Btn onClick={next} className="mb-6">
            Continua
          </Btn>
        </div>
      )}

      {step === 2 && (
        <div className="anim-fade flex flex-1 flex-col">
          <h2 className="mt-8 mb-6 text-[30px] font-bold tracking-tight">Livello di attività</h2>
          <div className="flex flex-col gap-2">
            {ACTIVITY.map((a) => (
              <button
                key={a.v}
                onClick={() => set({ activity: a.v })}
                className={cx(
                  'press flex items-center justify-between rounded-3xl px-5 py-4 text-left transition-colors',
                  p.activity === a.v ? 'bg-accent text-on-accent' : 'bg-s2',
                )}
              >
                <div>
                  <div className="text-[16px] font-semibold">{a.label}</div>
                  <div className={cx('text-[13px]', p.activity === a.v ? 'text-on-accent/60' : 'text-mute')}>{a.sub}</div>
                </div>
                <div className="num text-[13px] font-medium opacity-60">×{a.v}</div>
              </button>
            ))}
          </div>
          <div className="flex-1" />
          <Btn onClick={next} className="mb-6">
            Continua
          </Btn>
        </div>
      )}

      {step === 3 && (
        <div className="anim-fade flex flex-1 flex-col">
          <h2 className="mt-8 mb-6 text-[30px] font-bold tracking-tight">Obiettivo</h2>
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
                onClick={() => set({ goal: g.v })}
                className={cx(
                  'press flex items-center gap-4 rounded-3xl px-5 py-4 text-left',
                  p.goal === g.v ? 'bg-accent text-on-accent' : 'bg-s2',
                )}
              >
                <Tile icon={g.icon} color={g.color} size={34} />
                <span className="text-[16px] font-semibold">{g.label}</span>
              </button>
            ))}
          </div>
          {p.goal !== 'maintain' && (
            <div className="mt-6">
              <div className="mb-2 px-1 text-[13px] text-mute">Ritmo settimanale</div>
              <Segmented
                value={String(p.rate)}
                onChange={(v) => set({ rate: Number(v) })}
                options={[
                  { v: '0.25', label: '0,25 kg' },
                  { v: '0.5', label: '0,5 kg' },
                  { v: '0.75', label: '0,75 kg' },
                ]}
              />
            </div>
          )}
          <div className="flex-1" />
          <Btn onClick={next} className="mb-6">
            Continua
          </Btn>
        </div>
      )}

      {step === 4 && (
        <div className="anim-fade flex min-h-0 flex-1 flex-col">
          <h2 className="mt-8 text-[30px] font-bold tracking-tight">I tuoi gusti</h2>
          <p className="mt-1 mb-4 text-[13.5px] text-mute">Le ricette che corrispondono compaiono per prime.</p>
          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto pb-4">
            <TastesForm value={tastes} onChange={setTastes} />
          </div>
          <Btn onClick={next} className="mt-2 mb-6">
            Continua
          </Btn>
        </div>
      )}

      {step === 5 && (
        <div className="anim-fade flex flex-1 flex-col">
          <h2 className="mt-8 text-[30px] font-bold tracking-tight">Il tuo piano</h2>
          <div className="mt-10 text-center">
            <div className="num text-[72px] leading-none font-bold tracking-tighter">{fmtN(t.kcal)}</div>
            <div className="mt-2 text-[15px] text-mute">kcal al giorno</div>
          </div>
          <div className="mt-10 grid grid-cols-3 gap-2">
            {[
              { l: 'Proteine', v: t.p, c: 'var(--color-pro)' },
              { l: 'Carboidrati', v: t.c, c: 'var(--color-carb)' },
              { l: 'Grassi', v: t.f, c: 'var(--color-fat)' },
            ].map((m) => (
              <div key={m.l} className="rounded-3xl bg-s2 p-4">
                <div className="mb-3 h-1.5 w-6 rounded-full" style={{ background: m.c }} />
                <div className="num text-[22px] font-semibold">
                  {m.v}
                  <span className="text-[13px] text-mute">g</span>
                </div>
                <div className="text-[12px] text-mute">{m.l}</div>
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-[13px] text-dim">Mifflin-St Jeor · modificabile dal profilo</p>
          <div className="flex-1" />
          <Btn onClick={finish} className="mb-6">
            Inizia a usare Flex
          </Btn>
        </div>
      )}
    </div>
  )
}
