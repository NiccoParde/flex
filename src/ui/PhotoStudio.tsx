/**
 * Foto dell'allenamento: fotocamera o galleria, ritaglio e, se si vuole, i risultati sopra la foto.
 */
import { Camera, Image as ImageIcon, Share2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNav } from '../nav'
import { photoToJpeg, saveCanvasImage } from '../lib/files'
import { success, tap } from '../lib/native'
import { composePhoto, DEFAULT_STATS, drawResults, loadPhoto, PHOTO_STATS } from '../lib/photoOverlay'
import type { ShareData } from '../lib/shareImage'
import type { PhotoStat } from '../lib/types'
import CameraShot from './Camera'
import { Btn, MultiChips, Segmented, Sheet, Slider, Toggle } from './kit'

type Aspect = 'orig' | '4:5' | '1:1' | '9:16'
const RATIO: Record<Exclude<Aspect, 'orig'>, number> = { '4:5': 4 / 5, '1:1': 1, '9:16': 9 / 16 }
/** lato lungo della foto salvata */
const OUT = 1350

export interface NewPhoto {
  photo: string
  /** cosa mostrare sopra; null = foto così com'è */
  fx: PhotoStat[] | null
}

/** ritaglio e risultati di una foto già scelta */
export function PhotoStudio({
  source,
  results,
  initial,
  onSave,
  onClose,
}: {
  source: string
  results?: ShareData
  initial?: PhotoStat[] | null
  onSave: (p: NewPhoto) => void
  onClose: () => void
}) {
  const nav = useNav()
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [aspect, setAspect] = useState<Aspect>('orig')
  const [zoom, setZoom] = useState(1)
  /** punto della foto al centro del riquadro, in pixel della foto */
  const [center, setCenter] = useState({ x: 0, y: 0 })
  const [on, setOn] = useState(!!initial?.length)
  const [show, setShow] = useState<PhotoStat[]>(initial?.length ? initial : DEFAULT_STATS)
  const [busy, setBusy] = useState(false)
  const layer = useRef<HTMLCanvasElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())

  useEffect(() => nav.onBack(() => (onClose(), true)), [nav, onClose])
  useEffect(() => {
    let live = true
    void loadPhoto(source).then((i) => {
      if (!live) return
      setImg(i)
      setCenter({ x: i.naturalWidth / 2, y: i.naturalHeight / 2 })
    })
    return () => {
      live = false
    }
  }, [source])

  const iw = img?.naturalWidth ?? 4
  const ih = img?.naturalHeight ?? 5
  const ratio = aspect === 'orig' ? iw / ih : RATIO[aspect]
  const maxW = Math.min(480, window.innerWidth) - 40
  const maxH = window.innerHeight * 0.5
  const fw = Math.round(Math.min(maxW, maxH * ratio))
  const fh = Math.round(fw / ratio)
  const scale = Math.max(fw / iw, fh / ih) * zoom
  // il riquadro resta sempre coperto dalla foto
  const clamp = (v: number, half: number, size: number) => Math.max(half, Math.min(size - half, v))
  const cx = clamp(center.x, fw / (2 * scale), iw)
  const cy = clamp(center.y, fh / (2 * scale), ih)

  useEffect(() => {
    const cv = layer.current
    if (!cv) return
    const dpr = Math.min(3, window.devicePixelRatio || 1)
    cv.width = Math.round(fw * dpr)
    cv.height = Math.round(fh * dpr)
    const g = cv.getContext('2d')!
    g.clearRect(0, 0, cv.width, cv.height)
    if (!on || !results) return
    let live = true
    void document.fonts?.ready.then(() => live && drawResults(g, cv.width, cv.height, results, show))
    return () => {
      live = false
    }
  }, [fw, fh, on, show, results, img])

  const move = (dx: number, dy: number) => setCenter((c) => ({ x: clamp(c.x, fw / (2 * scale), iw) - dx / scale, y: clamp(c.y, fh / (2 * scale), ih) - dy / scale }))
  const down = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture?.(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }
  const drag = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    const now = { x: e.clientX, y: e.clientY }
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1]
    pointers.current.set(e.pointerId, now)
    if (!other) return move(now.x - prev.x, now.y - prev.y)
    // due dita: si allarga o si stringe
    const d0 = Math.hypot(prev.x - other.x, prev.y - other.y)
    const d1 = Math.hypot(now.x - other.x, now.y - other.y)
    if (d0 > 0) setZoom((z) => Math.max(1, Math.min(4, (z * d1) / d0)))
    move((now.x - prev.x) / 2, (now.y - prev.y) / 2)
  }
  const up = (e: React.PointerEvent) => pointers.current.delete(e.pointerId)

  /** la foto ritagliata, senza scritte */
  const cropped = () => {
    const sw = fw / scale
    const sh = fh / scale
    const k = Math.min(1, OUT / Math.max(sw, sh))
    const c = document.createElement('canvas')
    c.width = Math.round(sw * k)
    c.height = Math.round(sh * k)
    c.getContext('2d')!.drawImage(img!, cx - sw / 2, cy - sh / 2, sw, sh, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.85)
  }
  const fx = on && results && show.length ? show : null

  const save = () => {
    if (!img) return
    success()
    onSave({ photo: cropped(), fx })
  }
  const share = async () => {
    if (!img) return
    setBusy(true)
    try {
      const photo = cropped()
      const c = fx ? await composePhoto(photo, results!, fx) : await composePhoto(photo, results ?? EMPTY, [])
      await saveCanvasImage(c, 'flex-foto.jpg')
    } catch {
      /* condivisione annullata */
    }
    setBusy(false)
  }

  return (
    <div className="anim-fade fixed inset-0 z-[85] mx-auto flex max-w-[480px] flex-col bg-black text-white">
      <div className="pt-safe flex items-center justify-between px-4 pt-3 pb-2">
        <button aria-label="Annulla" onClick={onClose} className="press flex h-10 w-10 items-center justify-center rounded-full bg-s2">
          <X size={20} />
        </button>
        <span className="text-[17px] font-semibold">Foto</span>
        <button onClick={save} disabled={!img} className="press h-10 rounded-full bg-accent px-4 text-[14px] font-semibold text-on-accent disabled:opacity-40">
          Salva
        </button>
      </div>
      <div className="pb-safe min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5 pb-4">
        <div
          className="relative mx-auto touch-none overflow-hidden rounded-3xl bg-s2 select-none"
          style={{ width: fw, height: fh }}
          onPointerDown={down}
          onPointerMove={drag}
          onPointerUp={up}
          onPointerCancel={up}
        >
          {img && <img src={source} alt="" draggable={false} className="pointer-events-none absolute max-w-none" style={{ width: iw * scale, height: ih * scale, left: fw / 2 - cx * scale, top: fh / 2 - cy * scale }} />}
          <canvas ref={layer} className="pointer-events-none absolute inset-0" style={{ width: fw, height: fh }} />
        </div>
        <div className="mt-3 flex items-center gap-3">
          <span className="text-[12.5px] text-mute">Zoom</span>
          <div className="min-w-0 flex-1">
            <Slider value={(zoom - 1) / 3} step={1} label="Zoom" onChange={(v) => setZoom(1 + 3 * v)} />
          </div>
        </div>
        <div className="mt-3">
          <Segmented
            value={aspect}
            onChange={(v) => {
              tap()
              setAspect(v)
            }}
            options={[
              { v: 'orig', label: 'Originale' },
              { v: '4:5', label: '4:5' },
              { v: '1:1', label: '1:1' },
              { v: '9:16', label: '9:16' },
            ]}
          />
        </div>
        {results && (
          <>
            <div className="mt-4 flex items-center justify-between">
              <span className="text-[15px] font-medium">Risultati sulla foto</span>
              <Toggle on={on} onChange={setOn} label="Risultati sulla foto" />
            </div>
            {on && (
              <div className="anim-fade mt-3">
                <MultiChips values={show} onChange={setShow} options={PHOTO_STATS} />
              </div>
            )}
          </>
        )}
        <Btn variant="dark" icon={Share2} className="mt-5 w-full" disabled={!img || busy} onClick={share}>
          Condividi
        </Btn>
      </div>
    </div>
  )
}

const EMPTY: ShareData = { name: '', date: '', duration: '', volume: '', sets: 0, exercises: [], records: [], muscles: [], photos: [] }

/** scelta tra fotocamera e galleria, poi ritaglio (una foto per volta; più foto insieme si aggiungono così come sono) */
export default function AddPhoto({ room, results, onAdd, onClose }: { room: number; results?: ShareData; onAdd: (p: NewPhoto[]) => void; onClose: () => void }) {
  const [step, setStep] = useState<'choose' | 'camera' | 'edit'>('choose')
  const [source, setSource] = useState('')
  const [error, setError] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  const edit = async (b: Blob) => {
    try {
      setSource(await photoToJpeg(b, 2048))
      setStep('edit')
    } catch {
      setError(true)
      setStep('choose')
    }
  }
  const picked = async (files: FileList | null) => {
    if (!files?.length) return
    if (files.length === 1) return edit(files[0])
    const list: NewPhoto[] = []
    for (const f of Array.from(files).slice(0, room)) {
      try {
        list.push({ photo: await photoToJpeg(f, OUT), fx: null })
      } catch {
        /* foto non leggibile: si salta */
      }
    }
    onAdd(list)
    onClose()
  }

  return (
    <>
      <input
        ref={file}
        type="file"
        accept="image/*"
        multiple={room > 1}
        hidden
        onChange={(e) => {
          void picked(e.target.files)
          e.target.value = ''
        }}
      />
      <Sheet open={step === 'choose'} onClose={onClose} title="Aggiungi foto">
        <Btn icon={Camera} className="w-full" onClick={() => setStep('camera')}>
          Scatta una foto
        </Btn>
        <Btn variant="dark" icon={ImageIcon} className="mt-2 w-full" onClick={() => file.current?.click()}>
          Scegli dalla galleria
        </Btn>
        {error && <div className="mt-3 text-center text-[13px] text-down">La foto non è leggibile.</div>}
      </Sheet>
      {step === 'camera' && <CameraShot onClose={() => setStep('choose')} onCapture={(b) => void edit(b)} />}
      {step === 'edit' && (
        <PhotoStudio
          source={source}
          results={results}
          onClose={onClose}
          onSave={(p) => {
            onAdd([p])
            onClose()
          }}
        />
      )}
    </>
  )
}
