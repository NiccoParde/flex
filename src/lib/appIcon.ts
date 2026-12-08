/**
 * Icone dell'app tra cui scegliere. Le stesse liste sono in scripts/build-icon-paths.mjs e
 * scripts/build-android-icons.py, che generano le risorse Android corrispondenti.
 */
import { Activity, Anchor, Apple, BicepsFlexed, Bike, Brain, Carrot, Crown, Droplet, Dumbbell, Flame, Footprints, Gem, Heart, HeartPulse, Infinity as InfinityIcon, Leaf, Medal, Moon, Mountain, Rocket, Shield, Snowflake, Star, Sun, Target, Timer, Trophy, Waves, Zap, type LucideIcon } from 'lucide-react'

export const ICON_GLYPHS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: 'braccio', label: 'Braccio', icon: BicepsFlexed },
  { id: 'manubrio', label: 'Manubrio', icon: Dumbbell },
  { id: 'fiamma', label: 'Fiamma', icon: Flame },
  { id: 'fulmine', label: 'Fulmine', icon: Zap },
  { id: 'cuore', label: 'Cuore', icon: Heart },
  { id: 'battito', label: 'Battito', icon: HeartPulse },
  { id: 'attivita', label: 'Attività', icon: Activity },
  { id: 'trofeo', label: 'Trofeo', icon: Trophy },
  { id: 'medaglia', label: 'Medaglia', icon: Medal },
  { id: 'corona', label: 'Corona', icon: Crown },
  { id: 'stella', label: 'Stella', icon: Star },
  { id: 'bersaglio', label: 'Bersaglio', icon: Target },
  { id: 'montagna', label: 'Montagna', icon: Mountain },
  { id: 'foglia', label: 'Foglia', icon: Leaf },
  { id: 'mela', label: 'Mela', icon: Apple },
  { id: 'carota', label: 'Carota', icon: Carrot },
  { id: 'razzo', label: 'Razzo', icon: Rocket },
  { id: 'sole', label: 'Sole', icon: Sun },
  { id: 'luna', label: 'Luna', icon: Moon },
  { id: 'goccia', label: 'Goccia', icon: Droplet },
  { id: 'bici', label: 'Ciclismo', icon: Bike },
  { id: 'orme', label: 'Orme', icon: Footprints },
  { id: 'timer', label: 'Cronometro', icon: Timer },
  { id: 'scudo', label: 'Scudo', icon: Shield },
  { id: 'diamante', label: 'Diamante', icon: Gem },
  { id: 'infinito', label: 'Infinito', icon: InfinityIcon },
  { id: 'cervello', label: 'Mente', icon: Brain },
  { id: 'onde', label: 'Onde', icon: Waves },
  { id: 'fiocco', label: 'Fiocco di neve', icon: Snowflake },
  { id: 'ancora', label: 'Ancora', icon: Anchor },
]

export const ICON_COLORS: { id: string; label: string; bg: string; ink: string }[] = [
  { id: 'nero', label: 'Nero', bg: '#000000', ink: '#ffffff' },
  { id: 'bianco', label: 'Bianco', bg: '#ffffff', ink: '#000000' },
  { id: 'viola', label: 'Viola', bg: '#6d4aff', ink: '#ffffff' },
  { id: 'blu', label: 'Blu', bg: '#1f6feb', ink: '#ffffff' },
  { id: 'verde', label: 'Verde', bg: '#12a150', ink: '#ffffff' },
  { id: 'rosso', label: 'Rosso', bg: '#e5484d', ink: '#ffffff' },
  { id: 'arancio', label: 'Arancio', bg: '#f08c00', ink: '#ffffff' },
  { id: 'giallo', label: 'Giallo', bg: '#f5c518', ink: '#000000' },
  { id: 'rosa', label: 'Rosa', bg: '#e64980', ink: '#ffffff' },
  { id: 'turchese', label: 'Turchese', bg: '#0c8599', ink: '#ffffff' },
  { id: 'indaco', label: 'Indaco', bg: '#3b3fb8', ink: '#ffffff' },
  { id: 'grigio', label: 'Grigio', bg: '#495057', ink: '#ffffff' },
]
