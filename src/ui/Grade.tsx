import { Check, ChevronRight, TriangleAlert } from 'lucide-react'
import { GRADE_IDS, GRADES, type GradeId, type MealGrade } from '../lib/grade'
import type { Goal } from '../lib/types'
import { Sheet } from './kit'

const GOAL_TEXT: Record<Goal, string> = { cut: 'definizione', maintain: 'mantenimento', bulk: 'massa' }

export function GradeBadge({ grade, size = 34 }: { grade: GradeId; size?: number }) {
  const g = GRADES[grade]
  return (
    <span
      className="flex shrink-0 items-center justify-center font-bold"
      style={{ width: size, height: size, borderRadius: size * 0.32, background: g.color, color: g.ink, fontSize: size * 0.52 }}
    >
      {grade}
    </span>
  )
}

/** riga "voto" in fondo a un pasto */
export function GradeRow({ result, onClick }: { result: MealGrade; onClick: () => void }) {
  return (
    <button onClick={onClick} className="press flex w-full items-center gap-3 border-t border-line py-2.5 text-left">
      <GradeBadge grade={result.grade} />
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold">{GRADES[result.grade].label}</span>
        <span className="block truncate text-[12px] text-mute">{(result.score >= 69 ? result.good : result.bad)[0] ?? 'Pasto equilibrato'}</span>
      </span>
      <ChevronRight size={17} className="text-dim" />
    </button>
  )
}

export function GradeSheet({ open, onClose, result, title, goal }: { open: boolean; onClose: () => void; result: MealGrade | null; title: string; goal: Goal }) {
  return (
    <Sheet open={open && !!result} onClose={onClose} title={title}>
      {result && (
        <>
          <div className="flex items-center gap-4">
            <GradeBadge grade={result.grade} size={68} />
            <div>
              <div className="text-[22px] leading-tight font-bold">{GRADES[result.grade].label}</div>
              <div className="num mt-1 text-[12.5px] text-mute">
                {result.score}/100 · {Math.round(result.kcal)} kcal · obiettivo {GOAL_TEXT[goal]}
              </div>
            </div>
          </div>

          <div className="mt-4 flex gap-1">
            {GRADE_IDS.map((g) => (
              <span
                key={g}
                className="flex h-8 flex-1 items-center justify-center rounded-lg text-[13px] font-bold"
                // si attenua solo lo sfondo: le lettere restano bianche
                style={{ background: g === result.grade ? GRADES[g].color : GRADES[g].color + '59', color: GRADES[g].ink }}
              >
                {g}
              </span>
            ))}
          </div>

          <div className="mt-4 flex flex-col gap-2.5 rounded-2xl bg-s2 p-4">
            {result.good.map((t) => (
              <div key={t} className="flex items-center gap-2.5 text-[14px]">
                <Check size={16} className="shrink-0 text-up" /> {t}
              </div>
            ))}
            {result.bad.map((t) => (
              <div key={t} className="flex items-center gap-2.5 text-[14px]">
                <TriangleAlert size={16} className="shrink-0 text-warn" /> {t}
              </div>
            ))}
          </div>
          <div className="mt-3 text-[11.5px] leading-relaxed text-dim">
            Stima dai valori nutrizionali registrati e dal tuo piano: non è un parere medico.
            {result.partial && ' Alcuni alimenti non riportano tutti i valori.'}
          </div>
        </>
      )}
    </Sheet>
  )
}
