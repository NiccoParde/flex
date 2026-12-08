/** Icone degli attrezzi, nello stile delle altre (24×24, solo contorno). */
import { Dumbbell, HeartPulse, PersonStanding, Shapes } from 'lucide-react'
import type { ReactNode } from 'react'

type Icon = (p: { size: number }) => ReactNode

const draw = (paths: ReactNode): Icon =>
  function EquipmentIcon({ size }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {paths}
      </svg>
    )
  }

const Barbell = draw(<path d="M2 12h3M7 12h10M19 12h3M5 8v8M7 5v14M17 5v14M19 8v8" />)
const Kettlebell = draw(
  <>
    <path d="M8.5 9.5V6.5a3.5 3.5 0 0 1 7 0v3" />
    <path d="M8.5 9.5C6 11 4.7 13.6 5.1 16.8 5.4 19.4 7 21 9.2 21h5.6c2.200 0 3.800-1.600 4.100-4.200.4-3.200-.9-5.800-3.400-7.3Z" />
  </>,
)
const Cable = draw(
  <>
    <path d="M12 2v1.500" />
    <circle cx="12" cy="7" r="3.500" />
    <path d="M15.500 7v8" />
    <path d="M15.500 15 12 20.500h7Z" />
  </>,
)
const Machine = draw(
  <>
    <rect x="5" y="11" width="14" height="10" rx="1.500" />
    <path d="M5 14.500h14M5 17.800h14M12 11V3M8 3h8" />
  </>,
)
const Band = draw(<path d="M3 8v8M21 8v8M3 12c3 0 3-4.500 6-4.500s3 9 6 9 3-4.500 6-4.500" />)

const lucide = (I: typeof Dumbbell): Icon =>
  function LucideEquipment({ size }) {
    return <I size={size} />
  }

/** per famiglia di attrezzo (colonna `category` degli esercizi) */
export const EQUIPMENT_ICON: Record<string, Icon> = {
  Bilanciere: Barbell,
  Manubri: lucide(Dumbbell),
  Macchina: Machine,
  Cavi: Cable,
  'Corpo libero': lucide(PersonStanding),
  Kettlebell,
  Elastici: Band,
  Cardio: lucide(HeartPulse),
  Altro: lucide(Shapes),
}
