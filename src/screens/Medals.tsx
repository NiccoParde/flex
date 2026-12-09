import { ChevronRight, Lock, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNav } from '../nav'
import { currentWeight, useStore } from '../store'
import { computeMedals, medalTree, TIER_COLOR, type Medal, type MedalRow } from '../lib/medals'
import { fmtN } from '../lib/calc'
import { playSound } from '../lib/sound'
import { Card, cx, Header, Ring, Sheet } from '../ui/kit'

/** obiettivi calcolati dai dati correnti */
export function useMedals() {
  const workouts = useStore((s) => s.workouts)
  const log = useStore((s) => s.log)
  const water = useStore((s) => s.water)
  const body = useStore((s) => s.body)
  const weight = useStore((s) => currentWeight(s.body, s.profile))
  const targets = useStore((s) => s.targets)
  const steps = useStore((s) => s.steps)
  const stepGoal = useStore((s) => s.settings.stepGoal)
  const counters = useStore((s) => s.counters)
  const clips = useStore((s) => s.clips.length)
  return useMemo(() => computeMedals({ workouts, log, water, body, weight, targets, steps, stepGoal, counters, clips }), [workouts, log, water, body, weight, targets, steps, stepGoal, counters, clips])
}

/** Medaglia: cerchio del colore del livello (bronzo → diamante); se bloccata mostra l'avanzamento */
export function MedalBadge({ m, size = 64 }: { m: Medal; size?: number }) {
  const col = TIER_COLOR[m.tier]
  const I = m.icon
  if (m.unlocked)
    return (
      <span
        className="relative inline-flex shrink-0 items-center justify-center rounded-full"
        style={{ width: size, height: size, background: `radial-gradient(circle at 30% 25%, ${col}, ${col}aa 70%)`, boxShadow: `0 0 0 3px ${col}33` }}
      >
        <I size={size * 0.46} strokeWidth={2.1} color="#111" />
      </span>
    )
  return (
    <Ring value={m.value} max={m.target} size={size} stroke={4} color={col}>
      <I size={size * 0.38} strokeWidth={2} className="text-dim" />
    </Ring>
  )
}

const valueText = (m: Medal) => `${fmtN(m.value, m.value % 1 ? 1 : 0)} / ${fmtN(m.target)}`

function MedalSheet({ m, onClose }: { m: Medal | null; onClose: () => void }) {
  return (
    <Sheet open={!!m} onClose={onClose}>
      {m && (
        <div className="flex flex-col items-center py-2 text-center">
          <MedalBadge m={m} size={104} />
          <div className="mt-4 text-[20px] font-bold">{m.title}</div>
          <div className="mt-1 text-[14px] text-mute">{m.desc}</div>
          <div className="mt-3 flex items-center gap-2 text-[13px]">
            <span className="rounded-full px-3 py-1 font-semibold text-[#111] capitalize" style={{ background: TIER_COLOR[m.tier] }}>
              {m.tier}
            </span>
            <span className="num text-mute">
              Livello {m.level} di {m.levels}
            </span>
          </div>
          <div className="mt-3 text-[13px]">{m.unlocked ? <span className="font-semibold text-up">Raggiunto</span> : <span className="num text-mute">{valueText(m)}</span>}</div>
        </div>
      )}
    </Sheet>
  )
}

/** Riquadro nel Profilo: i livelli più alti raggiunti e i prossimi da raggiungere */
export function MedalsCard() {
  const nav = useNav()
  const medals = useMedals()
  const got = medals.filter((m) => m.unlocked)
  // il livello più alto di ogni obiettivo, poi i due più alti in assoluto
  const topOf = new Map<string, Medal>()
  for (const m of got) if ((topOf.get(m.series)?.level ?? 0) < m.level) topOf.set(m.series, m)
  const top = [...topOf.values()].sort((a, b) => b.level - a.level).slice(0, 2)
  // il prossimo livello di ogni obiettivo, i più vicini per primi
  const next = medalTree(medals)
    .flatMap((g) => g.subs.flatMap((s) => s.rows))
    .map((r) => r.medals.find((m) => !m.unlocked))
    .filter((m): m is Medal => !!m)
    .sort((a, b) => b.value / b.target - a.value / a.target)
    .slice(0, 3)
  const strip = [...top, ...next]
  const [sel, setSel] = useState<Medal | null>(null)
  return (
    <>
      <Card className="mt-2">
        <button onClick={() => nav.push(<MedalsScreen />)} className="press flex w-full items-center justify-between text-left">
          <div>
            <div className="text-[15px] font-semibold">Obiettivi</div>
            <div className="num text-[12.5px] text-mute">
              {got.length} di {medals.length} raggiunti
            </div>
          </div>
          <ChevronRight size={18} className="text-dim" />
        </button>
        <div className="no-scrollbar -mx-1 mt-3 flex gap-3 overflow-x-auto px-1 pb-1">
          {strip.map((m) => (
            <button key={m.id} onClick={() => setSel(m)} className="press flex w-[68px] shrink-0 flex-col items-center gap-1.5">
              <MedalBadge m={m} size={56} />
              <span className={cx('line-clamp-2 text-center text-[10.5px] leading-tight', m.unlocked ? 'text-white' : 'text-dim')}>{m.title}</span>
            </button>
          ))}
        </div>
      </Card>
      <MedalSheet m={sel} onClose={() => setSel(null)} />
    </>
  )
}

/** una riga = un obiettivo con tutti i suoi livelli (dal più basso al più alto): si scorre per vedere quelli ancora in corso */
function Row({ row, onSel }: { row: MedalRow; onSel: (m: Medal) => void }) {
  const got = row.medals.filter((m) => m.unlocked).length
  const nextId = row.medals.find((m) => !m.unlocked)?.id
  return (
    <div className="py-3">
      <div className="flex items-baseline justify-between px-4">
        <span className="text-[14.5px] font-semibold">{row.name}</span>
        <span className="num text-[12px] text-mute">
          {got}/{row.medals.length}
        </span>
      </div>
      <div className="no-scrollbar mt-2.5 flex snap-x gap-3 overflow-x-auto px-4 pb-0.5">
        {row.medals.map((m) => (
          <button key={m.id} onClick={() => onSel(m)} className="press flex w-[66px] shrink-0 snap-start flex-col items-center gap-1.5">
            <MedalBadge m={m} size={56} />
            <span className={cx('line-clamp-2 text-center text-[10.5px] leading-tight', m.unlocked ? 'text-white' : m.id === nextId ? 'text-mute' : 'text-dim')}>{m.title}</span>
            {m.id === nextId && <span className="num -mt-1 text-[10px] font-semibold text-mute">{valueText(m)}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function MedalsScreen() {
  const medals = useMedals()
  const [sel, setSel] = useState<Medal | null>(null)
  const tree = useMemo(() => medalTree(medals), [medals])
  const got = medals.filter((m) => m.unlocked).length
  return (
    <div className="min-h-full pb-12">
      <Header title="Obiettivi" sub={`${got} di ${medals.length}`} />
      <div className="px-5">
        {tree.map((g) => (
          <section key={g.group} className="mt-7">
            <div className="mb-1 flex items-baseline justify-between px-1">
              <h2 className="text-[20px] font-semibold tracking-tight">{g.group}</h2>
              <span className="num text-[12.5px] text-mute">
                {g.medals.filter((m) => m.unlocked).length}/{g.medals.length}
              </span>
            </div>
            {g.subs.map((s) => (
              <div key={s.sub} className="mt-4">
                <div className="mb-2 px-1 text-[12px] font-semibold tracking-wide text-dim uppercase">{s.sub}</div>
                <Card className="!p-0">
                  {s.rows.map((r, i) => (
                    <div key={r.series} className={cx(i > 0 && 'border-t border-line')}>
                      <Row row={r} onSel={setSel} />
                    </div>
                  ))}
                </Card>
              </div>
            ))}
          </section>
        ))}
      </div>
      <MedalSheet m={sel} onClose={() => setSel(null)} />
    </div>
  )
}

/** avviso quando si raggiunge un obiettivo */
export function MedalToast() {
  const fresh = useStore((s) => s.newMedals)
  const clear = useStore((s) => s.clearNewMedals)
  const medals = useMedals()
  const shown = fresh.map((id) => medals.find((m) => m.id === id)).filter((m): m is Medal => !!m)
  useEffect(() => {
    if (!fresh.length) return
    playSound('medal')
    const t = setTimeout(clear, 6500)
    return () => clearTimeout(t)
  }, [fresh, clear])
  if (!shown.length) return null
  return (
    <div className="pt-safe pointer-events-none fixed inset-x-0 top-0 z-[95] mx-auto max-w-[480px] px-3">
      <div className="anim-pop pointer-events-auto mt-3 flex items-center gap-3 rounded-3xl border border-line bg-s2/95 p-3.5 shadow-2xl backdrop-blur-xl">
        <MedalBadge m={shown[0]} size={52} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-mute">
            <Lock size={11} className="hidden" />
            {shown.length > 1 ? `${shown.length} nuovi obiettivi` : 'Nuovo obiettivo'}
          </div>
          <div className="truncate text-[15.5px] font-semibold">{shown[0].title}</div>
          {shown.length > 1 && <div className="truncate text-[12px] text-mute">+ {shown.slice(1).map((m) => m.title).join(', ')}</div>}
        </div>
        <button onClick={clear} aria-label="Chiudi" className="press rounded-full p-1.5 text-mute">
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
