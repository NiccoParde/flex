/** Scelta dell'icona di Flex nel telefono: disegno e colore. */
import { Check } from 'lucide-react'
import { useStore } from '../store'
import { ICON_COLORS, ICON_GLYPHS } from '../lib/appIcon'
import { isNative, setAppIcon } from '../lib/flex'
import { tap } from '../lib/native'
import { Card, cx, Header, SectionTitle } from '../ui/kit'

export default function AppIcon() {
  const icon = useStore((s) => s.settings.icon)
  const setSettings = useStore((s) => s.setSettings)
  const glyph = ICON_GLYPHS.find((g) => g.id === icon.glyph) ?? ICON_GLYPHS[0]
  const color = ICON_COLORS.find((c) => c.id === icon.color) ?? ICON_COLORS[0]

  const choose = (next: { glyph: string; color: string }) => {
    tap()
    setSettings({ icon: next })
    void setAppIcon(`${next.glyph}_${next.color}`)
  }

  return (
    <div className="min-h-full pb-12">
      <Header title="Icona dell’app" />
      <div className="px-5">
        <div className="mt-4 flex flex-col items-center gap-2">
          <span className="flex h-24 w-24 items-center justify-center rounded-[28px] border border-line" style={{ background: color.bg, color: color.ink }}>
            <glyph.icon size={50} strokeWidth={2} />
          </span>
          <span className="text-[13px] font-medium">Flex</span>
        </div>

        <SectionTitle>Disegno</SectionTitle>
        <Card>
          <div className="grid grid-cols-5 gap-2">
            {ICON_GLYPHS.map((g) => (
              <button
                key={g.id}
                aria-label={g.label}
                aria-pressed={g.id === glyph.id}
                onClick={() => choose({ glyph: g.id, color: color.id })}
                className={cx('press flex aspect-square items-center justify-center rounded-2xl', g.id === glyph.id ? 'bg-accent text-on-accent' : 'bg-s3')}
              >
                <g.icon size={24} />
              </button>
            ))}
          </div>
        </Card>

        <SectionTitle>Colore</SectionTitle>
        <Card>
          <div className="grid grid-cols-7 gap-2">
            {ICON_COLORS.map((c) => (
              <button
                key={c.id}
                aria-label={c.label}
                aria-pressed={c.id === color.id}
                onClick={() => choose({ glyph: glyph.id, color: c.id })}
                className="press flex aspect-square items-center justify-center rounded-full border border-line"
                style={{ background: c.bg, color: c.ink }}
              >
                {c.id === color.id && <Check size={16} strokeWidth={3} />}
              </button>
            ))}
          </div>
        </Card>
        <div className="mt-3 px-1 text-[12.5px] leading-relaxed text-mute">
          {isNative
            ? 'La nuova icona viene applicata quando esci dall’app. Su alcuni telefoni occorre qualche secondo, oppure va aggiunta di nuovo alla schermata Home.'
            : 'L’icona si cambia nell’app Android. La scelta resta salvata.'}
        </div>
      </div>
    </div>
  )
}
