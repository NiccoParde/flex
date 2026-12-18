import { useShallow } from 'zustand/react/shallow'
import { Activity, Beef, Cake, Camera, Candy, ChevronRight, CircleDot, Droplet, Droplets, FileSpreadsheet, FileText, Flame, Info, Pencil, Ruler, Settings as Cog, Sparkles, Target, User, Wheat } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { currentBF, currentWeight, useStore } from '../store'
import { useNav } from '../nav'
import { ACTIVITY, age, bmr, fmtN, pal, sleepGoalOf, tdee, targetEstimate, saturatedLimit } from '../lib/calc'
import { APP_NAME, APP_VERSION_LABEL } from '../lib/version'
import type { Goal, Targets } from '../lib/types'
import Avatar, { toAvatar } from '../ui/Avatar'
import { useSections } from '../ui/layout'
import { AVOID, DIETS, EXPERIENCE, JOBS } from '../ui/profile-options'
import Changelog from './Changelog'
import { BigTitle, Btn, Card, cx, NumField, Segmented, SectionTitle, Sheet, Tile } from '../ui/kit'
import DataSheet from './DataTransfer'
import Settings from './Settings'
import { MedalsCard } from './Medals'
import Summaries from './Summaries'
import { confirmDelete } from '../ui/confirm'

function Item({ icon, color, label, value, onClick }: { icon: typeof User; color: string; label: string; value?: ReactNode; onClick?: () => void }) {
  return (
    <button onClick={onClick} className="press flex w-full items-center gap-3 py-2.5 text-left">
      <Tile icon={icon} color={color} size={30} />
      <span className="flex-1 text-[15px] font-medium">{label}</span>
      {value != null && <span className="num text-[14px] text-mute">{value}</span>}
    </button>
  )
}

const GOAL_L: Record<Goal, string> = { cut: 'Definizione', maintain: 'Mantenimento', bulk: 'Massa' }

export default function Profile() {
  const s = useStore(useShallow((x) => ({ profile: x.profile, body: x.body, targets: x.targets, autoTargets: x.autoTargets })))
  const nav = useNav()
  const p = s.profile
  const w = currentWeight(s.body, p)
  const bf = currentBF(s.body)
  const [edit, setEdit] = useState<null | 'profilo' | 'target' | 'tdee'>(null)
  const [csv, setCsv] = useState(false)

  const layout = useSections('profilo', [
    {
      id: 'scheda',
      label: 'Scheda personale',
      node: (
        <>
            <Card className="mt-3" onClick={() => setEdit('profilo')}>
              <div className="flex items-center gap-4">
                <Avatar p={p} size={56} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[19px] font-semibold">{p.name || 'Il tuo profilo'}</div>
                  <div className="text-[13px] text-mute">
                    {age(p)} anni · {p.height} cm · {fmtN(w, 1)} kg
                  </div>
                </div>
                <span className="rounded-full bg-s3 px-3 py-1 text-[12px] font-semibold">{GOAL_L[p.goal]}</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4">
                <div>
                  <div className="text-[12px] text-mute">Metabolismo basale</div>
                  <div className="num text-[18px] font-semibold">
                    {fmtN(bmr(p, w, bf))} <span className="text-[12px] text-mute">kcal</span>
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setEdit('tdee')
                  }}
                  aria-label="Modifica il fabbisogno"
                  className="press text-left"
                >
                  <div className="flex items-center gap-1.5 text-[12px] text-mute">
                    Fabbisogno
                    <Pencil size={11} />
                  </div>
                  <div className="num text-[18px] font-semibold">
                    {fmtN(p.tdeeOverride ?? tdee(p, w, bf))} <span className="text-[12px] text-mute">kcal</span>
                  </div>
                </button>
              </div>
            </Card>
        </>
      ),
    },
    {
      id: 'medaglie',
      label: 'Obiettivi raggiunti',
      node: (
        <>
            <MedalsCard />
        </>
      ),
    },
    {
      id: 'riepiloghi',
      label: 'Riepiloghi',
      node: (
        <>
            <div data-tour="riepiloghi">
              <Card className="mt-2.5" onClick={() => nav.push(<Summaries />)}>
                <div className="flex items-center gap-3">
                  <Tile icon={FileText} color="#d65cff" size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-semibold">Riepiloghi</div>
                    <div className="text-[12.5px] text-mute">Settimana, mese e anno · PDF, PNG, testo o CSV</div>
                  </div>
                  <ChevronRight size={18} className="text-dim" />
                </div>
              </Card>
            </div>
        </>
      ),
    },
    {
      id: 'giornalieri',
      label: 'Obiettivi giornalieri',
      node: (
        <>
            <SectionTitle action="Modifica" onAction={() => setEdit('target')}>
              Obiettivi giornalieri
            </SectionTitle>
            <Card className="!py-1.5">
              <Item icon={Flame} color="#ff6b5a" label="Calorie" value={`${fmtN(s.targets.kcal)} kcal`} onClick={() => setEdit('target')} />
              <Item icon={Beef} color="var(--color-pro)" label="Proteine" value={`${s.targets.p} g`} onClick={() => setEdit('target')} />
              <Item icon={Wheat} color="var(--color-carb)" label="Carboidrati" value={`${s.targets.c} g`} onClick={() => setEdit('target')} />
              <Item icon={Droplet} color="var(--color-fat)" label="Grassi" value={`${s.targets.f} g`} onClick={() => setEdit('target')} />
              <Item icon={Sparkles} color="var(--color-fib)" label="Fibre" value={`${s.targets.fib} g`} onClick={() => setEdit('target')} />
              <Item icon={Candy} color="var(--color-sug)" label="Zuccheri totali" value={s.targets.sug ? `Max ${s.targets.sug} g` : 'Solo conteggio'} onClick={() => setEdit('target')} />
              <Item icon={CircleDot} color="var(--color-salt)" label="Sale" value={`Max ${s.targets.salt} g`} onClick={() => setEdit('target')} />
              <Item icon={Droplets} color="#22b8f0" label="Acqua" value={`${fmtN(s.targets.water / 1000, 2)} L`} onClick={() => setEdit('target')} />
            </Card>
            <div className="mt-2 px-1 text-[12px] text-dim">{s.autoTargets ? 'Calcolati automaticamente dal peso attuale' : 'Personalizzati'}</div>
        </>
      ),
    },
    {
      id: 'altro',
      label: 'Altro',
      node: (
        <>
            <SectionTitle>Altro</SectionTitle>
            <Card className="!py-1.5">
              <Item icon={Cog} color="#8f7bff" label="Impostazioni" onClick={() => nav.push(<Settings />)} />
              <Item icon={FileSpreadsheet} color="#2fd27a" label="Importa / esporta CSV" onClick={() => setCsv(true)} />
              <Item icon={Info} color="#8a8a8a" label="Versione" value={`${APP_NAME} ${APP_VERSION_LABEL}`} onClick={() => nav.push(<Changelog />)} />
            </Card>
        </>
      ),
    },
  ])

  return (
    <div className="px-5">
      <BigTitle
        right={
          <div className="flex gap-2">
            <button data-tour="impostazioni" aria-label="Impostazioni" onClick={() => nav.push(<Settings />)} className="press flex h-10 w-10 items-center justify-center rounded-full bg-s2">
              <Cog size={20} strokeWidth={2.2} />
            </button>
            {layout.button}
          </div>
        }
      >
        Profilo
      </BigTitle>

      {layout.sections}
      <div className="mt-4 px-1 text-[11.5px] leading-relaxed text-dim">
        I valori nutrizionali sono indicativi. {APP_NAME} non sostituisce il parere di un medico o di un nutrizionista.
      </div>

      {layout.sheet}
      <ProfileSheet open={edit === 'profilo'} onClose={() => setEdit(null)} />
      <TargetSheet open={edit === 'target'} onClose={() => setEdit(null)} />
      {edit === 'tdee' && <TdeeSheet onClose={() => setEdit(null)} />}
      <DataSheet open={csv} onClose={() => setCsv(false)} />
    </div>
  )
}

function ProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const p = useStore((s) => s.profile)
  const setProfile = useStore((s) => s.setProfile)
  const set = setProfile
  const avoid = p.avoid ?? []
  const pic = useRef<HTMLInputElement>(null)
  return (
    <Sheet open={open} onClose={onClose} title="Profilo" full>
      <div className="mb-4 flex items-center gap-4">
        <button onClick={() => pic.current?.click()} aria-label="Cambia foto" className="press relative">
          <Avatar p={p} size={76} />
          <span className="absolute -right-0.5 -bottom-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-s3 ring-2 ring-black">
            <Camera size={14} />
          </span>
        </button>
        <div className="flex flex-col items-start gap-1">
          <button onClick={() => pic.current?.click()} className="press text-[14px] font-semibold">
            Cambia foto
          </button>
          {p.photo && (
            <button onClick={() => confirmDelete({ title: 'Rimuovere la foto del profilo?', action: 'Rimuovi', onOk: () => setProfile({ photo: undefined }) })} className="press text-[13px] text-mute">
              Rimuovi
            </button>
          )}
        </div>
        <input
          ref={pic}
          type="file"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) setProfile({ photo: await toAvatar(f).catch(() => p.photo) })
          }}
        />
      </div>
      <input
        value={p.name}
        onChange={(e) => setProfile({ name: e.target.value })}
        placeholder="Nome"
        className="h-12 w-full rounded-2xl bg-s2 px-4 text-[16px] font-medium outline-none placeholder:text-dim"
      />
      <Segmented
        className="mt-3"
        value={p.sex}
        onChange={(sex) => setProfile({ sex })}
        options={[
          { v: 'm', label: 'Uomo' },
          { v: 'f', label: 'Donna' },
        ]}
      />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div>
          <div className="mb-1 flex items-center gap-1.5 px-1 text-[12px] text-mute">
            <Cake size={12} /> Anno di nascita
          </div>
          <NumField value={p.birthYear} onChange={(v) => v && setProfile({ birthYear: v })} />
        </div>
        <div>
          <div className="mb-1 flex items-center gap-1.5 px-1 text-[12px] text-mute">
            <Ruler size={12} /> Altezza
          </div>
          <NumField value={p.height} onChange={(v) => v && setProfile({ height: v })} suffix="cm" />
        </div>
      </div>
      {!p.precise && (
        <div className="mt-5 mb-2 flex items-center gap-1.5 px-1 text-[12px] text-mute">
          <Activity size={12} /> Attività
        </div>
      )}
      <div className={cx('flex-col gap-1.5', p.precise ? 'hidden' : 'flex')}>
        {ACTIVITY.map((a) => (
          <button
            key={a.v}
            onClick={() => setProfile({ activity: a.v })}
            className={cx('flex items-center justify-between rounded-2xl px-4 py-3 text-left', p.activity === a.v ? 'bg-accent text-on-accent' : 'bg-s2')}
          >
            <span className="text-[14px] font-semibold">{a.label}</span>
            <span className="text-[12px] opacity-60">{a.sub}</span>
          </button>
        ))}
      </div>
      <button
        onClick={() => set({ precise: !p.precise })}
        className={cx('mt-3 flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left', p.precise ? 'bg-accent text-on-accent' : 'bg-s2')}
      >
        <div>
          <div className="text-[15px] font-semibold">Attività precisa</div>
          <div className={cx('text-[12px]', p.precise ? 'opacity-60' : 'text-mute')}>Da passi, lavoro e allenamenti (PAL {fmtN(pal(p), 2)})</div>
        </div>
        <span className={cx('h-6 w-10 shrink-0 rounded-full p-0.5 transition-colors', p.precise ? 'bg-up' : 'bg-s3')}>
          <span className={cx('block h-5 w-5 rounded-full bg-[#fff] shadow-sm transition-transform', p.precise && 'translate-x-4')} />
        </span>
      </button>
      {p.precise && (
        <>
          <L>Lavoro</L>
          <Chips value={p.job} onChange={(job) => set({ job })} options={JOBS} />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div>
              <div className="mb-1 px-1 text-[12px] text-mute">Passi al giorno</div>
              <NumField optional int min={0} max={40000} value={p.steps ?? null} onChange={(v) => set({ steps: v ?? undefined })} placeholder="6000" />
            </div>
            <div>
              <div className="mb-1 px-1 text-[12px] text-mute">Allenamenti / sett.</div>
              <NumField optional int min={0} max={7} value={p.trainDays ?? null} onChange={(v) => set({ trainDays: v ?? undefined })} placeholder="3" />
            </div>
          </div>
        </>
      )}

      <div className="mt-5 mb-2 flex items-center gap-1.5 px-1 text-[12px] text-mute">
        <Target size={12} /> Obiettivo
      </div>
      <Segmented
        value={p.goal}
        onChange={(goal) => setProfile({ goal })}
        options={[
          { v: 'cut', label: 'Definizione' },
          { v: 'maintain', label: 'Mantenimento' },
          { v: 'bulk', label: 'Massa' },
        ]}
      />
      {p.goal !== 'maintain' && (
        <Segmented
          className="mt-2"
          value={String(p.rate)}
          onChange={(v) => setProfile({ rate: Number(v) })}
          options={[
            { v: '0.25', label: '0,25 kg/sett' },
            { v: '0.5', label: '0,5' },
            { v: '0.75', label: '0,75' },
          ]}
        />
      )}
      <L>Peso obiettivo</L>
      <NumField optional min={30} max={250} value={p.goalWeight ?? null} onChange={(v) => set({ goalWeight: v ?? undefined })} suffix="kg" placeholder="Nessuno" />

      <L>Esperienza in palestra</L>
      <Chips value={p.experience} onChange={(experience) => set({ experience })} options={EXPERIENCE} />

      <L>Sonno medio</L>
      <NumField optional min={3} max={12} value={p.sleep ?? null} onChange={(v) => set({ sleep: v ?? undefined })} suffix="ore" placeholder={String(sleepGoalOf(p))} />

      <L>Alimentazione</L>
      <Chips value={p.diet} onChange={(diet) => set({ diet })} options={DIETS} />

      <L>Intolleranze · da evitare</L>
      <div className="flex flex-wrap gap-1.5">
        {AVOID.map(({ v: a, label }) => {
          const on = avoid.includes(a)
          return (
            <button
              key={a}
              onClick={() => set({ avoid: on ? avoid.filter((x) => x !== a) : [...avoid, a] })}
              className={cx('press rounded-full px-3.5 py-2 text-[13px] font-semibold', on ? 'bg-accent text-on-accent' : 'bg-s2 text-mute')}
            >
              {label}
            </button>
          )
        })}
      </div>
      <div className="mt-4 px-1 text-[12px] leading-snug text-dim">Peso, massa grassa e livello di attività aggiornano in automatico calorie e proteine. Dieta e intolleranze restano salvate sul dispositivo.</div>

      <Btn className="mt-6 w-full" onClick={onClose}>
        Fatto
      </Btn>
    </Sheet>
  )
}

/** fabbisogno scritto a mano, al posto della formula */
function TdeeSheet({ onClose }: { onClose: () => void }) {
  const { profile: p, body, autoTargets, setTdee, setAuto } = useStore(useShallow((x) => ({ profile: x.profile, body: x.body, autoTargets: x.autoTargets, setTdee: x.setTdee, setAuto: x.setAuto })))
  const estimate = tdee(p, currentWeight(body, p), currentBF(body))
  const [v, setV] = useState<number | null>(p.tdeeOverride ?? estimate)
  const [apply, setApply] = useState(true)
  const done = (kcal: number | undefined) => {
    setTdee(kcal, 'manuale')
    // chi ha scritto gli obiettivi a mano sceglie se ricalcolarli
    if (!autoTargets && apply) setAuto(true)
    onClose()
  }
  return (
    <Sheet open onClose={onClose} title="Fabbisogno giornaliero">
      <NumField value={v} onChange={setV} int min={800} max={7000} suffix="kcal" className="!h-16 [&_input]:!text-[28px]" />
      <div className="num mt-2 px-1 text-[12.5px] text-mute">Stima dalla formula: {fmtN(estimate)} kcal. Le calorie giornaliere si ricavano da questo valore e dall’obiettivo.</div>
      {!autoTargets && (
        <button
          onClick={() => setApply(!apply)}
          aria-pressed={apply}
          className={cx('press mt-3 flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left text-[14px] font-semibold', apply ? 'bg-accent text-on-accent' : 'bg-s2')}
        >
          Ricalcola anche gli obiettivi
          <span className="text-[12.5px] opacity-60">{apply ? 'Sì' : 'No'}</span>
        </button>
      )}
      <Btn className="mt-4 w-full" disabled={!v || v < 800} onClick={() => done(v!)}>
        Salva
      </Btn>
      {p.tdeeOverride != null && (
        <Btn variant="dark" className="mt-2 w-full" onClick={() => done(undefined)}>
          Torna alla stima
        </Btn>
      )}
    </Sheet>
  )
}

function Chips<T extends string>({ value, options, onChange }: { value?: T; options: readonly { v: T; label: string }[]; onChange: (v: T | undefined) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.v}
          onClick={() => onChange(value === o.v ? undefined : o.v)}
          className={cx('press rounded-full px-3.5 py-2 text-[13px] font-semibold', value === o.v ? 'bg-accent text-on-accent' : 'bg-s2 text-mute')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

const L = ({ children }: { children: ReactNode }) => <div className="mt-5 mb-2 px-1 text-[12px] text-mute">{children}</div>

function F({ k, label, unit }: { k: keyof Targets; label: string; unit: string }) {
  const v = useStore((s) => s.targets[k])
  const setTargets = useStore((s) => s.setTargets)
  return (
    <div>
      <div className="mb-1 px-1 text-[12px] text-mute">{label}</div>
      <NumField value={v} onChange={(x) => x != null && setTargets({ [k]: x })} suffix={unit} />
    </div>
  )
}

function TargetSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const profile = useStore(s => s.profile)
  const body = useStore(s => s.body)
  const kg = currentWeight(body, profile)
  const bf = currentBF(body)
  const estimate = targetEstimate(profile, kg, bf)
  const targets = useStore((s) => s.targets)
  const autoTargets = useStore((s) => s.autoTargets)
  const setAuto = useStore((s) => s.setAuto)
  const kcalFromMacro = targets.p * 4 + targets.c * 4 + targets.f * 9
  return (
    <Sheet open={open} onClose={onClose} title="Obiettivi" full>
      <button
        onClick={() => setAuto(!autoTargets)}
        className={cx('flex w-full items-center justify-between rounded-2xl px-4 py-3.5', autoTargets ? 'bg-accent text-on-accent' : 'bg-s2')}
      >
        <span className="text-[15px] font-semibold">Calcolo automatico</span>
        <span className={cx('h-6 w-10 rounded-full p-0.5 transition-colors', autoTargets ? 'bg-up' : 'bg-s3')}>
          <span className={cx('block h-5 w-5 rounded-full bg-[#fff] shadow-sm transition-transform', autoTargets && 'translate-x-4')} />
        </span>
      </button>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <F k="kcal" label="Calorie" unit="kcal" />
        <F k="p" label="Proteine" unit="g" />
        <F k="c" label="Carboidrati" unit="g" />
        <F k="f" label="Grassi" unit="g" />
        <F k="fib" label="Fibre" unit="g" />
        <F k="sug" label="Zuccheri totali max" unit="g" />
        <F k="salt" label="Sale max" unit="g" />
        <F k="water" label="Acqua" unit="ml" />
      </div>
      <div className={cx('mt-3 px-1 text-[12px]', Math.abs(kcalFromMacro - targets.kcal) > 60 ? 'text-warn' : 'text-dim')}>
        I macro equivalgono a {fmtN(kcalFromMacro)} kcal
      </div>
      {autoTargets && estimate.limited && <p className="mt-2 text-sm text-warn">Il ritmo scelto porterebbe il calcolo sotto la soglia di controllo di Flex. Il deficit è sospeso e viene mostrato il mantenimento. Verifica il piano con un professionista.</p>}
      {age(profile) < 18 && <p className="mt-2 text-sm text-warn">Queste formule sono per adulti. Per un piano durante la crescita rivolgiti al pediatra.</p>}
      <details className="mt-4 rounded-2xl bg-s2 p-4 text-[13px] leading-relaxed">
        <summary className="font-semibold">Come calcola gli obiettivi Flex?</summary>
        <div className="mt-2 space-y-2 text-mute">
          <p>La stima di mantenimento è {fmtN(estimate.maintenance)} kcal al giorno
            {profile.tdeeOverride != null ? ' dal valore impostato nel profilo.' :
              ` da ${fmtN(bmr(profile, kg, bf))} kcal a riposo (${bf != null && bf > 3 && bf < 60 ? 'Katch-McArdle' : 'Mifflin-St Jeor'}) × ${fmtN(pal(profile), 3)} di attività.`}
            {' '}Gli allenamenti restano separati per evitare doppi conteggi.</p>
          <p>{autoTargets ? 'In modalità standard il ritmo in kg/settimana modifica la stima di circa 1.100 kcal giornaliere per ogni kg/settimana. È un’approssimazione, non una previsione del peso.' : 'Hai impostato obiettivi manuali. I valori automatici sono solo un confronto.'}</p>
          <p>Il piano automatico parte da {fmtN(estimate.perKg, 2)} g di proteine per kg su {fmtN(kg, 1)} kg. Riserva il 27% delle calorie ai grassi e circa il 45% o più ai carboidrati. Per questo la quota proteica può diminuire. Proteine e carboidrati valgono circa 4 kcal/g, grassi 9 kcal/g.</p>
          <p>Fibre · 14 g ogni 1.000 kcal, minimo {profile.sex === 'm' ? 30 : 25} g. Acqua · 35 ml/kg arrotondati al bicchiere da 250 ml. Sono stime modificabili.</p>
          <p>Grassi saturi · fino al 10% delle calorie ({fmtN(saturatedLimit(targets.kcal), 1)} g). Sale · riferimento per adulti sotto 5 g al giorno, compreso quello già negli alimenti.</p>
          <p>Il riferimento OMS sotto il 10% vale per gli zuccheri liberi. Le etichette riportano i totali. Lascia 0 per il solo conteggio o scegli un limite personale.</p>
        </div>
      </details>
      <Btn className="mt-6 w-full" onClick={onClose}>
        Fatto
      </Btn>
    </Sheet>
  )
}
