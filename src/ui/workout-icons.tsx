import {
  Activity, Anchor, ArrowUpFromLine, Atom, Axe, Backpack, Bike, BicepsFlexed, Bird, Bolt, Bone, Brain, Cat, ChevronsUp, Compass, Crosshair, Crown, Dog, Dumbbell,
  Feather, Fish, Flag, Flame, Flower, Footprints, Gauge, Gem, Goal, HandFist, Hammer, Heart, HeartPulse, Hourglass, Infinity as InfinityIcon, Landmark, Layers, Leaf,
  Medal, Moon, Mountain, MountainSnow, Orbit, PersonStanding, PersonRunning, PersonSwimming, Rabbit, Rocket, Sailboat, Shield, ShieldCheck, Shirt, Skull, Snowflake,
  Sparkles, Squirrel, Star, Sun, Sunrise, Swords, Target, Tent, Timer, TreePine, TrendingUp, Trophy, Turtle, Volleyball, Waves, Weight, Wind, Zap,
  type LucideIcon,
} from 'lucide-react'
import type { Routine, Workout } from '../lib/types'
import { IconDot } from './kit'

export const WORKOUT_ICONS = [
  // pesi
  { id: 'dumbbell', label: 'Pesi', icon: Dumbbell },
  { id: 'arm', label: 'Braccia', icon: BicepsFlexed },
  { id: 'leg', label: 'Gambe', icon: Footprints },
  { id: 'chest', label: 'Petto', icon: Shield },
  { id: 'back', label: 'Schiena', icon: Mountain },
  { id: 'shoulder', label: 'Spalle', icon: ArrowUpFromLine },
  { id: 'core', label: 'Core', icon: Target },
  { id: 'full', label: 'Total body', icon: PersonStanding },
  { id: 'strength', label: 'Forza', icon: HandFist },
  { id: 'kettle', label: 'Kettlebell', icon: Weight },
  { id: 'power', label: 'Potenza', icon: Zap },
  { id: 'hammer', label: 'Martello', icon: Hammer },
  { id: 'axe', label: 'Ascia', icon: Axe },
  { id: 'bolt', label: 'Esplosivo', icon: Bolt },
  { id: 'chevrons', label: 'Progressione', icon: ChevronsUp },
  { id: 'trend', label: 'Crescita', icon: TrendingUp },
  { id: 'layers', label: 'Volume', icon: Layers },
  { id: 'bone', label: 'Ossa', icon: Bone },
  // cardio e sport
  { id: 'cardio', label: 'Cardio', icon: HeartPulse },
  { id: 'heart', label: 'Cuore', icon: Heart },
  { id: 'run', label: 'Corsa', icon: PersonRunning },
  { id: 'bike', label: 'Bici', icon: Bike },
  { id: 'swim', label: 'Nuoto', icon: PersonSwimming },
  { id: 'hiit', label: 'HIIT', icon: Flame },
  { id: 'gauge', label: 'Intensità', icon: Gauge },
  { id: 'timer', label: 'Tempo', icon: Timer },
  { id: 'hourglass', label: 'Resistenza', icon: Hourglass },
  { id: 'volley', label: 'Palla', icon: Volleyball },
  { id: 'swords', label: 'Combattimento', icon: Swords },
  { id: 'goal', label: 'Obiettivo', icon: Goal },
  { id: 'sail', label: 'Vela', icon: Sailboat },
  { id: 'anchor', label: 'Canottaggio', icon: Anchor },
  { id: 'wind', label: 'Respiro', icon: Wind },
  { id: 'waves', label: 'Acqua', icon: Waves },
  // mobilità e benessere
  { id: 'mobility', label: 'Mobilità', icon: Activity },
  { id: 'infinity', label: 'Flusso', icon: InfinityIcon },
  { id: 'flower', label: 'Yoga', icon: Flower },
  { id: 'brain', label: 'Mente', icon: Brain },
  { id: 'moon', label: 'Sera', icon: Moon },
  { id: 'sunrise', label: 'Mattina', icon: Sunrise },
  { id: 'sun', label: 'Aperto', icon: Sun },
  { id: 'snow', label: 'Freddo', icon: Snowflake },
  { id: 'feather', label: 'Leggero', icon: Feather },
  { id: 'leaf', label: 'Natura', icon: Leaf },
  // outdoor
  { id: 'mountain', label: 'Montagna', icon: MountainSnow },
  { id: 'trek', label: 'Trekking', icon: Backpack },
  { id: 'tent', label: 'Campo', icon: Tent },
  { id: 'tree', label: 'Bosco', icon: TreePine },
  { id: 'compass', label: 'Orienteering', icon: Compass },
  { id: 'flag', label: 'Traguardo', icon: Flag },
  // stile e obiettivi
  { id: 'comp', label: 'Gara', icon: Trophy },
  { id: 'medal', label: 'Medaglia', icon: Medal },
  { id: 'crown', label: 'Re', icon: Crown },
  { id: 'star', label: 'Stella', icon: Star },
  { id: 'gem', label: 'Gemma', icon: Gem },
  { id: 'rocket', label: 'Razzo', icon: Rocket },
  { id: 'sparkles', label: 'Speciale', icon: Sparkles },
  { id: 'crosshair', label: 'Precisione', icon: Crosshair },
  { id: 'shield2', label: 'Difesa', icon: ShieldCheck },
  { id: 'atom', label: 'Scienza', icon: Atom },
  { id: 'orbit', label: 'Orbita', icon: Orbit },
  { id: 'landmark', label: 'Palestra', icon: Landmark },
  { id: 'shirt', label: 'Abbigliamento', icon: Shirt },
  { id: 'skull', label: 'Hardcore', icon: Skull },
  // animali
  { id: 'cat', label: 'Gatto', icon: Cat },
  { id: 'dog', label: 'Cane', icon: Dog },
  { id: 'bird', label: 'Uccello', icon: Bird },
  { id: 'fish', label: 'Pesce', icon: Fish },
  { id: 'rabbit', label: 'Coniglio', icon: Rabbit },
  { id: 'squirrel', label: 'Scoiattolo', icon: Squirrel },
  { id: 'turtle', label: 'Tartaruga', icon: Turtle },
] as const satisfies readonly { id: string; label: string; icon: LucideIcon }[]

export type WorkoutIconId = (typeof WORKOUT_ICONS)[number]['id']

export const workoutIcon = (id?: string | null): LucideIcon => WORKOUT_ICONS.find((w) => w.id === id)?.icon ?? Dumbbell

/** Icona dedotta dal nome ("Push" → petto, "Gambe" → gamba…) quando non ne è stata scelta una */
export function guessWorkoutIcon(name: string): WorkoutIconId {
  const n = name.toLowerCase()
  const rules: [RegExp, WorkoutIconId][] = [
    [/push|petto|chest|panca/, 'chest'],
    [/pull|schiena|back|dors/, 'back'],
    [/leg|gamb|squat|glute|lower/, 'leg'],
    [/brac|arm|bicip|tricip/, 'arm'],
    [/spall|shoulder/, 'shoulder'],
    [/core|addom|abs/, 'core'],
    [/full|total|corpo/, 'full'],
    [/corsa|run/, 'run'],
    [/bici|bike|cicl/, 'bike'],
    [/nuot|swim/, 'swim'],
    [/hiit|circuit/, 'hiit'],
    [/cardio/, 'cardio'],
    [/mobil|stretch|yoga/, 'mobility'],
    [/kettle/, 'kettle'],
  ]
  return rules.find(([re]) => re.test(n))?.[1] ?? 'dumbbell'
}

/** Icona di una routine: quella scelta, altrimenti dedotta dal nome */
export const iconOfRoutine = (r: Routine) => r.icon ?? guessWorkoutIcon(r.name)

/** Icona di un allenamento: la sua, altrimenti quella della routine di origine o dedotta dal nome */
export const iconOfWorkout = (w: Workout, routines: Routine[]) => {
  const r = routines.find((x) => x.id === w.routineId)
  return w.icon ?? (r ? iconOfRoutine(r) : guessWorkoutIcon(w.name))
}

export function WorkoutDot({ id, size = 40 }: { id?: string | null; size?: number }) {
  return <IconDot icon={workoutIcon(id)} size={size} />
}

export function WorkoutIconPicker({ value, onChange }: { value: string; onChange: (id: WorkoutIconId) => void }) {
  return (
    <div className="no-scrollbar grid max-h-[232px] grid-cols-6 gap-2 overflow-y-auto rounded-2xl pr-0.5">
      {WORKOUT_ICONS.map((w) => {
        const I = w.icon
        const on = value === w.id
        return (
          <button
            key={w.id}
            onClick={() => onChange(w.id)}
            aria-label={w.label}
            className={`press flex h-11 items-center justify-center rounded-2xl ${on ? 'bg-accent text-on-accent' : 'bg-s2 text-mute'}`}
          >
            <I size={20} strokeWidth={2} />
          </button>
        )
      })}
    </div>
  )
}
