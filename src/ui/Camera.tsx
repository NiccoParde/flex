/**
 * Fotocamera a tutto schermo con la sagoma dello scatto precedente in trasparenza,
 * per rifare foto e video nella stessa posizione. Nessun audio.
 */
import { Circle, Layers, Square, SwitchCamera, Timer, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNav } from '../nav'
import { useMedia } from '../lib/media'
import { success, tap } from '../lib/native'
import { cx } from './kit'

const MAX_VIDEO_S = 15

export default function CameraShot({
  ghost,
  video: allowVideo,
  onCapture,
  onClose,
}: {
  /** scatto o video precedente da sovrapporre */
  ghost?: { media: string; kind: 'photo' | 'video' }
  video?: boolean
  onCapture: (data: Blob, kind: 'photo' | 'video') => void
  onClose: () => void
}) {
  const nav = useNav()
  const view = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const [mode, setMode] = useState<'photo' | 'video'>(ghost?.kind === 'video' && allowVideo ? 'video' : 'photo')
  const [error, setError] = useState(false)
  const [overlay, setOverlay] = useState(0.35)
  const [delay, setDelay] = useState(0)
  const [count, setCount] = useState(0)
  const [rec, setRec] = useState(0)
  const ghostUrl = useMedia(ghost?.media)
  const mounted = useRef(true)

  useEffect(() => nav.onBack(() => (onClose(), true)), [nav, onClose])

  useEffect(() => {
    let dead = false
    setError(false)
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1706 } }, audio: false })
      .then((s) => {
        if (dead) return s.getTracks().forEach((t) => t.stop())
        stream.current = s
        if (view.current) {
          view.current.srcObject = s
          void view.current.play().catch(() => {})
        }
      })
      .catch(() => !dead && setError(true))
    if (!navigator.mediaDevices) setError(true)
    return () => {
      dead = true
      stream.current?.getTracks().forEach((t) => t.stop())
      stream.current = null
    }
  }, [facing])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (recorder.current?.state === 'recording') recorder.current.stop()
    }
  }, [])

  const shoot = () => {
    const v = view.current
    if (!v?.videoWidth) return
    const c = document.createElement('canvas')
    const k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight))
    c.width = Math.round(v.videoWidth * k)
    c.height = Math.round(v.videoHeight * k)
    const g = c.getContext('2d')!
    // la camera frontale si vede specchiata: si salva come appare
    if (facing === 'user') {
      g.translate(c.width, 0)
      g.scale(-1, 1)
    }
    g.drawImage(v, 0, 0, c.width, c.height)
    c.toBlob(
      (b) => {
        if (!b) return
        success()
        onCapture(b, 'photo')
      },
      'image/jpeg',
      0.85,
    )
  }

  const record = () => {
    if (!stream.current) return
    const chunks: Blob[] = []
    const r = new MediaRecorder(stream.current, { videoBitsPerSecond: 2_500_000 })
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    r.onstop = () => {
      if (!mounted.current || !chunks.length) return
      success()
      onCapture(new Blob(chunks, { type: r.mimeType || 'video/webm' }), 'video')
    }
    recorder.current = r
    r.start()
    setRec(1)
  }
  const stop = () => {
    if (recorder.current?.state === 'recording') recorder.current.stop()
    setRec(0)
  }
  useEffect(() => {
    if (!rec) return
    if (rec > MAX_VIDEO_S) return stop()
    const t = setTimeout(() => setRec((x) => x + 1), 1000)
    return () => clearTimeout(t)
  }, [rec])

  useEffect(() => {
    if (!count) return
    const t = setTimeout(() => {
      tap()
      setCount(count - 1)
      if (count === 1) (mode === 'photo' ? shoot : record)()
    }, 1000)
    return () => clearTimeout(t)
  }, [count])

  const trigger = () => {
    tap()
    if (rec) return stop()
    if (delay) setCount(delay)
    else (mode === 'photo' ? shoot : record)()
  }

  const mirror = facing === 'user' ? 'scaleX(-1)' : undefined

  return (
    <div className="anim-fade fixed inset-0 z-[90] mx-auto flex max-w-[480px] flex-col bg-[#000] text-[#fff]">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <video ref={view} playsInline muted className="absolute inset-0 h-full w-full object-cover" style={{ transform: mirror }} />
        {ghostUrl &&
          !rec &&
          (ghost?.kind === 'video' ? (
            <video src={ghostUrl + '#t=0.1'} muted playsInline preload="auto" className="pointer-events-none absolute inset-0 h-full w-full object-cover" style={{ opacity: overlay }} />
          ) : (
            <img src={ghostUrl} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover" style={{ opacity: overlay }} />
          ))}
        {error && <div className="absolute inset-0 flex items-center justify-center px-8 text-center text-[14px]">Fotocamera non disponibile. Controlla il permesso nelle impostazioni di Android.</div>}
        {count > 0 && <div className="num absolute inset-0 flex items-center justify-center text-[96px] font-bold">{count}</div>}
        {rec > 0 && <div className="num pt-safe absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#ff3b30] px-3 py-1 text-[13px] font-semibold">0:{String(rec - 1).padStart(2, '0')}</div>}
        <button aria-label="Chiudi" onClick={onClose} className="press pt-safe absolute top-3 left-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#000]/50">
          <X size={20} />
        </button>
        <button
          aria-label={`Autoscatto ${delay} secondi`}
          onClick={() => setDelay(delay === 0 ? 3 : delay === 3 ? 10 : 0)}
          className="press pt-safe absolute top-3 right-4 flex h-10 items-center gap-1.5 rounded-full bg-[#000]/50 px-3 text-[13px] font-semibold"
        >
          <Timer size={17} /> {delay ? `${delay}″` : 'No'}
        </button>
        {ghost && (
          <div className="absolute inset-x-6 bottom-3 flex items-center gap-3 rounded-full bg-[#000]/50 px-4 py-2">
            <Layers size={16} />
            <input aria-label="Trasparenza della sagoma" type="range" min={0} max={0.8} step={0.05} value={overlay} onChange={(e) => setOverlay(Number(e.target.value))} className="h-2 min-w-0 flex-1 accent-[#fff]" />
          </div>
        )}
      </div>
      <div className="pb-safe">
        {allowVideo && (
          <div className="flex justify-center gap-2 pt-3">
            {(['photo', 'video'] as const).map((m) => (
              <button key={m} disabled={!!rec} onClick={() => setMode(m)} className={cx('rounded-full px-4 py-1.5 text-[13px] font-semibold', mode === m ? 'bg-[#fff] text-[#000]' : 'bg-[#fff]/10')}>
                {m === 'photo' ? 'Foto' : 'Video'}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between px-10 py-4">
          <span className="w-11" />
          <button aria-label={rec ? 'Ferma' : mode === 'photo' ? 'Scatta' : 'Registra'} disabled={error || count > 0} onClick={trigger} className="press flex h-[72px] w-[72px] items-center justify-center rounded-full border-4 border-[#fff] disabled:opacity-40">
            {rec ? <Square size={26} fill="#ff3b30" strokeWidth={0} /> : <Circle size={54} fill={mode === 'video' ? '#ff3b30' : '#fff'} strokeWidth={0} />}
          </button>
          <button aria-label="Cambia fotocamera" disabled={!!rec} onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')} className="press flex h-11 w-11 items-center justify-center rounded-full bg-[#fff]/15">
            <SwitchCamera size={20} />
          </button>
        </div>
      </div>
    </div>
  )
}
