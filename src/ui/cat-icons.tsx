import {
  Apple,
  Bean,
  Beef,
  Beer,
  CakeSlice,
  Candy,
  Carrot,
  ChefHat,
  Cheese,
  Coffee,
  Cookie,
  CupSoda,
  Drumstick,
  Egg,
  Fish,
  Flame,
  GlassWater,
  Ham,
  Hexagon,
  IceCreamCone,
  Martini,
  Milk,
  Nut,
  Pill,
  Pizza,
  Popcorn,
  Salad,
  Sandwich,
  Soup,
  Sprout,
  Utensils,
  Wheat,
  Wine,
  Croissant,
  Droplet,
  type LucideIcon,
} from 'lucide-react'
import { CATS, catOf, type CatId } from '../lib/cats'
import type { Food } from '../lib/types'
import { IconDot } from './kit'

/** Un'icona monocolore per categoria (stesso stile delle altre icone dell'app). */
export const CAT_ICON: Record<CatId, LucideIcon> = {
  frutta: Apple,
  verdura: Carrot,
  legumi: Bean,
  pasta: Wheat,
  cereali: Sprout,
  pane: Croissant,
  carne: Beef,
  pollame: Drumstick,
  salumi: Ham,
  pesce: Fish,
  uova: Egg,
  latte: Milk,
  formaggi: Cheese,
  dolci: CakeSlice,
  biscotti: Cookie,
  cioccolato: Candy,
  gelato: IceCreamCone,
  snack: Popcorn,
  secca: Nut,
  oli: Droplet,
  salse: Flame,
  miele: Hexagon,
  piatti: ChefHat,
  zuppe: Soup,
  insalate: Salad,
  pizza: Pizza,
  panini: Sandwich,
  acqua: GlassWater,
  caffe: Coffee,
  bibite: CupSoda,
  birra: Beer,
  vino: Wine,
  spirits: Martini,
  integratori: Pill,
  altro: Utensils,
}

export const catIcon = (id: string): LucideIcon => CAT_ICON[id as CatId] ?? Utensils

/** Cerchio con l'icona della categoria dell'alimento */
export function CatDot({ food, cat, size = 40 }: { food?: Pick<Food, 'name' | 'cat'> | null; cat?: string; size?: number }) {
  const id = cat ?? (food ? catOf(food) : 'altro')
  return <IconDot icon={catIcon(id)} size={size} />
}

/** Selettore di categoria (griglia di icone) */
export function CatPicker({ value, onChange }: { value: string; onChange: (id: CatId) => void }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {CATS.map((c) => {
        const I = CAT_ICON[c.id]
        const on = value === c.id
        return (
          <button
            key={c.id}
            onClick={() => onChange(c.id)}
            className={`press flex flex-col items-center gap-1 rounded-2xl px-1 py-2.5 ${on ? 'bg-accent text-on-accent' : 'bg-s2 text-mute'}`}
          >
            <I size={20} strokeWidth={2} />
            <span className="w-full truncate text-center text-[10.5px] leading-tight font-medium">{c.label.split(' e ')[0]}</span>
          </button>
        )
      })}
    </div>
  )
}
