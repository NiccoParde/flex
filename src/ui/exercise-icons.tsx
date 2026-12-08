/** Icone delle categorie di esercizio e degli attrezzi, nello stile delle altre (24×24, solo contorno). */
import { BicepsFlexed, Dumbbell, HeartPulse, PersonStanding, Shapes } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ExCat } from '../lib/exercises'

type Icon = (p: { size: number }) => ReactNode

const draw = (paths: ReactNode): Icon =>
  function DrawnIcon({ size }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {paths}
      </svg>
    )
  }

const lucide = (I: typeof Dumbbell): Icon =>
  function LucideIconAt({ size }) {
    return <I size={size} />
  }

/* ---------- zone del corpo ---------- */

const Chest = draw(
  <>
    <path d="M12 7C10 5.4 6.2 5.2 4 7.4 2.6 9.200 2.800 13 4.600 15c2 2.100 5.800 1.800 7.400-.5Z" />
    <path d="M12 7c2-1.600 5.800-1.800 8 .4 1.400 1.800 1.200 5.600-.6 7.600-2 2.100-5.800 1.800-7.4-.5" />
  </>,
)
const Back = draw(
  <>
    <path d="M4 4c2 1 4.5 1.5 8 1.5S18 4 20 4c0 5-2 8.5-4 11.5V20H8v-4.5C6 12.500 4 9 4 4Z" />
    <path d="M12 9v8M8.500 10.500 12 13l3.500-2.500" />
  </>,
)
const Shoulders = draw(
  <>
    <circle cx="12" cy="6" r="3" />
    <path d="M3 20v-3.500A5.500 5.500 0 0 1 8.500 11h7a5.500 5.500 0 0 1 5.500 5.500V20" />
    <path d="M6.500 11.700c1.600 1.800 1.800 4.800.5 7M17.500 11.700c-1.600 1.800-1.800 4.800-.5 7" />
  </>,
)
const Legs = draw(<path d="M7 3h10l1 8-1.500 10H13.800L12 11l-1.800 10H7.500L6 11Z" />)
const Core = draw(
  <>
    <path d="M6 3h12l-1.200 8L18 21H6l1.200-10Z" />
    <path d="M12 6v12M9 9.500h6M9 14h6" />
  </>,
)

export const CAT_ICON: Record<ExCat, Icon> = {
  Petto: Chest,
  Schiena: Back,
  Spalle: Shoulders,
  Braccia: lucide(BicepsFlexed),
  Gambe: Legs,
  Core,
  'Corpo libero': lucide(PersonStanding),
  Cardio: lucide(HeartPulse),
  Altro: lucide(Shapes),
}

/* ---------- attrezzi ---------- */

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

/** per attrezzo (colonna `category` degli esercizi) */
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
