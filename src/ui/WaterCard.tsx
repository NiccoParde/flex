import { GlassWater, Minus, Plus } from 'lucide-react'
import { useStore } from '../store'
import { fmtN } from '../lib/calc'
import { tap } from '../lib/native'
import { LiquidBar } from './extras'
import { Btn, Card, cx, Stepper } from './kit'

/** Selettore dell'acqua di un giorno. In Home è essenziale (barra e + / −), in Nutrizione ha anche i bicchieri. */
export default function WaterCard({ date, compact }: { date: string; compact?: boolean }) {
  const wml = useStore((s) => s.water[date] ?? 0)
  const addWater = useStore((s) => s.addWater)
  const goal = useStore((s) => s.targets.water)
  const glass = useStore((s) => s.settings.glassMl)
  const glassFull = Math.floor(wml / glass)
  const glassTotal = Math.max(1, Math.ceil(goal / glass))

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
      {!compact && (
        <div className="mt-3 border-t border-line pt-3">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-[14px] font-semibold">Bicchieri</span>
            <span className="num text-[12.5px] text-mute">
              {glassFull} di {glassTotal} · {glass} ml
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: Math.min(24, Math.max(glassTotal, glassFull)) }, (_, i) => (
              <button
                key={i}
                aria-label={i < glassFull ? 'Bicchiere bevuto' : 'Bicchiere da bere'}
                onClick={() => {
                  tap()
                  // il primo vuoto si riempie; l'ultimo pieno si svuota
                  if (i === glassFull) addWater(glass, date)
                  else if (i === glassFull - 1) addWater(-glass, date)
                }}
                className={cx('press flex h-9 w-9 items-center justify-center rounded-xl transition-colors', i < glassFull ? 'bg-water/20 text-water' : 'bg-s3 text-dim')}
              >
                <GlassWater size={18} strokeWidth={i < glassFull ? 2.4 : 1.9} />
              </button>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <Btn
              icon={Plus}
              className="!h-11 flex-1"
              onClick={() => {
                tap()
                addWater(glass, date)
              }}
            >
              Bicchiere · {glass} ml
            </Btn>
            <Btn
              variant="dark"
              icon={Minus}
              className="!h-11 !px-4"
              disabled={wml <= 0}
              onClick={() => {
                tap()
                addWater(-Math.min(glass, wml), date)
              }}
            />
          </div>
        </div>
      )}
    </Card>
  )
}
