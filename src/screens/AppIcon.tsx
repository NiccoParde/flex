/** Scelta dell'icona di Flex nel telefono: disegno e colore. */
import { Check } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ICON_COLORS, ICON_GLYPHS } from '../lib/appIcon'
import { appIcon } from '../lib/flex'
import { tap } from '../lib/native'
import { Btn, Card, cx, Header, SectionTitle } from '../ui/kit'

export default function AppIcon() {
  const [current, setCurrent] = useState('')
  const [icon, setIcon] = useState({ glyph: 'braccio', color: 'nero' })
  const [busy, setBusy] = useState(true)
  const [message, setMessage] = useState('')
  useEffect(() => {
    void appIcon().then(({ name, supported }) => {
      if (!supported) return setMessage('Icone alternative non disponibili su questo dispositivo.')
      const [glyph, color] = name.split('_')
      setIcon({ glyph, color })
      setCurrent(name)
    }).catch(() => setMessage('Impossibile leggere l’icona attuale.')).finally(() => setBusy(false))
  }, [])
  const glyph = ICON_GLYPHS.find((g) => g.id === icon.glyph) ?? ICON_GLYPHS[0]
  const color = ICON_COLORS.find((c) => c.id === icon.color) ?? ICON_COLORS[0]

  const choose = (next: { glyph: string; color: string }) => {
    tap()
    setMessage('')
    setIcon(next)
  }

  const name = glyph.id + '_' + color.id
  const apply = async () => {
    setBusy(true)
    try {
      const result = await appIcon(name)
      setCurrent(result.name)
      setMessage(result.name === name ? 'Icona aggiornata.' : 'Icona non modificata.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Impossibile modificare l’icona.')
    } finally { setBusy(false) }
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
          <div className="grid grid-cols-6 gap-2">
            {ICON_GLYPHS.map((g) => (
              <button
                disabled={busy || !current}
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
          <div className="grid grid-cols-6 gap-3">
            {ICON_COLORS.map((c) => (
              <button
                disabled={busy || !current}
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
        <Btn className="mt-4 w-full" disabled={busy || !current || current === name} onClick={apply}>
          {busy ? 'Attendi…' : current === name ? 'Icona in uso' : 'Applica icona'}
        </Btn>
        <button className="mt-3 w-full py-2 text-sm" disabled={busy || !current} onClick={() => choose({ glyph: 'braccio', color: 'nero' })}>Seleziona originale</button>
        <p role="status" className="mt-2 text-center text-sm text-mute">{message}</p>
      </div>
    </div>
  )
}
