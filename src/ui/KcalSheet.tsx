/** Calorie di un allenamento: stima di Flex, modificabile a mano. */
import { useState } from 'react'
import { fmtN } from '../lib/calc'
import { estimatedKcal } from '../lib/sports'
import type { Workout } from '../lib/types'
import { currentWeight, useStore } from '../store'
import { Btn, NumField, Sheet } from './kit'

function Form({ w, onClose }: { w: Workout; onClose: () => void }) {
  const weight = useStore((s) => currentWeight(s.body, s.profile))
  const estimate = estimatedKcal(w, weight)
  const [v, setV] = useState<number | null>(w.kcal ?? estimate)
  const done = (kcal: number | undefined) => {
    useStore.getState().updateWorkout(w.id, { kcal })
    onClose()
  }
  return (
    <>
      <NumField value={v} onChange={setV} optional int min={0} max={20000} suffix="kcal" className="!h-16 [&_input]:!text-[28px]" />
      <div className="num mt-2 px-1 text-[12.5px] text-mute">{w.activity?.origin
        ? estimate ? `Valore importato · ${fmtN(estimate)} kcal` : 'Calorie assenti nella sessione importata.'
        : `Flex stima ${fmtN(estimate)} kcal in base a durata${w.activity ? ', intensità' : ''} e peso.`}</div>
      <Btn className="mt-4 w-full" disabled={v == null} onClick={() => done(v!)}>
        Salva
      </Btn>
      {w.kcal != null && (
        <Btn variant="dark" className="mt-2 w-full" onClick={() => done(undefined)}>
          {w.activity?.origin ? 'Ripristina valore importato' : 'Torna alla stima'}
        </Btn>
      )}
    </>
  )
}

export default function KcalSheet({ w, open, onClose }: { w: Workout; open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Calorie dell’allenamento">
      {open && <Form w={w} onClose={onClose} />}
    </Sheet>
  )
}
