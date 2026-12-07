import { Dumbbell } from 'lucide-react'
import { useEffect, useState } from 'react'
import { exGif, exImg, MUSCLE_COLOR, useExDB } from '../lib/exercises'
import type { Exercise } from '../lib/types'
import { cx } from './kit'

export function ExThumb({ ex, size = 44, animate }: { ex?: Exercise; size?: number; animate?: boolean }) {
  const [f, setF] = useState(0)
  const [err, setErr] = useState(false)
  useEffect(() => {
    if (!animate || !ex || ex.images.length < 2) return
    const t = setInterval(() => setF((x) => 1 - x), 900)
    return () => clearInterval(t)
  }, [animate, ex])
  const color = ex ? MUSCLE_COLOR[ex.primaryMuscles[0]] ?? '#555' : '#333'
  if (!ex || err || !ex.images.length)
    return (
      <span className="flex shrink-0 items-center justify-center rounded-xl" style={{ width: size, height: size, minWidth: size, background: color }}>
        <Dumbbell size={size * 0.45} color="#fff" />
      </span>
    )
  return (
    <span className="relative block shrink-0 overflow-hidden rounded-xl bg-[#fff]" style={{ width: size, height: size, minWidth: size }}>
      <img
        src={exImg(ex, f)}
        alt=""
        loading="lazy"
        onError={() => setErr(true)}
        className="h-full w-full object-cover"
        draggable={false}
      />
      <span className="absolute right-1 bottom-1 h-2 w-2 rounded-full ring-2 ring-[#fff]" style={{ background: color }} />
    </span>
  )
}

/** Animazione a 2 fotogrammi con dissolvenza (inizio ↔ fine movimento) */
export function ExAnim({ ex, className }: { ex: Exercise; className?: string }) {
  const [f, setF] = useState(0)
  const [playing, setPlaying] = useState(true)
  const gifs = useExDB((s) => s.gifs)
  const [gifErr, setGifErr] = useState(false)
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
  if (!ex.images.length)
    return (
      <div className={cx('flex items-center justify-center rounded-3xl bg-s2', className)}>
        <Dumbbell size={48} className="text-dim" />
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
