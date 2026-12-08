import { Check, Plus, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useStore } from '../store'
import { accentFor, ACCENTS, BG_TONES, DEFAULT_SETTINGS, inkFor, MACRO_DEFAULT, MACRO_SWATCHES, TEXT_SWATCHES, textReadable, toneOf, type BgTone, type Settings } from '../lib/theme'
import { useSystemDark } from '../lib/systemTheme'
import { tap } from '../lib/native'
import { Card, ConfirmSheet, cx, Header, SectionTitle, Toggle } from '../ui/kit'

function Swatches({ value, colors, onChange, show = (c) => c }: { value: string; colors: string[]; onChange: (c: string) => void; show?: (c: string) => string }) {
  const isHex = /^#[0-9a-f]{6}$/i.test(value)
  const custom = isHex && !colors.includes(value)
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {colors.map((c) => (
        <button
          key={c}
          aria-label={c}
          aria-pressed={value === c}
          onClick={() => {
            tap()
            onChange(c)
          }}
          className={cx('h-9 w-9 rounded-full border border-line ring-offset-2 ring-offset-s2 transition-transform', value === c && 'scale-105 ring-2 ring-white')}
          style={{ background: show(c) }}
        />
      ))}
      <label
        className={cx('relative flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-line ring-offset-2 ring-offset-s2', custom ? 'ring-2 ring-white' : 'bg-s3')}
        style={custom ? { background: value } : undefined}
      >
        {!custom && <Plus size={15} className="text-mute" />}
        <input type="color" aria-label="Colore personalizzato" value={isHex ? value : '#888888'} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </label>
    </div>
  )
}

function Reset({ onClick, label = 'Ripristina' }: { onClick: () => void; label?: string }) {
  return (
    <button onClick={onClick} className="press mt-3 flex w-full items-center justify-center gap-2 border-t border-line pt-3 text-[13.5px] font-medium text-mute">
      <RotateCcw size={14} /> {label}
    </button>
  )
}

function Tones({ light, value, onChange }: { light: boolean; value: BgTone; onChange: (k: BgTone) => void }) {
  return (
    <>
      <div className="mb-2 text-[12px] font-semibold tracking-wide text-dim uppercase">{light ? 'Chiari' : 'Scuri'}</div>
      <div className="grid grid-cols-4 gap-2">
        {(Object.keys(BG_TONES) as BgTone[])
          .filter((k) => BG_TONES[k].light === light)
          .map((k) => {
            const t = BG_TONES[k]
            const on = value === k
            return (
              <button
                key={k}
                aria-pressed={on}
                onClick={() => {
                  tap()
                  onChange(k)
                }}
                className="press text-center"
              >
                <div className={cx('relative h-14 rounded-2xl border p-2 ring-offset-2 ring-offset-s2', on ? 'border-transparent ring-2 ring-white' : 'border-line')} style={{ background: t.bg }}>
                  <div className="h-full rounded-lg" style={{ background: t.s2, border: `1px solid ${t.line}` }} />
                  {on && <Check size={16} strokeWidth={3} className="absolute inset-0 m-auto" color={t.light ? '#111114' : '#ffffff'} />}
                </div>
                <div className={cx('mt-1 text-[11.5px]', on ? 'font-semibold' : 'text-mute')}>{t.label}</div>
              </button>
            )
          })}
      </div>
    </>
  )
}

const ASK = {
  accent: { title: 'Ripristinare il colore?', sub: 'Torna al colore predefinito.' },
  bg: { title: 'Ripristinare lo sfondo?', sub: 'Torna nero, con la sfumatura attiva.' },
  text: { title: 'Ripristinare i testi?', sub: 'Il colore torna automatico.' },
  macro: { title: 'Ripristinare i nutrienti?', sub: 'Proteine rosse, carboidrati ambra, grassi grigi, fibre verdi, zuccheri bianchi, saturi arancio, sale viola.' },
  all: { title: 'Ripristinare tutto?', sub: 'Colore, sfondo, testi e nutrienti tornano come all’inizio.' },
}

const DEFAULTS: Record<keyof typeof ASK, Partial<Settings>> = {
  accent: { accent: DEFAULT_SETTINGS.accent },
  bg: { bg: DEFAULT_SETTINGS.bg, autoTone: DEFAULT_SETTINGS.autoTone, gradient: DEFAULT_SETTINGS.gradient },
  text: { text: DEFAULT_SETTINGS.text },
  macro: { macro: { ...MACRO_DEFAULT } },
  all: { accent: DEFAULT_SETTINGS.accent, bg: DEFAULT_SETTINGS.bg, autoTone: DEFAULT_SETTINGS.autoTone, gradient: DEFAULT_SETTINGS.gradient, text: DEFAULT_SETTINGS.text, macro: { ...MACRO_DEFAULT } },
}

const NUTRIENTS = [
  ['p', 'Proteine'],
  ['c', 'Carboidrati'],
  ['f', 'Grassi'],
  ['fib', 'Fibre'],
  ['sug', 'Zuccheri'],
  ['sat', 'Grassi saturi'],
  ['salt', 'Sale'],
] as const

export default function Colors() {
  const s = useStore((x) => x.settings)
  const set = useStore((x) => x.setSettings)
  const [nutrient, setNutrient] = useState<(typeof NUTRIENTS)[number][0]>('fib')
  const [ask, setAsk] = useState<keyof typeof ASK | null>(null)
  const systemDark = useSystemDark((x) => x.dark)
  /** lo sfondo in uso, che seguendo il telefono può essere diverso da quello scelto */
  const bg = toneOf(s, systemDark)
  const light = BG_TONES[bg]?.light ?? false
  const ink = inkFor(s.text, bg)
  const auto = s.text === 'auto'
  const unreadable = !auto && !textReadable(s.text, bg)

  return (
    <div className="pb-16">
      <Header title="Colore" />
      <div className="px-5">
        <SectionTitle>Colore</SectionTitle>
        <Card>
          <Swatches value={s.accent} colors={ACCENTS} show={(c) => accentFor(c, ink, bg)} onChange={(accent) => set({ accent })} />
          <Reset onClick={() => setAsk('accent')} />
        </Card>

        <SectionTitle>Sfondo</SectionTitle>
        <Card>
          <div className="mb-3 flex items-center gap-3 border-b border-line pb-3">
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-medium">Tema del sistema</div>
              <div className="text-[12.5px] text-mute">Chiaro o scuro come il telefono</div>
            </div>
            <Toggle on={s.autoTone} onChange={(autoTone) => set({ autoTone })} label="Tema del sistema" />
          </div>
          {/* scegliendo uno sfondo si smette di seguire il telefono */}
          <Tones light={false} value={bg} onChange={(k) => set({ bg: k, autoTone: false })} />
          <div className="mt-4">
            <Tones light value={bg} onChange={(k) => set({ bg: k, autoTone: false })} />
          </div>
          <div className="mt-3 flex items-center gap-3 border-t border-line pt-3">
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-medium">Sfumatura</div>
              <div className="text-[12.5px] text-mute">Il colore sale dal basso</div>
            </div>
            <Toggle on={s.gradient} onChange={(gradient) => set({ gradient })} label="Sfumatura di sfondo" />
          </div>
          <Reset onClick={() => setAsk('bg')} />
        </Card>

        <SectionTitle>Testi</SectionTitle>
        <Card>
          <button
            aria-pressed={auto}
            onClick={() => {
              tap()
              set({ text: 'auto' })
            }}
            className={cx('press mb-3 rounded-full px-4 py-2 text-[13.5px] font-semibold', auto ? 'bg-accent text-on-accent' : 'bg-s3')}
          >
            Automatico
          </button>
          <Swatches value={s.text} colors={light ? TEXT_SWATCHES.light : TEXT_SWATCHES.dark} onChange={(text) => set({ text })} />
          {unreadable && <div className="mt-2 text-[12.5px] text-warn">Poco leggibile su questo sfondo: uso il colore automatico.</div>}
          <div className="mt-3 rounded-2xl bg-s3 px-4 py-3">
            <div className="text-[15px] font-semibold">Anteprima</div>
            <div className="text-[13px] text-mute">Testo secondario · 1.850 kcal</div>
          </div>
          <Reset onClick={() => setAsk('text')} />
        </Card>

        <SectionTitle>Nutrienti</SectionTitle>
        <Card>
          {/* ogni nutriente ha il suo colore: si sceglie quale cambiare, poi la tinta */}
          <div className="flex flex-wrap gap-1.5">
            {NUTRIENTS.map(([k, label]) => (
              <button
                key={k}
                aria-pressed={nutrient === k}
                onClick={() => {
                  tap()
                  setNutrient(k)
                }}
                className={cx('press flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-semibold', nutrient === k ? 'bg-s3 ring-2 ring-white' : 'bg-s3 text-mute')}
              >
                <span className="h-2.5 w-2.5 rounded-full border border-line" style={{ background: accentFor(s.macro[k], ink, bg) }} />
                {label}
              </button>
            ))}
          </div>
          <div className="mt-4 border-t border-line pt-4">
            <Swatches value={s.macro[nutrient]} colors={MACRO_SWATCHES} onChange={(c) => set({ macro: { ...s.macro, [nutrient]: c } })} />
          </div>
          <Reset onClick={() => setAsk('macro')} />
        </Card>

        <button onClick={() => setAsk('all')} className="press mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-down/15 text-[15px] font-semibold text-down">
          <RotateCcw size={17} /> Ripristina tutto
        </button>
      </div>

      <ConfirmSheet
        open={!!ask}
        onClose={() => setAsk(null)}
        onConfirm={() => ask && set(DEFAULTS[ask])}
        icon={RotateCcw}
        title={ask ? ASK[ask].title : ''}
        sub={ask ? ASK[ask].sub : ''}
        action="Ripristina"
      />
    </div>
  )
}
