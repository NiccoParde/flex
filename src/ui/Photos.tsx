/** Foto e video salvati sul dispositivo: miniature, visore a tutto schermo e pulsanti per aggiungerne. */
import { Camera, ImagePlus, Trash2, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { photoToJpeg } from '../lib/files'
import { saveMedia, useMedia } from '../lib/media'
import CameraShot from './Camera'
import { Btn, cx } from './kit'

export function Media({ id, kind = 'photo', className, controls }: { id: string; kind?: 'photo' | 'video'; className?: string; controls?: boolean }) {
  const url = useMedia(id)
  if (!url) return <div className={cx('bg-s3', className)} />
  if (kind === 'video') return <video src={controls ? url : url + '#t=0.1'} muted playsInline controls={controls} loop autoPlay={controls} preload="metadata" className={cx('bg-s3 object-cover', className)} />
  return <img src={url} alt="" className={cx('bg-s3 object-cover', className)} />
}

export function MediaViewer({ id, kind, onClose, onDelete }: { id: string; kind?: 'photo' | 'video'; onClose: () => void; onDelete?: () => void }) {
  const url = useMedia(id)
  return (
    <div className="anim-fade fixed inset-0 z-[80] flex items-center justify-center bg-[#000]/95" onClick={onClose}>
      {url && (kind === 'video' ? <video src={url} controls autoPlay loop playsInline className="max-h-full max-w-full" onClick={(e) => e.stopPropagation()} /> : <img src={url} alt="" className="max-h-full max-w-full object-contain" />)}
      <button aria-label="Chiudi" className="press pt-safe absolute top-3 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#fff]/15 text-[#fff]">
        <X size={20} />
      </button>
      {onDelete && (
        <button
          aria-label="Elimina"
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
          className="press pt-safe absolute top-3 left-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#fff]/15 text-[#ff5a5f]"
        >
          <Trash2 size={18} />
        </button>
      )}
    </div>
  )
}

/** "Fotocamera" (con sagoma dell'ultimo scatto) e "Galleria" */
export function AddPhoto({ ghost, onAdd, disabled }: { ghost?: string; onAdd: (id: string) => void; disabled?: boolean }) {
  const file = useRef<HTMLInputElement>(null)
  const [camera, setCamera] = useState(false)
  const [busy, setBusy] = useState(false)
  const save = async (data: Blob) => onAdd(await saveMedia(data))
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Btn variant="dark" icon={Camera} className="!h-11" disabled={disabled || busy} onClick={() => setCamera(true)}>
          Fotocamera
        </Btn>
        <Btn variant="dark" icon={ImagePlus} className="!h-11" disabled={disabled || busy} onClick={() => file.current?.click()}>
          Galleria
        </Btn>
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          setBusy(true)
          try {
            await save(await (await fetch(await photoToJpeg(f, 1280))).blob())
          } catch {
            /* foto non leggibile: si ignora */
          }
          setBusy(false)
        }}
      />
      {camera && (
        <CameraShot
          ghost={ghost ? { media: ghost, kind: 'photo' } : undefined}
          onClose={() => setCamera(false)}
          onCapture={(data) => {
            setCamera(false)
            void save(data)
          }}
        />
      )}
    </>
  )
}

/** fila di miniature; con `onRemove` ognuna ha la crocetta */
export function PhotoStrip({ ids, onRemove }: { ids: string[]; onRemove?: (id: string) => void }) {
  const [open, setOpen] = useState<string | null>(null)
  if (!ids.length) return null
  return (
    <>
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {ids.map((id) => (
          <div key={id} className="relative shrink-0">
            <button onClick={() => setOpen(id)} aria-label="Apri foto" className="press block h-32 w-24 overflow-hidden rounded-2xl">
              <Media id={id} className="h-full w-full" />
            </button>
            {onRemove && (
              <button aria-label="Rimuovi foto" onClick={() => onRemove(id)} className="press absolute top-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#000]/65 text-[#fff]">
                <X size={14} />
              </button>
            )}
          </div>
        ))}
      </div>
      {open && <MediaViewer id={open} onClose={() => setOpen(null)} />}
    </>
  )
}
