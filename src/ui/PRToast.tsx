import { Trophy, X } from 'lucide-react'
import { useEffect } from 'react'
import { useStore } from '../store'
import { exName, useExDB } from '../lib/exercises'
import { fmtN } from '../lib/calc'
import { PR_LABEL, type PRKind } from '../lib/training'
import { success } from '../lib/native'

const UNIT: Record<PRKind, (b: { maxWeight: number; e1rm: number; maxVolumeSet: number; maxReps: number }) => string> = {
  weight: (b) => `${fmtN(b.maxWeight, 1)} kg`,
  e1rm: (b) => `${fmtN(b.e1rm, 1)} kg`,
  volume: (b) => `${fmtN(b.maxVolumeSet, 0)} kg`,
  reps: (b) => `${b.maxReps} rip.`,
}

/** notifica dei nuovi record personali al salvataggio della sessione */
export default function PRToast() {
  const prs = useStore((s) => s.prs)
  const clear = useStore((s) => s.clearPRs)
  const byId = useExDB((s) => s.byId)
  useEffect(() => {
    if (!prs) return
    success()
    const t = setTimeout(clear, 9000)
    return () => clearTimeout(t)
  }, [prs, clear])
  if (!prs) return null
  return (
    <div className="pt-safe pointer-events-none fixed inset-x-0 top-0 z-[90] mx-auto max-w-[480px] px-3">
      <div className="anim-pop pointer-events-auto mt-3 rounded-3xl border border-line bg-s2/95 p-4 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ffb020]/15">
            <Trophy size={18} className="text-[#ffb020]" />
          </span>
          <div className="flex-1">
            <div className="text-[15px] font-semibold">
              {prs.events.length === 1 ? 'Nuovo record!' : `${prs.events.length} nuovi record!`}
            </div>
            <div className="text-[12px] text-mute">Rilevati al salvataggio</div>
          </div>
          <button onClick={clear} className="press rounded-full p-1.5 text-mute">
            <X size={16} />
          </button>
        </div>
        <div className="mt-3 flex flex-col gap-2">
          {prs.events.slice(0, 4).map((e) => (
            <div key={e.exId} className="rounded-2xl bg-s3 px-3 py-2">
              <div className="truncate text-[13.5px] font-medium">{exName(byId[e.exId])}</div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {e.kinds.map((k) => (
                  <span key={k} className="rounded-full bg-[#ffb020]/12 px-2 py-0.5 text-[11.5px] font-medium text-[#ffcf70]">
                    {PR_LABEL[k]} · {UNIT[k](e.now)}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
