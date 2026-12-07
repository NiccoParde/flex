/**
 * Icone dell'app tra cui scegliere. Le stesse liste sono in scripts/build-android-icons.py,
 * che genera le risorse Android corrispondenti.
 */
import { BicepsFlexed, Dumbbell, Flame, Heart, Zap, type LucideIcon } from 'lucide-react'

export const ICON_GLYPHS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: 'braccio', label: 'Braccio', icon: BicepsFlexed },
  { id: 'manubrio', label: 'Manubrio', icon: Dumbbell },
  { id: 'fiamma', label: 'Fiamma', icon: Flame },
  { id: 'fulmine', label: 'Fulmine', icon: Zap },
  { id: 'cuore', label: 'Cuore', icon: Heart },
]

export const ICON_COLORS: { id: string; label: string; bg: string; ink: string }[] = [
  { id: 'nero', label: 'Nero', bg: '#000000', ink: '#ffffff' },
  { id: 'bianco', label: 'Bianco', bg: '#ffffff', ink: '#000000' },
  { id: 'viola', label: 'Viola', bg: '#6d4aff', ink: '#ffffff' },
  { id: 'blu', label: 'Blu', bg: '#1f6feb', ink: '#ffffff' },
  { id: 'verde', label: 'Verde', bg: '#12a150', ink: '#ffffff' },
  { id: 'rosso', label: 'Rosso', bg: '#e5484d', ink: '#ffffff' },
  { id: 'arancio', label: 'Arancio', bg: '#f08c00', ink: '#ffffff' },
]
