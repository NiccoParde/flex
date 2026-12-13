import { APP_NAME, APP_VERSION_LABEL } from '../lib/version'
import { Aurora } from './extras'

// braccio del logo (Lucide "biceps-flexed", ISC) in tre pose con gli stessi comandi: disteso, flesso, "pompato"
const ARM = [
  {
    rest: 'M12.4 15.6C13.2 14.4 15 13.6 17 13.6C19.8 13.2 22 14.2 22 15.4C22 18.9 18 22 13 22C8.9 22 4.8 21.2 2.6 19.5C2.2 19.2 2 18.7 2 18.2C-0.87 16.57 -10.73 14.23 -7.96 7.37C-7.33 5.79 -5.63 5.08 -4.06 5.71C-3.04 6.12 -2.54 7.3 -2.95 8.32C-3.36 9.34 -3.92 9.65 -4.63 9.8',
    flex: 'M12.4 13C13.2 11.2 15 10 17 10C19.8 10 22 12.2 22 15C22 18.9 18 22 13 22C8.9 22 4.8 21.2 2.6 19.5C2.2 19.2 2 18.7 2 18.2C2.1 12.7 2.6 2 10 2C11.7 2 13 3.3 13 5C13 6.1 12.1 7 11 7C9.9 7 9.4 6.6 9 6',
    pump: 'M12.4 12.09C13.2 10.08 15 8.74 17 8.74C19.8 8.88 22 11.5 22 14.86C22 18.9 18 22 13 22C8.9 22 4.8 21.2 2.6 19.5C2.2 19.2 2 18.7 2 18.2C2.43 12.53 4 1.85 11.38 2.5C13.07 2.64 14.25 4.05 14.1 5.75C14.01 6.84 13.03 7.66 11.94 7.56C10.84 7.47 10.38 7.03 10.03 6.39',
  },
  {
    rest: 'M-3.53 9.21C-2.32 10.55 6.33 11.41 7.62 14.67',
    flex: 'M9.96 6.8C8 8 9.5 13 8 15',
    pump: 'M10.92 7.27C8.78 8.27 9.69 13.18 8.03 15.03',
  },
  {
    rest: 'M15 16.2C13.6 15.2 9 15.6 7.4 16.6',
    flex: 'M15 14C13.6 12.2 9 12.6 7.4 16',
    pump: 'M15 13.23C13.6 11.15 9 11.55 7.4 15.79',
  },
]

const DUR = '2.4s'
const TIMES = '0;0.28;0.38;0.48;0.82;1'
const SPLINES = Array(5).fill('0.4 0 0.2 1').join(';')

const still = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Caricamento all'apertura: il braccio del logo flette; sotto versione e autore */
export default function Splash({ error, leaving }: { error?: string; leaving?: boolean }) {
  return (
    <div
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-black transition-opacity duration-500"
      style={{ opacity: leaving ? 0 : 1, pointerEvents: leaving ? 'none' : 'auto' }}
    >
      {/* lo stesso sfondo della Home */}
      <Aurora />
      <svg width="192" height="104" viewBox="-12 -1 48 26" fill="none" stroke="var(--color-white)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={APP_NAME} className="relative overflow-visible">
        {ARM.map((a, i) => (
          <path key={i} d={still ? a.flex : a.rest}>
            {!still && (
              <animate attributeName="d" dur={DUR} repeatCount="indefinite" calcMode="spline" keyTimes={TIMES} keySplines={SPLINES} values={[a.rest, a.flex, a.pump, a.flex, a.flex, a.rest].join(';')} />
            )}
          </path>
        ))}
        {/* tre trattini di "sforzo" quando il muscolo è contratto */}
        {!still && (
          <path d="M19.7 5.2L20.6 2.6M23 7.2L25.2 5.4M24.6 10.6L27.3 10" strokeWidth="1.3" opacity="0">
            <animate attributeName="opacity" dur={DUR} repeatCount="indefinite" keyTimes="0;0.28;0.38;0.6;0.8;1" values="0;0;1;1;0;0" />
          </path>
        )}
      </svg>
      <div className="relative mt-4 text-[26px] font-bold tracking-tight">{APP_NAME}</div>
      {error && <div className="relative mt-3 max-w-[280px] text-center text-[13px] text-down">{error}</div>}
      <div className="absolute inset-x-0 text-center text-[11.5px] leading-relaxed text-mute" style={{ bottom: 'calc(var(--sab) + 22px)' }}>
        Versione {APP_VERSION_LABEL}
        <br />
        By NiccoParde
      </div>
    </div>
  )
}
