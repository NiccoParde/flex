import { ImageOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { exCategory, exGif, exImg, MUSCLE_COLOR, useExDB } from '../lib/exercises'
import type { Exercise } from '../lib/types'
import { CAT_ICON } from './exercise-icons'
import { cx } from './kit'

/** Icona della categoria con il pallino del muscolo principale; foto e animazione stanno nella scheda. */
export function ExThumb({ ex, size = 44 }: { ex?: Exercise; size?: number }) {
  const color = ex ? MUSCLE_COLOR[ex.primaryMuscles[0]] ?? '#555' : '#555'
  const Icon = CAT_ICON[exCategory(ex)]
  return (
    <span className="relative flex shrink-0 items-center justify-center rounded-xl bg-s3" style={{ width: size, height: size, minWidth: size }}>
      <Icon size={Math.round(size * 0.52)} />
      <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-black" style={{ background: color }} />
    </span>
  )
}

/** Animazione a 2 fotogrammi con dissolvenza (inizio ↔ fine movimento) */
export function ExAnim({ ex, className }: { ex: Exercise; className?: string }) {
  const [f, setF] = useState(0)
  const [playing, setPlaying] = useState(true)
  const gifs = useExDB((s) => s.gifs)
  const [gifErr, setGifErr] = useState(false)
  // le immagini arrivano da internet: senza rete si avvisa invece di mostrare un riquadro vuoto
  const [imgErr, setImgErr] = useState(false)
  const gif = gifErr ? '' : exGif(ex, gifs)
  useEffect(() => {
    if (!playing || ex.images.length < 2) return
    const t = setInterval(() => setF((x) => 1 - x), 1100)
    return () => clearInterval(t)
  }, [playing, ex])
  if (gif)
    return (
      <div className={cx('relative overflow-hidden rounded-3xl bg-[#fff]', className)}>
        <img src={gif} alt="" draggable={false} onError={() => setGifErr(true)} className="absolute inset-0 h-full w-full object-contain" />
      </div>
    )
  if (!ex.images.length || imgErr)
    return (
      <div className="flex items-center justify-center gap-2 rounded-3xl bg-s2 px-4 py-4 text-center text-[13px] text-mute">
        <ImageOff size={18} className="shrink-0" />
        {imgErr ? 'Immagine non disponibile senza connessione' : 'Immagine non disponibile per questo esercizio'}
      </div>
    )
  return (
    <div className={cx('relative overflow-hidden rounded-3xl bg-[#fff]', className)} onClick={() => setPlaying((p) => !p)}>
      {ex.images.slice(0, 2).map((src, i) => (
        <img
          key={src}
          src={exImg(ex, i)}
          alt=""
          draggable={false}
          onError={() => setImgErr(true)}
          className="absolute inset-0 h-full w-full object-contain transition-opacity duration-500"
          style={{ opacity: f === i ? 1 : 0 }}
        />
      ))}
      <div className="absolute bottom-3 left-3 flex gap-1">
        {[0, 1].map((i) => (
          <span key={i} className={cx('h-1.5 rounded-full transition-all', f === i ? 'w-5 bg-[#000]' : 'w-1.5 bg-[#000]/30')} />
        ))}
      </div>
      {!playing && <div className="absolute top-3 right-3 rounded-full bg-[#000]/70 px-2 py-0.5 text-[11px] font-semibold text-[#fff]">pausa</div>}
    </div>
  )
}
