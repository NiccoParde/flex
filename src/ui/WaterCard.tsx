import { useStore } from '../store'
import { fmtN } from '../lib/calc'
import { tap } from '../lib/native'
import { LiquidBar } from './extras'
import { Card, Stepper } from './kit'

/** Selettore dell'acqua di un giorno: barra e + / −, uguale in Home e in Cibo. */
export default function WaterCard({ date }: { date: string }) {
  const wml = useStore((s) => s.water[date] ?? 0)
  const addWater = useStore((s) => s.addWater)
  const goal = useStore((s) => s.targets.water)

  return (
    <Card>
      <div className="flex items-baseline justify-between">
        <span className="num text-[26px] font-bold">
          {fmtN(wml / 1000, 2)}
          <span className="ml-1 text-[14px] font-medium text-mute">/ {fmtN(goal / 1000, 1)} L</span>
        </span>
        <span className="num text-[13px] font-medium text-mute">{Math.round(Math.min(100, (wml / (goal || 1)) * 100))}%</span>
      </div>
      <div className="mt-3">
        <LiquidBar value={wml} max={goal} />
      </div>
      <div className="mt-3 border-t border-line pt-3">
        <Stepper
          value={wml}
          step={250}
          max={10000}
          int
          unit="ml"
          onChange={(v) => {
            tap()
            addWater(v - wml, date)
          }}
        />
      </div>
    </Card>
  )
}
